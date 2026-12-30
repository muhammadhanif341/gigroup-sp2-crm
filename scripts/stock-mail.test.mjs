import test from 'node:test';
import assert from 'node:assert/strict';
import {stockMail,resetStockMail,stockMessage} from '../lib/stock-mail.mjs';

function fixture(){
  const item={id:'R-SP20001',min:5,qty:2,uom:'PCS',name:'Part',avgCost:100};
  const admin={role:'admin',id:'admin1'},request={item:item.id,to:'store@example.com',op:'preview'};
  const records=new Map();let sends=0;
  const pool={connect:async()=>pool,release(){},async query(sql,args){
    if(sql.startsWith('SELECT revision'))return {rows:[{product:item,revision:42}]};
    if(sql.startsWith('SELECT *'))return {rows:[records.get(args[0])]};
    if(sql.startsWith('INSERT INTO crm_stock_mail'))records.set(args[0],{owner:args[2],message:JSON.parse(args[3]),token:args[1],created_at:new Date(),status:'draft'});
    if(sql.startsWith('UPDATE crm_stock_mail'))for(const r of records.values())if(r.token===args[0])r.status=args[1]||'sent';
    if(sql.startsWith('DELETE FROM crm_stock_mail'))for(const [id,r] of records)if(Array.isArray(args[0])?args[0].includes(id):r.token===args[0])records.delete(id);
    return {rows:[]};
  }};
  const call=(overrides={},user=admin,env={LOW_STOCK_EMAIL_FROM:'from@example.com',RESEND_API_KEY:'mock'})=>
    stockMail(pool,user,{...request,...overrides},env,async()=>{sends++;return {ok:true,json:async()=>({id:'mock'})}});
  return {call,item,pool,records,sends:()=>sends};
}

test('only explicit admin approval of the same low stock preview can send once',async()=>{
  const f=fixture();
  for(const role of ['storekeeper','applicant','manager','viewer','purchaser'])
    await assert.rejects(f.call({op:'approve',approved:true},{role}),{status:403});
  await assert.rejects(f.call({op:'approve',approved:true}),{status:409});
  const draft=await f.call();
  assert.ok(!draft.message.text.includes('100'));
  const approval={op:'approve',token:draft.token,approved:true};
  await assert.rejects(f.call({...approval,approved:false}));
  await assert.rejects(f.call(approval,{role:'admin',id:'other'}));
  await assert.rejects(f.call({...approval,to:'other@example.com'}));
  f.item.qty=1;
  await assert.rejects(f.call(approval));
  assert.equal(f.sends(),0);
  f.item.qty=2;
  assert.equal((await f.call(approval)).status,'sent');
  await assert.rejects(f.call(approval));
  assert.equal((await f.call()).status,'sent');
  assert.equal(f.sends(),1);
  await resetStockMail(f.pool,{items:[f.item]},{items:[{...f.item,qty:6}]});
  assert.equal((await f.call()).status,'draft');
});
test('manual mode never invokes transport and allows confirmation only after approval',async()=>{
  const f=fixture(),call=o=>f.call(o,undefined,{});
  const {token}=await call();
  await assert.rejects(call({op:'confirm-manual',token}));
  assert.equal((await call({op:'approve',approved:true,token})).status,'manual');
  assert.equal((await call({op:'confirm-manual',token})).status,'sent');
  assert.equal(f.sends(),0);
});
test('zero threshold, replenished stock and extra recipients cannot create an alert',()=>{
  const {item}=fixture();
  for(const changes of [{min:0,qty:0},{qty:6}])assert.throws(()=>stockMessage({...item,...changes},'a@example.org',''));
  assert.throws(()=>stockMessage(item,'a@example.org\r\nBcc: b@example.com',''));
});

test('WhatsApp requires its own admin approval and resets after replenishment',async()=>{
  const f=fixture(),wa={channel:'whatsapp',to:'050 123 4567'};
  const mail=await f.call();
  await assert.rejects(f.call(wa,{role:'manager'}));
  await assert.rejects(f.call({...wa,to:'1234'}));
  const draft=await f.call(wa);
  assert.equal(draft.message.to,'+966501234567');
  assert.match(mail.message.text,/Minimum level:/);
  assert.match(draft.message.text,/Machine category: —\nAvailable stock: 2 PCS/);
  const approve={...wa,op:'approve',approved:true,token:draft.token};
  await assert.rejects(f.call({...approve,token:mail.token}));
  await assert.rejects(f.call({...approve,approved:false}));
  await assert.rejects(f.call({...approve,to:'+966501234568'}));
  assert.equal((await f.call(approve)).status,'manual');
  assert.equal(f.sends(),0);
  f.item.qty=1;
  assert.equal((await f.call(wa)).stale,true);
  await f.call({...approve,op:'confirm-manual'});
  assert.equal((await f.call(wa)).status,'sent');
  assert.equal((await f.call()).status,'draft');
  await resetStockMail(f.pool,{items:[f.item]},{items:[{...f.item,qty:12}]});
  assert.equal((await f.call(wa)).status,'draft');
});

test('contact picker is admin-approved, has no phone number and never sends automatically',async()=>{
  const f=fixture(),pick={op:'open-whatsapp',channel:'whatsapp',approved:true,to:undefined};
  await assert.rejects(f.call(pick,{role:'storekeeper'}));
  await assert.rejects(f.call({...pick,approved:false}));
  await assert.rejects(f.call({...pick,channel:'email'}));
  const {token,message,status}=await f.call(pick);
  assert.equal(status,'manual');
  assert.equal(message.to,'');
  assert.match(message.text,/R-SP20001/);
  assert.equal((await f.call(pick)).token,token);
  f.item.qty=1;
  const updated=await f.call(pick);
  assert.notEqual(updated.token,token);
  assert.ok(!updated.stale);
  assert.match(updated.message.text,/Available stock: 1 PCS/);
  await assert.rejects(f.call({...pick,op:'confirm-manual',token}));
  await f.call({...pick,op:'discard-manual',token:updated.token});
  const fresh=await f.call(pick);
  await f.call({...pick,op:'confirm-manual',token:fresh.token});
  assert.equal((await f.call(pick)).status,'sent');
  assert.equal(f.sends(),0);
});

test('WhatsApp contact picker uses the short replenishment message',async()=>{
  const f=fixture();
  Object.assign(f.item,{id:'R-SP20606',machineCategory:'Printing',location:'Rack A',uom:'ROLL',name:'C.B.G. Wing Lamella Printing Doctor Blade 35mm x 0.20mm / 0.100 x 1.3mm'});
  const draft=await f.call({item:f.item.id,op:'open-whatsapp',channel:'whatsapp',approved:true,to:undefined});
  assert.equal(draft.message.text,`Item code: R-SP20606
Description: C.B.G. Wing Lamella Printing Doctor Blade 35mm x 0.20mm / 0.100 x 1.3mm
Machine category: — Printing
Available stock: 2 ROLL

Please review replenishment for this item.`);
});

test('unsent WhatsApp draft from the previous template refreshes without discard',async()=>{
  const f=fixture(),pick={op:'open-whatsapp',channel:'whatsapp',approved:true,to:undefined};
  const first=await f.call(pick);
  f.records.get('wa:'+f.item.id).message.text='GIGROUP STORE — LOW STOCK ALERT\nOld format';
  assert.equal((await f.call(pick,{id:'admin2',role:'admin'})).status,'reserved');
  const retry=await f.call(pick);
  assert.notEqual(retry.token,first.token);
  assert.equal(retry.message.text,first.message.text);
  assert.equal(retry.status,'manual');
  assert.ok(!retry.stale);
  assert.equal(f.sends(),0);
});
