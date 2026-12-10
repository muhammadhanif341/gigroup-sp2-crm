const fail=(message,status=409)=>{throw Object.assign(Error(message),{status})};
export const prLines=row=>row.lines || [{item:row.item,qty:Number(row.qty),uom:row.uom,production_line:row.production_line}];
export const remaining=(line,issued=0)=>Math.max(0,Number((Number(line.qty)-Number(issued)).toFixed(8)));
export function purchaserCopy(row){
  if(!row.store_stage)return row;
  const lines=prLines(row).map((l,i)=>({...l,qty:remaining(l,row.store_issued[i])})).filter(l=>l.qty>0);
  if(!lines.length)return null;
  const {store_issued, ...copy}=row;
  return {...copy,item:lines[0].item,qty:lines[0].qty,uom:lines[0].uom,lines};
}
export async function recordPrIssue(client,user,link,issue,item){
  if(user.role!=='storekeeper')fail('Store Keeper access required.',403);
  if(!link || typeof link.id!=='string'||!Number.isInteger(link.index)||!Number.isInteger(link.revision))fail('Invalid PR line.',422);
  const {rows:[row]}=await client.query('SELECT * FROM crm_purchase_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[link.id]);
  if(!row||row.store_stage!=='store'||row.edit_revision!==link.revision)fail('Request changed. Refresh the store queue.');
  const lines=prLines(row),line=lines[link.index],issued=[...row.store_issued];
  if(!line||!item||line.item!==issue.item||line.uom.toLowerCase()!==String(item.uom).toLowerCase())fail('Item code and unit must match the selected request line.',422);
  if(!issue.person?.trim()||!Number.isFinite(issue.qty)||issue.qty<=0)fail('Enter a receiver and a positive issue quantity.',422);
  if(!remaining(line,issued[link.index]))fail('This request line is already fulfilled.');
  issue.applicant_name=row.requester;
  issue.note=['PR-'+row.number,issue.note].filter(Boolean).join(' · ');
  issued[link.index]=Number(((issued[link.index]||0)+issue.qty).toFixed(8));
  const stage=lines.every((l,i)=>remaining(l,issued[i])<=0)?'fulfilled':'store';
  await client.query('UPDATE crm_purchase_requests SET store_stage=$2,store_issued=$3::jsonb,edit_revision=edit_revision+1 WHERE id=$1',[row.id,stage,JSON.stringify(issued)]);
  return {id:row.id,index:link.index,number:row.number,keeper:user.id};
}

export async function linkExistingPrIssue(client,user,link,issue,item) {
  if(!issue || issue.type!=='out' || issue.cancelledAt || issue.affectsStock===false || issue.prLine)
    fail('Select an unlinked physical Stock Out entry.');
  // Preserve the historical receiver, applicant and note. Only attach the PR reference.
  const reference=await recordPrIssue(client,user,link,{...issue},{uom:issue.uom||item?.uom});
  issue.prLine={...reference,linkedAt:new Date().toISOString()};
}
