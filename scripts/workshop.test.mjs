import test from 'node:test';
import assert from 'node:assert/strict';
import {workshopRecord,workshop,attachment} from '../lib/workshop.mjs';
import fs from 'node:fs';
import vm from 'node:vm';

const vehicle={plate:'ABC 100',model:'Test 2020',status:'Active',km:'12000'};
const invoice={vehicle:'v',date:'2026-12-01',vendor:'Example',invoice:'123',parts:'11.99',labor:'10.1',tax:'3.31',other:'0',status:'Paid'};
test('workshop protects records and attachment downloads before DB access',async()=>{
  for(const role of ['viewer','manager','storekeeper','applicant','purchaser'])
    for(const method of ['GET','POST'])await assert.rejects(workshop(null,{role},method,{},'abc'),{status:403});
});
test('workshop validates plates, inspection time, expiry dates and odometer',()=>{
  assert.equal(workshopRecord('vehicle',vehicle).km,12000);
  assert.throws(()=>workshopRecord('vehicle',{...vehicle,plate:' '}));
  const input={title:'MVI',status:'Scheduled',vehicle:'abc',date:'2026-12-30',time:'10:30'};
  assert.equal(workshopRecord('inspection',input).time,'10:30');
  assert.throws(()=>workshopRecord('inspection',{...input,time:'25:01'}));
  assert.throws(()=>workshopRecord('document',{...input,status:'Valid',date:'2026-02-30'}));
  assert.throws(()=>workshopRecord('service',{...input,km:'10000',nextKm:'9999'}));
});
test('invoice sums SAR charges on server and rejects invalid costs',()=>{
  assert.equal(workshopRecord('invoice',{...invoice,total:10000}).total,25.40);
  for(const parts of ['-1','1.234','1e4','NaN'])assert.throws(()=>workshopRecord('invoice',{...invoice,parts}));
});
test('workshop checks attachment contents and size',()=>{
  assert.equal(attachment('data:application/pdf;base64,JVBERi0xLjQ=').ext,'pdf');
  assert.throws(()=>attachment('data:image/jpeg;base64,SGVsbG8='));
  assert.throws(()=>attachment('data:image/png;base64,'+'a'.repeat(2800000)));
});
test('workshop prevents stale edits and linking invoices to another vehicle',async()=>{
  const calls=[];
  const c={connect:async()=>c,release(){},async query(sql){calls.push(sql);return {rowCount:sql.includes("kind='vehicle' FOR SHARE")?1:0}}};
  await assert.rejects(workshop(c,{role:'admin'},'POST',{kind:'vehicle',data:vehicle,id:'v',version:2}),{status:409});
  await assert.rejects(workshop(c,{role:'admin'},'POST',{kind:'invoice',data:{...invoice,work:'other'}}),{status:422});
  assert.equal(calls.filter(s=>s==='ROLLBACK').length,2);
});
test('workshop dashboard handles expiry, mileage, superseded tasks, cancelled costs and vehicle history',async()=>{
  const rows=[
    {id:'v',kind:'vehicle',data:{...vehicle,km:12000}},
    {id:'a',kind:'service',data:{vehicle:'v',title:'Oil',date:'2026-10-01',next:'2026-11-01',status:'Completed'}},
    {id:'b',kind:'service',data:{vehicle:'v',title:'Oil',date:'2026-11-12',nextKm:11999,status:'Completed'}},
    {id:'d',kind:'document',data:{vehicle:'v',title:'Insurance',date:'2027-01-29',status:'Valid'}},
    {id:'e',kind:'document',data:{vehicle:'v',title:'Permit',date:'2027-01-30',status:'Valid'}},
    {id:'i',kind:'invoice',data:workshopRecord('invoice',invoice)},
    {id:'j',kind:'invoice',data:{...invoice,total:500,status:'Cancelled'}}
  ];
  const nodes={},node=k=>nodes[k]??={};
  const c={window:{},document:{body:{dataset:{role:'admin'}},documentElement:{lang:'en'}},page:'Workshop CMMS',MutationObserver:class{observe(){}},$:node,esc:String,crmRequest:async()=>({rows})};
  const src=fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate};','return {load,clear,alerts,rows:()=>records};');
  vm.runInNewContext(src,c);
  const ui=c.window.workshopUI;await ui.load();
  assert.match(node('ws-list').innerHTML,/SAR 25.40/);
  assert.equal(ui.alerts(ui.rows(),'2026-12-30').map(r=>r.id).sort().join(','),'b,d');
  node('workshop').onclick({target:{closest:()=>({dataset:{act:'car',id:'v'}})}});
  assert.match(node('ws-list').innerHTML,/Insurance/);
  assert.match(node('ws-list').innerHTML,/Oil/);
  c.document.documentElement.lang='ar';await ui.load();assert.match(node('workshop').innerHTML,/المركبات/);
});

test('engineer can manage CMMS, with only identity returned at startup and no CRM actions',async()=>{
  const {workshopAccess}=await import('../lib/workshop.mjs');
  const engineer={role:'workshop_engineer',id:'e'};
  assert.deepEqual(workshopAccess(engineer,'state','GET','1').data,{items:[],tx:[]});
  assert.equal(workshopAccess(engineer,'me','GET').user.id,'e');
  assert.deepEqual(await workshop({query:async()=>({rows:[]})},engineer,'GET'),{rows:[]});
  for(const action of ['state','members','stock-out','stock-mail','item-photo','store-queue','purchase-requests','employee-password','history-stock','sap-correction','link-pr-issue']){
    for(const method of ['GET','POST','PATCH','PUT'])assert.throws(()=>workshopAccess(engineer,action,method),{status:403});
  }
  assert.throws(()=>workshopAccess(engineer,'state','PUT','1'),{status:403});
  const calls=[];
  const c={connect:async()=>c,release(){},async query(sql){calls.push(sql);return {rowCount:1}}};
  assert.ok((await workshop(c,engineer,'POST',{kind:'vehicle',data:vehicle})).id);
  assert.equal(calls.at(-1),'COMMIT');
});
