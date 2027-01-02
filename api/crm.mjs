import {workshop, workshopAccess} from '../lib/workshop.mjs';
import {stockMail,resetStockMail} from '../lib/stock-mail.mjs';
import {recordPrIssue,linkExistingPrIssue} from '../lib/pr-fulfillment.mjs';
import { correctGoodsIssue } from '../lib/sap-correction.mjs';
import { saveItemPhoto } from '../lib/item-photos.mjs';
import { purchaseRequests } from '../lib/purchase-requests.mjs';
import { timingSafeEqual } from 'node:crypto';
import { backend, member, limit, requestHeaders } from '../lib/backend.mjs';
import { previewHistoryStock, applyHistoryStock } from '../lib/history-stock.mjs';
import { applyCosting, recoverMissingCosts, visibleState, restorePrivateCosts } from '../lib/costing.mjs';
import { appendStockOut, validateState, validateTransition } from '../lib/state.mjs';
function error(message, status=400) { const e=Error(message); e.status=status; throw e; }
const employeeRoles=['manager','storekeeper','applicant','purchaser','viewer','workshop_engineer'];
const json=(res,status,data)=>res.status(status).json(data);
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Cookie');
  try {
    const url=new URL(req.url,'https://gigroup-sp2-crm.vercel.app'), action=url.searchParams.get('action')||'state';
    const write=!['GET','HEAD'].includes(req.method);
    if (write && req.headers.origin !== process.env.BETTER_AUTH_URL) error('Request origin is not allowed.',403);
    if (write && !String(req.headers['content-type']||'').startsWith('application/json')) error('JSON requests are required.',415);
    const rt=await backend(), {pool,auth}=rt;
    if (action==='health' && req.method==='GET') { await pool.query('SELECT 1'); return json(res,200,{database:'connected',authentication:'ready'}); }
    if (action==='setup' && req.method==='GET') {
      const {rows}=await pool.query("SELECT EXISTS(SELECT 1 FROM crm_members WHERE role='admin') AS ready");
      return json(res,200,{configured:rows[0].ready});
    }
    const body=req.body||{};
    if (action==='setup' && req.method==='POST') {
      await limit(pool,'setup',6);
      const a=Buffer.from(String(body.token||'')), b=Buffer.from(process.env.CRM_SETUP_TOKEN||'');
      if (!b.length || a.length!==b.length || !timingSafeEqual(a,b)) error('Invalid owner setup key.',403);
      const c=await pool.connect();
      try {
        await c.query('SELECT pg_advisory_lock(712834202)');
        const exists=await c.query("SELECT 1 FROM crm_members WHERE role='admin'");
        if(exists.rowCount) error('Owner account is already configured.',409);
        // Sign up is reachable only through this guarded setup or an authenticated administrator.
        const result=await auth.api.signUpEmail({body:{name:body.name,email:body.email,password:body.password}});
        const user=result.user || result.data?.user;
        if(!user?.id) error('Could not create owner account. Use a different email or check the password.',422);
        await c.query("INSERT INTO crm_members(user_id,role) VALUES($1,'admin')",[user.id]);
        return json(res,201,{ok:true});
      } finally { await c.query('SELECT pg_advisory_unlock(712834202)').catch(()=>{}); c.release(); }
    }
    if(action==='forgot-password' && req.method==='POST'){
      const email=typeof body.email==='string' ? body.email.trim().toLowerCase() : '';
      if(email.length>254 || !/^\S+@\S+\.\S+$/.test(email)) error('Enter a valid email address.');
      await limit(pool,'employee-recovery',60);
      await pool.query(`UPDATE crm_members m SET password_reset_requested_at=now()
        FROM "user" u WHERE u.id=m.user_id AND u.email=$1 AND m.active AND m.role<>'admin'
        AND m.password_reset_requested_at IS NULL`,[email]);
      return json(res,200,{ok:true});
    }
    const user=await member(req,rt);
    res.setHeader('X-CRM-Role',user.role);
    const workshopOnly=workshopAccess(user,action,req.method,url.searchParams.get('startup'));
    if(workshopOnly)return json(res,200,workshopOnly);
    if(user.role==='viewer' && (req.method!=='GET' || !['me','state','item-photo','purchase-requests','workshop'].includes(action))){
      error('General Department has read-only access.',403);
    }
    if(action==='workshop'){
      if(write)await limit(pool,'workshop:'+user.id,40);
      const result=await workshop(pool,user,req.method,body,url.searchParams.get('file'));
      if(result.attachment){
        const image=url.searchParams.get('preview')==='1'&&['jpg','png'].includes(result.ext);
        res.setHeader('Content-Disposition',(image?'inline':'attachment')+'; filename="workshop.'+result.ext+'"');
        res.setHeader('Content-Type',image?(result.ext==='jpg'?'image/jpeg':'image/png'):'application/octet-stream');
        return res.status(200).send(result.attachment);
      }
      return json(res,200,result);
    }
    if(action==='stock-mail' && req.method==='POST'){
      if(user.role!=='admin')error('Administrator approval required.',403);
      await limit(pool,'stock-mail:'+user.id,40);
      return json(res,200,await stockMail(pool,user,body));
    }
    const startupUser=action==='state' && url.searchParams.get('startup')==='1' ? {user} : {};
    if(action==='purchase-requests') return json(res,200,await purchaseRequests(pool,user,req.method,body));
    if(action==='store-queue' && req.method==='GET'){
      if(user.role!=='storekeeper')error('Store Keeper access required.',403);
      const {rows}=await pool.query("SELECT * FROM crm_purchase_requests WHERE deleted_at IS NULL AND store_stage='store' ORDER BY number");
      return json(res,200,{requests:rows});
    }
    if(action==='me' && req.method==='GET') return json(res,200,{user});
    if(['applicant','purchaser'].includes(user.role)) {
      if(action!=='state' || req.method!=='GET') error('Access is limited to purchase requests.',403);
      const {rows}=await pool.query('SELECT revision,data FROM crm_state WHERE id=1');
      const {revision,data}=rows[0];
      if(url.searchParams.get('revision')===String(revision)) return json(res,200,{revision,unchanged:true});
      const items=data.items.map(({id,name,uom,arabicName})=>({id,name,uom,arabicName}));
      return json(res,200,{...startupUser,revision,data:{items,tx:[],departments:data.departments}});
    }
    if(action==='item-photo' && req.method==='GET') {
      const thumb=url.searchParams.get('size')==='thumb';
      const {rows}=await pool.query(thumb?'SELECT thumbnail AS bytes FROM crm_item_photos WHERE item=$1 AND version=$2':'SELECT image AS bytes FROM crm_item_photos WHERE item=$1 AND version=$2',[url.searchParams.get('item'),url.searchParams.get('version')]);
      if(!rows.length) error('Photo not found.',404);
      res.setHeader('Content-Type','image/jpeg');
      return res.status(200).send(rows[0].bytes);
    }
    if(action==='sap-correction' && req.method==='POST'){
      if(user.role!=='admin') error('Administrator access required.',403);
      const c=await pool.connect();
      try {
        await c.query('BEGIN');
        const {rows:[current]}=await c.query('SELECT revision,data FROM crm_state WHERE id=1 FOR UPDATE');
        if(current.revision!==body.revision) error('Company records changed. Reopen the report and review the document.',409);
        correctGoodsIssue(current.data,body,user.id);
        validateState(current.data);
        const {rows:[saved]}=await c.query('UPDATE crm_state SET data=$1,revision=revision+1,updated_at=now() WHERE id=1 RETURNING revision',[JSON.stringify(current.data)]);
        await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,'sap-correction',saved.revision]);
        await c.query('COMMIT');
        recoverMissingCosts(current.data);
        return json(res,200,{revision:saved.revision,data:current.data});
      } catch(e){await c.query('ROLLBACK');throw e} finally{c.release()}
    }
    if(action==='history-stock') {
      if(user.role!=='admin') error('Administrator access required.',403);
      if(req.method==='GET') {
        const {rows}=await pool.query('SELECT revision,data FROM crm_state WHERE id=1');
        const row=rows[0],batchId=url.searchParams.get('batch');
        return json(res,200,batchId?{revision:row.revision,...previewHistoryStock(row.data,batchId,url.searchParams.get('mode')==='available'?'available':'strict')}:{revision:row.revision,batches:(row.data.movementImports||[]).filter(b=>b.type==='out'&&b.historyOnly===true).map(b=>({id:b.id,file:b.file,time:b.time,added:b.added,stockAppliedAt:b.stockAppliedAt||null,stockPartiallyAppliedAt:b.stockPartiallyAppliedAt||null}))});
      }
      if(req.method==='POST') {
        await limit(pool,'history-stock:'+user.id,8);
        if(!Number.isInteger(body.revision)||typeof body.batchId!=='string')error('Invalid import selection.');
        const c=await pool.connect();
        try {
          await c.query('BEGIN');
          const {rows}=await c.query('SELECT revision,data FROM crm_state WHERE id=1 FOR UPDATE');
          if(rows[0].revision!==body.revision)error('Company stock changed. Preview this import again before applying.',409);
          const applied=applyHistoryStock(rows[0].data,body.batchId,user.id,new Date().toISOString(),body.mode==='available'?'available':'strict');
          applyCosting(rows[0].data,applied.data,user.role);
          validateState(applied.data);
          await resetStockMail(c,rows[0].data,applied.data);
          const {rows:updated}=await c.query('UPDATE crm_state SET data=$1,revision=revision+1,updated_at=now() WHERE id=1 RETURNING revision',[JSON.stringify(applied.data)]);
          await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,'history-stock:'+body.batchId,updated[0].revision]);
          await c.query('COMMIT');return json(res,200,{revision:updated[0].revision,entries:applied.preview.entries});
        } catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
      }
    }
    if(action==='employee-password' && req.method==='POST') {
      if(user.role!=='admin') error('Administrator access required.',403);
      if(typeof body.id!=='string' || !body.id || body.id===user.id) error('Select an employee account.');
      if(typeof body.password!=='string' || body.password.length<8 || body.password.length>128) error('Use 8–128 characters.');
      await limit(pool,'employee-password:'+user.id,10);
      const hash=await (await auth.$context).password.hash(body.password);
      const c=await pool.connect();
      try {
        await c.query('BEGIN');
        const target=await c.query("SELECT role FROM crm_members WHERE user_id=$1 FOR UPDATE",[body.id]);
        if(!employeeRoles.includes(target.rows[0]?.role)) error('Select an employee account.',403);
        const updated=await c.query(`UPDATE "account" SET password=$1,"updatedAt"=now() WHERE "userId"=$2 AND "providerId"='credential'`,[hash,body.id]);
        if(updated.rowCount!==1) error('Employee login unavailable.',409);
        await c.query('UPDATE crm_members SET password_reset_requested_at=NULL WHERE user_id=$1',[body.id]);
        await c.query('DELETE FROM "session" WHERE "userId"=$1',[body.id]);
        await c.query('INSERT INTO crm_audit(user_id,kind) VALUES($1,$2)',[user.id,'employee-password-reset:'+body.id]);
        await c.query('COMMIT');
        return json(res,200,{ok:true});
      } catch(e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    }
    if(action==='members') {
      if(user.role!=='admin') error('Administrator access required.',403);
      if(req.method==='GET') {
        const {rows}=await pool.query('SELECT u.id,u.name,u.email,m.role,m.active,m.password_reset_requested_at FROM "user" u JOIN crm_members m ON m.user_id=u.id ORDER BY u."createdAt"');
        return json(res,200,{members:rows});
      }
      if(req.method==='POST') {
        await limit(pool,'member:'+user.id,8);
        if(!employeeRoles.includes(body.role)) error('Select a valid employee role.');
        const result=await auth.api.signUpEmail({body:{name:body.name,email:body.email,password:body.password}});
        const added=result.user || result.data?.user;
        if(!added?.id) error('Account could not be created. The email may already exist.',422);
        await pool.query('INSERT INTO crm_members(user_id,role) VALUES($1,$2)',[added.id,body.role]);
        return json(res,201,{ok:true});
      }
      if(req.method==='PATCH') {
        if(body.id===user.id) error('Administrator accounts cannot be edited here.',403);
        let updated;
        if(Object.hasOwn(body,'role')){
          if(!employeeRoles.includes(body.role) || !employeeRoles.includes(body.previousRole) || Object.hasOwn(body,'active')) error('Select a valid employee role.');
          updated=await pool.query("UPDATE crm_members SET role=$1 WHERE user_id=$2 AND role=$3", [body.role,body.id,body.previousRole]);
        }else{
          if(typeof body.active!=='boolean') error('Select an account action.');
          updated=await pool.query("UPDATE crm_members SET active=$1 WHERE user_id=$2 AND role<>'admin'",[body.active,body.id]);
        }
        if(!updated.rowCount) error('Employee account changed. Refresh Team and try again.',409);
        return json(res,200,{ok:true});
      }
    }
    if(action==='state' && req.method==='GET') {
      const {rows}=await pool.query('SELECT revision,data FROM crm_state WHERE id=1');
      if(url.searchParams.get('revision')===String(rows[0].revision)) return json(res,200,{revision:rows[0].revision,unchanged:true});
      recoverMissingCosts(rows[0].data);
      return json(res,200,{...startupUser,revision:rows[0].revision,data:visibleState(rows[0].data,user.role)});
    }
    if(action==='link-pr-issue' && req.method==='POST'){
      if(user.role!=='storekeeper')error('Store Keeper access required.',403);
      const c=await pool.connect();
      try{
        await c.query('BEGIN');
        const {rows:[current]}=await c.query('SELECT revision,data FROM crm_state WHERE id=1 FOR UPDATE');
        if(body.revision!==current.revision)error('Stock records changed. Refresh before linking.',409);
        const issue=current.data.tx.find(t=>t.id===body.issueId);
        await linkExistingPrIssue(c,user,body.prLine,issue,current.data.items.find(i=>i.id===issue?.item));
        validateState(current.data);
        const {rows:[saved]}=await c.query('UPDATE crm_state SET data=$1,revision=revision+1,updated_at=now() WHERE id=1 RETURNING revision',[JSON.stringify(current.data)]);
        await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,'link-pr-issue',saved.revision]);
        await c.query('COMMIT');
        return json(res,200,{revision:saved.revision,prLine:issue.prLine});
      }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
    }
    if(action==='stock-out' && req.method==='POST'){
      if(!['admin','manager','storekeeper'].includes(user.role))error('Stock Out access required.',403);
      const offline=Object.hasOwn(body,'offlineOwner');
      if(offline && (user.role!=='storekeeper'||body.offlineOwner!==user.id))error('Sign in with the original storekeeper account.',403);
      if(!offline&&!Number.isInteger(body.revision))error('Invalid stock revision.');
      await limit(pool,'save:'+user.id,45);
      const c=await pool.connect();
      try{
        await c.query('BEGIN');
        const {rows:[current]}=await c.query('SELECT revision,data FROM crm_state WHERE id=1 FOR UPDATE');
        if(offline){
          const item=current.data.items.find(i=>i.id===body.issue?.item);
          const existing=current.data.tx.find(t=>t.id===body.issue?.id);
          if(existing){
            if(existing.offlineOwner!==user.id || !item)error('Conflicting entry ID. Review this device entry.',409);
            await c.query('COMMIT');
            return json(res,200,{revision:current.revision,item:visibleState(item,user.role)});
          }
          if(!item || item.uom!==body.issue?.uom)error('The item or its unit has changed. Review the issue.',422);
        }
        if(!offline && current.revision!==body.revision)error('Company stock changed. Reload the current data and retry your entry.',409);
        const link=body.prLine ? await recordPrIssue(c,user,body.prLine,body.issue,current.data.items.find(i=>i.id===body.issue?.item)) : null;
        const posted=appendStockOut(current.data,body.issue,user.role);
        if(link)posted.issue.prLine=link;
        if(user.role==='storekeeper')posted.issue.offlineOwner=user.id;
        const {rows:[saved]}=await c.query(`WITH saved AS (
          UPDATE crm_state SET data=$1,revision=revision+1,updated_at=now() WHERE id=1 RETURNING revision
        ) INSERT INTO crm_audit(user_id,kind,revision) SELECT $2,'save',revision FROM saved RETURNING revision`,
          [JSON.stringify(current.data),user.id]);
        await c.query('COMMIT');
        return json(res,200,{revision:saved.revision,...visibleState(posted,user.role)});
      }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
    }
    if(action==='state' && req.method==='PUT') {
      await limit(pool,'save:'+user.id,45);
      if(!Number.isInteger(body.revision) || !['save','opening','migrate'].includes(body.kind)) error('Invalid save request.');
      const c=await pool.connect();
      try {
        await c.query('BEGIN');
        const {rows}=await c.query('SELECT revision,data FROM crm_state WHERE id=1 FOR UPDATE');
        if(rows[0].revision!==body.revision) error('Another device saved newer records. Reload the current data and retry your entry.',409);
        recoverMissingCosts(rows[0].data);
        validateState(body.data);
        restorePrivateCosts(rows[0].data,body.data,user.role);
        validateTransition(rows[0].data,body.data,user.role,body.kind);
        applyCosting(rows[0].data,body.data,user.role,body.kind);
        validateState(body.data);
        await resetStockMail(c,rows[0].data,body.data);
        await saveItemPhoto(c,rows[0].data,body.data,body.photo);
        const {rows:updated}=await c.query('UPDATE crm_state SET data=$1,revision=revision+1,updated_at=now() WHERE id=1 RETURNING revision',[JSON.stringify(body.data)]);
        await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,body.kind,updated[0].revision]);
        await c.query('COMMIT');
        return json(res,200,{revision:updated[0].revision,data:visibleState(body.data,user.role)});
      } catch(e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    }
    error('Unsupported request.',405);
  } catch(e) {
    const status=Number.isInteger(e.status)?e.status:Number.isInteger(e.statusCode)?e.statusCode:503;
    if(status===503) console.error('CRM request failed',e.code||e.name);
    return json(res,status,{error:status!==503?e.message:'The server could not finish this request. Please retry.'});
  }
}
