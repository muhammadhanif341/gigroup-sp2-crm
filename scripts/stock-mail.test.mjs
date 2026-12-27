import test from 'node:test';
import assert from 'node:assert/strict';
import {stockMail,resetStockMail,stockMessage} from '../lib/stock-mail.mjs';

function fixture(){
  const item={id:'R-SP20001',min:5,qty:2,uom:'PCS',name:'Part',avgCost:100};
  const admin={role:'admin',id:'admin1'},request={item:item.id,to:'store@example.com',op:'preview'};
  let record,sends=0;
  const pool={connect:async()=>pool,release(){},async query(sql,args){
    if(sql.startsWith('SELECT revision'))return {rows:[{product:item,revision:42}]};
    if(sql.startsWith('SELECT *'))return {rows:[record]};
    if(sql.startsWith('INSERT INTO crm_stock_mail'))record={owner:args[2],message:JSON.parse(args[3]),token:args[1],created_at:new Date(),status:'draft'};
    if(sql.startsWith('UPDATE crm_stock_mail'))record.status=args[1]||'sent';
    if(sql.startsWith('DELETE FROM crm_stock_mail'))record=null;
    return {rows:[]};
  }};
  const call=(overrides={},user=admin,env={LOW_STOCK_EMAIL_FROM:'from@example.com',RESEND_API_KEY:'mock'})=>
    stockMail(pool,user,{...request,...overrides},env,async()=>{sends++;return {ok:true,json:async()=>({id:'mock'})}});
  return {call,item,pool,sends:()=>sends};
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
