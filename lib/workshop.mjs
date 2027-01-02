import {randomUUID} from 'node:crypto';
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status})};
const statuses={
 queue:['Waiting','In progress','Waiting for parts','Completed','Delivered','Cancelled'],
 vehicle:['Active','In workshop','Retired'],
 inspection:['Scheduled','Passed','Failed','Cancelled'],
 document:['Valid','Replaced','Cancelled'],
 service:['Scheduled','In progress','Completed','Cancelled'],
 invoice:['Unpaid','Paid','Cancelled']
};
function date(s){
  if(!/^\d{4}-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s)))return false;
  return new Date(s).toISOString().slice(0,10)===s;
}
export function workshopRecord(kind,raw){
  if(!Object.hasOwn(statuses,kind)||!raw||!statuses[kind].includes(raw.status))fail('Invalid workshop record.');
  const data={status:raw.status};
  function str(key,required=false,max=150){
    const v=raw[key]??'';
    if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail('Check '+key+'.');
    return data[key]=v.trim();
  }
  function number(key,money=false){
    const v=str(key,true,16);
    if(!(money?/^\d{1,9}(?:\.\d{1,2})?$/:/^\d{1,9}$/).test(v))fail('Check '+key+'.');
    data[key]=Number(v);
  }
  function person(key){
    if(str(key)&&raw[key+'Alt']!==undefined)str(key+'Alt');
  }
  str('notes',false,1200);
  if(kind==='vehicle'){
    str('plate',true,32);
    if(raw.plateCategory!==undefined){
      if(!['private','commercial','public'].includes(raw.plateCategory)||!/^\d{1,4} [ABJDRSXTEGKLZNHUV]{3}$/.test(data.plate))fail('Check Saudi plate and category.');
      data.plateCategory=raw.plateCategory;
    }
    str('make');str('model');str('color',false,80);
    if(str('year',false,4)&&!/^\d{4}$/.test(data.year))fail('Check model year.');
    str('vin',false,50);person('driver');
    if(str('km'))number('km');
    return data;
  }
  str('vehicle',true,40);
  if(kind==='queue'){
    if(raw.date!==undefined&&!date(str('date',true)))fail('Enter a valid arrival date.');
    str('title',true,500);person('driver');person('technician');
    if(!['Normal','High','Urgent','Non-urgent','Periodic maintenance'].includes(str('priority',true)))fail('Choose a priority.');
    return data;
  }
  if(!date(str('date',true)))fail('Enter a valid date.');
  if(kind==='invoice'){
    str('vendor',true);str('invoice',true,80);str('work');
    for(const key of ['parts','labor','other','tax'])number(key,true);
    data.total=Number((data.parts+data.labor+data.other+data.tax).toFixed(2));
    if(!data.total)fail('Enter the invoice cost.');
  }else{
    str('title',true);
    if(kind!=='document'){
      person('technician');
      if(str('time',kind==='inspection')&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time))fail('Check time.');
      if(str('next')&&(!date(data.next)||data.next<=data.date))fail('Next date must follow the record date.');
      if(kind==='service'){
        if(str('km'))number('km');
        if(str('nextKm')){
          number('nextKm');
          if(data.nextKm<=(data.km||0))fail('Check next service mileage.');
        }
      }
    }else str('reference');
  }
  return data;
}
export function attachment(value){
  if(!value)return null;
  if(typeof value!=='string'||value.length>2800000||!/^data:(application\/pdf|image\/(png|jpeg));base64,/.test(value))fail('Choose a PDF, JPG or PNG up to 2 MB.');
  const bytes=Buffer.from(value.split(',')[1],'base64');
  if(!bytes.length||bytes.length>2097152)fail('File exceeds 2 MB.');
  const ext=bytes.subarray(0,5).toString()==='%PDF-'?'pdf':bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':bytes.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':'';
  if(!ext)fail('Unsupported attachment.');
  return {ext,bytes};
}
// Run before dispatching CRM actions. Never load the inventory for workshop employees.
export function workshopAccess(user,action,method,startup){
  if(action==='workshop'){
    if(user.role==='viewer'&&method==='GET')return;
    if(!['admin','workshop_engineer'].includes(user.role))fail('Workshop access required.',403);
    return;
  }
  if(user.role!=='workshop_engineer')return;
  if(method==='GET'&&action==='me')return {user};
  if(method==='GET'&&action==='state'&&startup==='1')return {user,revision:0,data:{items:[],tx:[]}};
  fail('Workshop access only.',403);
}
const waiting=status=>status==='Waiting'||status==='Waiting for parts';
const closed=status=>status==='Delivered'||status==='Cancelled';
async function saveQueueTimes(c,data,id,version){
  // Serialize check-ins for this vehicle, including requests from other devices.
  const car=await c.query("SELECT data FROM crm_workshop WHERE kind='vehicle' AND id::text=$1 FOR UPDATE",[data.vehicle]);
  if(!car.rowCount)fail('Choose a registered vehicle.');
  let old;
  if(id){
    const result=await c.query("SELECT data FROM crm_workshop WHERE kind='queue' AND id::text=$1 AND version=$2 AND data->>'vehicle'=$3 FOR UPDATE",[id,version,data.vehicle]);
    old=result.rows[0]?.data;
    if(!old)fail('Record changed. Refresh and review before saving.',409);
  }
  if(!closed(data.status)){
    const active=await c.query(`SELECT id FROM crm_workshop WHERE kind='queue' AND data->>'vehicle'=$1
      AND data->>'status' NOT IN ('Delivered','Cancelled') AND id::text<>$2`,[data.vehicle,id||'']);
    if(active.rowCount)fail('This vehicle is already on the waiting list.',409);
  }
  const now=Date.now();
  const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  const original=old?.arrived??now;
  const [day,time]=local.format(original).split(' ');
  data.date??=day;
  data.time=time;
  // Change the Riyadh calendar day while keeping the original time of day.
  data.arrived=original+(Date.parse(data.date)-Date.parse(day));
  const initialWait=old?.status==='Waiting'&&old.changed===old.arrived;
  const since=initialWait?data.arrived:old?.changed;
  data.changed=old?(old.status===data.status?since:now):data.arrived;
  data.waitMs=old?.waitMs??0;
  if(old&&waiting(old.status)&&old.status!==data.status)data.waitMs+=Math.max(0,now-since);
  if(!old&&!data.driver){
    data.driver=car.rows[0].data.driver||'';
    data.driverAlt=car.rows[0].data.driverAlt||'';
  }
}
export async function workshop(pool,user,method,body={},fileId){
  workshopAccess(user,'workshop',method);
  if(method==='GET'){
    if(fileId){
      const {rows:[file]}=await pool.query('SELECT ext,attachment FROM crm_workshop WHERE id::text=$1 AND attachment IS NOT NULL',[fileId]);
      if(!file)fail('File not found.',404);
      return file;
    }
    const {rows}=await pool.query('SELECT id,kind,data,version,ext FROM crm_workshop ORDER BY updated_at DESC');
    return {rows};
  }
  if(method!=='POST')fail('Unsupported request.',405);
  const {kind,id,version}=body,data=workshopRecord(kind,body.data),file=attachment(body.file);
  const c=await pool.connect();
  try{
    await c.query('BEGIN');
    if(kind==='queue')await saveQueueTimes(c,data,id,version);
    else if(kind!=='vehicle'){
      const {rowCount}=await c.query("SELECT id FROM crm_workshop WHERE id::text=$1 AND kind='vehicle' FOR SHARE",[data.vehicle]);
      if(!rowCount)fail('Choose a registered vehicle.');
      if(data.work){
        const job=await c.query("SELECT id FROM crm_workshop WHERE id::text=$1 AND kind='service' AND data->>'vehicle'=$2 FOR SHARE",[data.work,data.vehicle]);
        if(!job.rowCount)fail('Select a work order for this vehicle.');
      }
    }
    const key=id||randomUUID();
    if(id){
      const {rowCount}=await c.query(`UPDATE crm_workshop SET data=$1, version=version+1, updated_at=now(),
        ext=coalesce($2,ext),attachment=coalesce($3,attachment)
        WHERE id::text=$4 AND version=$5 AND kind=$6 AND (kind='vehicle' OR data->>'vehicle'=$7)`,
        [data,file?.ext,file?.bytes,id,version,kind,data.vehicle]);
      if(!rowCount)fail('Record changed. Refresh and review before saving.',409);
    }else{
      await c.query('INSERT INTO crm_workshop(id,kind,data,ext,attachment) VALUES($1,$2,$3,$4,$5)',[key,kind,data,file?.ext,file?.bytes]);
    }
    await c.query('INSERT INTO crm_audit(user_id,kind) VALUES($1,$2)',[user.id,'workshop:'+kind+':'+(id?'edit:':'add:')+key]);
    await c.query('COMMIT');
    return {id:key};
  }catch(e){
    await c.query('ROLLBACK');
    if(e.code==='23505')fail('Plate or supplier invoice number already registered.',409);
    throw e;
  }finally{c.release()}
}
