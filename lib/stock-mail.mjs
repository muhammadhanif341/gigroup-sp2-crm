import {randomUUID} from 'node:crypto';

function fail(message,status=409){throw Object.assign(Error(message),{status})}
const low=i=>i?.min>0 && i.qty<=i.min;
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
function mobile(value){
  let digits=typeof value==='string'?value.trim().replace(/[() -]/g,''):'';
  if(/^05\d{8}$/.test(digits))digits='+966'+digits.slice(1);
  if(digits.startsWith('00'))digits='+'+digits.slice(2);
  if(!/^\+?[1-9]\d{7,14}$/.test(digits))fail('Use a mobile number with country code, e.g. +9665XXXXXXXX.',422);
  return '+'+digits.replace(/^\+/,'');
}
export function stockMessage(item,to,from,whatsapp=false){
  if(!low(item))fail('Item is no longer at low stock. Refresh inventory.');
  if(whatsapp)to=to==null?'':mobile(to);
  else if(typeof to!=='string'||to.length>254||!/^[-a-zA-Z0-9._+]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(to))fail('Enter one valid recipient email.',422);
  const amount=v=>v+' '+clean(item.uom);
  const subject='GIGROUP | Low stock alert | '+clean(item.id);
  if(whatsapp){
    const category=clean(item.machineCategory).replace(/^—\s*/,'');
    return {to,from,subject,text:[
      'Item code: '+clean(item.id),
      'Description: '+clean(item.name),
      'Machine category: —'+(category?' '+category:''),
      'Available stock: '+amount(item.qty),
      '', 'Please review replenishment for this item.'
    ].join('\n')};
  }
  return {to,from,subject,text:[
    'GIGROUP STORE — LOW STOCK ALERT','',
    'Item code: '+clean(item.id),'Description: '+clean(item.name),
    'Machine category: '+(clean(item.machineCategory)||'—'),'Location: '+(clean(item.location)||'—'),
    'Minimum level: '+amount(item.min),'Available stock: '+amount(item.qty),
    'Shortfall to minimum: '+amount(Number((item.min-item.qty).toFixed(8))),
    '', 'Please review replenishment for this item.'
  ].join('\n')};
}

// Called inside the inventory transaction. A replenishment or disabled alarm ends this alert.
export async function resetStockMail(c,before,after){
  const active=new Set(after.items.filter(low).map(i=>i.id));
  const ended=before.items.filter(i=>low(i)&&!active.has(i.id)).map(i=>i.id);
  if(ended.length)await c.query('DELETE FROM crm_stock_mail WHERE item=ANY($1::text[])',[ended.flatMap(id=>[id,'wa:'+id])]);
}

export async function stockMail(pool,user,body,env=process.env,send=fetch){
  if(user.role!=='admin')fail('Administrator approval required.',403);
  const {item,op,token}=body;
  if(typeof item!=='string'||!/^R-SP2/i.test(item)||!['open-whatsapp','preview','approve','confirm-manual','discard-manual'].includes(op))fail('Invalid alert request.',400);
  const channel=body.channel??'email';
  if(!['email','whatsapp'].includes(channel))fail('Invalid alert channel.',400);
  const whatsapp=channel==='whatsapp';
  const picker=op==='open-whatsapp';
  if(picker&&(!whatsapp||body.approved!==true||body.to!=null))fail('Administrator approval required.',403);
  // Item IDs start with R-SP2. Keep existing email records and separate WhatsApp approvals.
  const key=whatsapp?'wa:'+item:item;
  const from=!whatsapp&&env.RESEND_API_KEY&&env.LOW_STOCK_EMAIL_FROM||'';
  const c=await pool.connect();
  let message;
  try{
    await c.query('BEGIN');
    const {rows:[state]}=await c.query("SELECT revision, (SELECT i FROM jsonb_array_elements(data->'items') i WHERE i->>'id'=$1 LIMIT 1) AS product FROM crm_state WHERE id=1 FOR UPDATE",[item]);
    const {rows:[record]}=await c.query('SELECT * FROM crm_stock_mail WHERE item=$1 FOR UPDATE',[key]);
    if(op==='preview'||picker){
      // A fresh admin click may replace only that admin's unsent WhatsApp draft.
      const resume=picker&&record?.status==='manual'&&record.owner===user.id;
      if(resume){
        message=stockMessage(state.product,undefined,'',true);
        if(message.text===record.message.text&&!record.message.to){
          await c.query('COMMIT');
          return {status:'manual',token:record.token,message};
        }
      }
      if(record&&record.status!=='draft'&&!resume){
        await c.query('COMMIT');
        if(record.status==='manual'&&record.owner===user.id){
          const stale=whatsapp&&stockMessage(state.product,undefined,'',true).text!==record.message.text;
          return {status:'manual',token:record.token,message:record.message,stale};
        }
        return {status:record.status==='manual'?'reserved':record.status};
      }
      message??=stockMessage(state.product,body.to,from,whatsapp);
      const id=randomUUID();
      await c.query(`INSERT INTO crm_stock_mail(item,token,owner,message,status) VALUES($1,$2,$3,$4,'draft')
        ON CONFLICT(item) DO UPDATE SET token=$2,owner=$3,message=$4,status='draft',created_at=now()`,[key,id,user.id,JSON.stringify(message)]);
      if(picker){
        await c.query("UPDATE crm_stock_mail SET status=$2 WHERE token=$1",[id,'manual']);
        await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,'stock-mail:approved:'+key+':'+id,state.revision]);
        await c.query('COMMIT');
        return {status:'manual',message,token:id};
      }
      await c.query('COMMIT');
      return {status:'draft',message,token:id};
    }
    if(!record||record.owner!==user.id||record.token!==token)fail('Preview expired. Review the alert again.');
    if(op!=='approve'){
      if(record.status!=='manual')fail('No open email draft.');
      if(op==='confirm-manual')await c.query("UPDATE crm_stock_mail SET status='sent' WHERE token=$1",[token]);
      else await c.query('DELETE FROM crm_stock_mail WHERE token=$1',[token]);
      await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,'stock-mail:'+op+':'+key,state.revision]);
      await c.query('COMMIT');
      return {status:op==='confirm-manual'?'sent':'discarded'};
    }
    if(body.approved!==true||record.status!=='draft'||Date.now()-Date.parse(record.created_at)>900000)fail('Review a fresh draft before approval.');
    message=stockMessage(state.product,body.to,from,whatsapp);
    if(Object.keys(message).some(k=>message[k]!==record.message[k]))fail('Stock or recipient changed. Preview again.');
    await c.query('UPDATE crm_stock_mail SET status=$2 WHERE token=$1',[token,from?'sending':'manual']);
    await c.query('INSERT INTO crm_audit(user_id,kind,revision) VALUES($1,$2,$3)',[user.id,'stock-mail:approved:'+key+':'+token,state.revision]);
    await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
  if(!from)return {status:'manual',token,message};
  // Commit the claim before contacting the provider. Never retry an uncertain delivery.
  let status='unknown';
  try{
    const response=await send('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'stock-'+token},
      body:JSON.stringify({...message,to:[message.to]})});
    if(response.ok&&(await response.json()).id)status='sent';
    else if([400,401,403,422,429].includes(response.status))status='rejected';
  }catch{}
  if(status==='rejected')await pool.query('DELETE FROM crm_stock_mail WHERE token=$1',[token]);
  else await pool.query('UPDATE crm_stock_mail SET status=$2 WHERE token=$1',[token,status]);
  return {status};
}
