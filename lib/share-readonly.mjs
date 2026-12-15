import {createHash,timingSafeEqual} from 'node:crypto';
const allowedHash='e5c3ff10ccd48548d08ca9fc719387c84269954825599b196136de725044340e';
export const shareExpiresAt=1797415200000;
export function shareAllowed(token,now=Date.now()){
 if(now>=shareExpiresAt)return false;
 if(typeof token!=='string'||token.length>200)return false;
 return timingSafeEqual(createHash('sha256').update(token).digest(),Buffer.from(allowedHash,'hex'));
}
export function shareData(data){
 const pick=(row,keys)=>Object.fromEntries(keys.filter(k=>row[k]!==undefined).map(k=>[k,row[k]]));
 return {items:(data.items||[]).map(i=>pick(i,['id','name','qty','uom','location','min'])),tx:(data.tx||[]).map(t=>pick(t,['id','item','description','type','qty','uom','date','dept','department_id','production_line','person','applicant_name','status','cancelledAt','sapIssuedQty']))};
}
