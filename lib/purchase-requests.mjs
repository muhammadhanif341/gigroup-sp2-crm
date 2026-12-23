import {purchaserCopy,prLines,remaining} from './pr-fulfillment.mjs';
const invalid = (message, status = 422) => { throw Object.assign(new Error(message), {status}); };

export async function purchaseRequests(pool, user, method, body) {
  const lineUpdate=method==='PATCH' && body.action==='purchase-line';
  if (user.role==='purchaser' && !lineUpdate) {
    if (method !== 'GET') invalid('Only purchase quantities can be updated.',403);
    const {rows} = await pool.query("SELECT * FROM crm_purchase_requests WHERE deleted_at IS NULL AND status='Approved' AND (store_stage IS NULL OR store_stage IN ('purchaser','purchased')) ORDER BY number DESC");
    return {requests:rows.map(purchaserCopy).filter(Boolean)};
  }
  if (method === 'GET') {
    const own = user.role === 'applicant';
    const {rows} = await pool.query('SELECT * FROM crm_purchase_requests WHERE deleted_at IS NULL' +
      (own ? ' AND requester_id=$1' : '') + ' ORDER BY number DESC', own ? [user.id] : []);
    return {requests: rows};
  }
  if (!['POST','PUT','PATCH','DELETE'].includes(method)) invalid('Unsupported request.', 405);
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id)) invalid('Invalid request ID.');
  if(lineUpdate){
    if(!['admin','purchaser'].includes(user.role))invalid('Purchase access required.',403);
    const {index,qty,revision,id}=body;
    if(!Number.isInteger(index)||index<0||!Number.isInteger(revision)||!Number.isFinite(qty)||qty<=0)
      invalid('Check the item and purchased quantity.');
    const {rows:[row]}=await pool.query(`SELECT * FROM crm_purchase_requests WHERE id=$1 AND edit_revision=$2
      AND deleted_at IS NULL AND status='Approved' AND store_stage='purchaser'`,[id,revision]);
    if(!row)invalid('Request changed. Refresh the register.',409);
    const lines=prLines(row);
    const required=lines.map((line,i)=>remaining(line,row.store_issued[i]));
    // Purchaser rows exclude lines already fulfilled from store.
    const visible=required.map((amount,i)=>i).filter(i=>required[i]>0);
    const target=user.role==='purchaser'?visible[index]:index;
    const line=lines[target];
    if(!line || !required[target] || qty<=(line.purchasedQty||0))
      invalid('Enter a higher purchased total for an item requiring purchase.');
    line.purchasedQty=qty;
    const done=visible.every(i=>lines[i].purchasedQty>=required[i]);
    const saved=await pool.query(`UPDATE crm_purchase_requests SET lines=$3::jsonb,store_stage=$4,edit_revision=edit_revision+1
      WHERE id=$1 AND edit_revision=$2 AND deleted_at IS NULL AND status='Approved' AND store_stage='purchaser' RETURNING number`,
      [id,revision,JSON.stringify(lines),done?'purchased':'purchaser']);
    if(!saved.rowCount)invalid('Request changed. Refresh the register.',409);
    return {ok:true};
  }
  if(method==='PATCH' && body.action==='complete-purchase'){
    if(user.role!=='admin')invalid('Administrator access required.',403);
    const result=await pool.query(`UPDATE crm_purchase_requests SET store_stage='purchased',edit_revision=edit_revision+1
      WHERE id=$1 AND edit_revision=$2 AND deleted_at IS NULL AND status='Approved' AND store_stage='purchaser' RETURNING number`,
      [body.id,body.revision]);
    if(!result.rowCount)invalid('Request changed. Refresh the register.',409);
    return {ok:true};
  }
  if(method==='PATCH' && body.route){
    if(user.role!=='admin')invalid('Administrator access required.',403);
    const store=body.route==='store';
    if(!store && body.route!=='purchaser')invalid('Invalid destination.');
    const result=await pool.query(`UPDATE crm_purchase_requests SET store_stage=$2,status='Approved',
      reviewer=COALESCE(reviewer,$4),reviewed_at=COALESCE(reviewed_at,now()),edit_revision=edit_revision+1
      WHERE id=$1 AND edit_revision=$3 AND deleted_at IS NULL AND status IN ('Pending','Approved')
      AND (store_stage IS NULL OR (store_stage='store' AND $2='purchaser')) RETURNING number`,
      [body.id,body.route,body.revision,user.name]);
    if(!result.rowCount)invalid('Request changed. Refresh the register.',409);
    return {ok:true};
  }
  if (method === 'DELETE') {
    const canManage=['admin','manager'].includes(user.role);
    const result=await pool.query(`UPDATE crm_purchase_requests SET deleted_at=now(), deleted_by=$2
      WHERE id=$1 AND deleted_at IS NULL AND store_issued='[]'::jsonb AND ($3::boolean OR (requester_id=$2 AND status='Pending'))
      RETURNING number`, [body.id,user.id,canManage]);
    if (!result.rowCount) invalid('Request unavailable or no longer eligible for deletion. Refresh the register.',409);
    return {ok:true};
  }
  if (method === 'PATCH') {
    if (!['admin','manager'].includes(user.role)) invalid('Manager approval required.', 403);
    if (!['Approved','Rejected'].includes(body.status)) invalid('Choose Approve or Reject.');
    const result = await pool.query(`UPDATE crm_purchase_requests SET status=$2, reviewer=$3, reviewed_at=now(), edit_revision=edit_revision+1
      WHERE id=$1 AND deleted_at IS NULL AND status='Pending' AND edit_revision=$4 RETURNING number`, [body.id,body.status,user.name,body.revision ?? 0]);
    if (!result.rowCount) invalid('Request already reviewed or unavailable. Refresh the list.',409);
    return {ok:true};
  }
  const text = (record,key,max) => {
    const value = record?.[key];
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) invalid('Check ' + key + '.');
    return value.trim();
  };
  const reasonInput = body.reason ?? '';
  if (typeof reasonInput !== 'string' || reasonInput.trim().length > 500) invalid('Check reason.');
  const reason = reasonInput.trim();
  const productionLine=body.production_line == null || body.production_line === '' ? null : text(body,'production_line',305);
  const source=body.lines === undefined ? [body] : body.lines;
  if (!Array.isArray(source) || !source.length) invalid('Add at least one item.');
  const lines=source.map(line=>{
    const item=text(line,'item',180), uom=text(line,'uom',24);
    if (!Number.isFinite(line.qty) || line.qty<=0) invalid('Enter a positive quantity for every item.');
    const saved={item,qty:line.qty,uom};
    if(line.production_line!=null && line.production_line!=='') saved.production_line=text(line,'production_line',305);
    return saved;
  });
  let applicant=null;
  if(Object.hasOwn(body,'requesterId')){
    if(user.role!=='admin')invalid('Only an administrator can select an applicant.',403);
    if(typeof body.requesterId!=='string'||!body.requesterId)invalid('Select an active applicant.');
    if(body.requesterId===user.id){
      applicant=user;
    }else{
      const result=await pool.query(`SELECT u.id,u.name FROM "user" u
        JOIN crm_members m ON m.user_id=u.id
        WHERE u.id=$1 AND m.active AND m.role='applicant'`,[body.requesterId]);
      applicant=result.rows[0];
      if(!applicant)invalid('Select an active applicant.');
    }
  }
  const first=lines[0];
  if(method==='PUT') {
    if(!Number.isInteger(body.revision) || body.revision<0) invalid('Reopen the request before editing.');
    const canReview=['admin','manager'].includes(user.role);
    const {rows:[current]}=await pool.query('SELECT * FROM crm_purchase_requests WHERE id=$1 AND edit_revision=$2 AND deleted_at IS NULL',[body.id,body.revision]);
    if(!current)invalid('Request changed. Refresh the register.',409);
    for(const [index,qty] of (current.store_issued||[]).entries()){
      if(!qty)continue;
      const old=prLines(current)[index],line=lines[index];
      if(!line||line.item!==old.item||line.uom!==old.uom||line.qty<Math.min(old.qty,qty))invalid('Keep issued items on their original lines. Their quantities cannot be reduced below the smaller of the original requested and issued quantities.');
    }
    const previous=prLines(current);
    previous.forEach((old,i)=>{
      const originalNeed=remaining(old,current.store_issued[i]);
      const bought=Math.max(old.purchasedQty||0,current.store_stage==='purchased'?originalNeed:0);
      if(!bought)return;
      const line=lines[i];
      if(!line || line.item!==old.item || line.uom!==old.uom || remaining(line,current.store_issued[i])<Math.min(originalNeed,bought))
        invalid('Keep purchased items on their original lines and include the purchased quantity.');
      line.purchasedQty=bought;
    });
    let stage=current.store_stage && lines.every((l,i)=>l.qty<=Number(current.store_issued[i]||0))?'fulfilled':
      current.store_stage==='fulfilled'?'store':current.store_stage;
    if(['purchaser','purchased'].includes(stage)){
      const done=lines.every((line,i)=>remaining(line,current.store_issued[i])<=(line.purchasedQty||0));
      stage=done?'purchased':'purchaser';
    }
    const result=await pool.query(`UPDATE crm_purchase_requests
      SET requester_id=COALESCE($13,requester_id),requester=COALESCE($14,requester),
        store_stage=$12,item=$2,qty=$3,uom=$4,reason=$5,lines=$6::jsonb,production_line=$7,edit_revision=edit_revision+1
      WHERE id=$1 AND deleted_at IS NULL AND edit_revision=$8
      AND ((status='Pending' AND (requester_id=$9 OR $10::boolean))
        OR (status='Approved' AND $11::boolean)) RETURNING number`,
      [body.id,first.item,first.qty,first.uom,reason,JSON.stringify(lines),productionLine,body.revision,user.id,canReview,user.role==='admin',stage,applicant?.id??null,applicant?.name??null]);
    if(!result.rowCount) invalid('Request changed or unavailable for editing. Close the form, refresh the register and reopen it.',409);
    return {ok:true};
  }
  const requester=applicant??user;
  const encoded=JSON.stringify(lines);
  const result=await pool.query(`INSERT INTO crm_purchase_requests(id,item,qty,uom,reason,requester_id,requester,lines,production_line)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) ON CONFLICT(id) DO NOTHING RETURNING number`,
    [body.id,first.item,first.qty,first.uom,reason,requester.id,requester.name,encoded,productionLine]);
  if (!result.rowCount) {
    const existing=await pool.query(`SELECT number FROM crm_purchase_requests WHERE id=$1 AND reason=$2 AND requester_id=$3 AND production_line IS NOT DISTINCT FROM $5::text
      AND COALESCE(lines,jsonb_build_array(jsonb_build_object('item',item,'qty',qty,'uom',uom)))=$4::jsonb`,
      [body.id,reason,requester.id,encoded,productionLine]);
    if (!existing.rowCount) invalid('Request ID already used. Refresh the list.',409);
  }
  return {ok:true};
}
