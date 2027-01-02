import test from 'node:test';
import assert from 'node:assert/strict';
import {workshopRecord,workshop,attachment} from '../lib/workshop.mjs';
import fs from 'node:fs';
import vm from 'node:vm';

const vehicle={plate:'ABC 100',make:'Toyota',model:'Hilux',color:'White',year:'2020',status:'Active',km:'12000'};
const invoice={vehicle:'v',date:'2026-12-01',vendor:'Example',invoice:'123',parts:'11.99',labor:'10.1',tax:'3.31',other:'0',status:'Paid'};
test('workshop protects records and attachment downloads before DB access',async()=>{
  for(const role of ['manager','storekeeper','applicant','purchaser'])
    for(const method of ['GET','POST'])await assert.rejects(workshop(null,{role},method,{},'abc'),{status:403});
});
test('vehicle odometer may be blank but preserves explicit zero',()=>{
  for(const km of ['',undefined,'  '])assert.equal(workshopRecord('vehicle',{...vehicle,km}).km,'');
  assert.equal(workshopRecord('vehicle',{...vehicle,km:'0'}).km,0);
  for(const km of ['-1','1.5','abc'])assert.throws(()=>workshopRecord('vehicle',{...vehicle,km}));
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
  const src=fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate,snapshot,restore};','return {load,clear,snapshot,restore,alerts,rows:()=>records};');
  vm.runInNewContext(src,c);
  const ui=c.window.workshopUI;await ui.load();
  assert.match(node('ws-list').innerHTML,/SAR 25.40/);
  assert.equal(ui.alerts(ui.rows(),'2026-12-30').map(r=>r.id).sort().join(','),'b,d');
  const before=ui.snapshot();
  node('workshop').onclick({target:{closest:()=>({dataset:{act:'car',id:'v'}})}});
  assert.equal(ui.snapshot().tab,'dashboard');
  assert.equal(ui.snapshot().vehicle,'v');
  assert.match(node('workshop').innerHTML,/Last service/);
  assert.match(node('workshop').innerHTML,/View history/);
  node('workshop').onclick({target:{closest:()=>({dataset:{act:'tab',id:'history'}})}});
  assert.match(node('ws-list').innerHTML,/Insurance/);
  assert.match(node('ws-list').innerHTML,/Oil/);
  assert.equal(ui.snapshot().tab,'history');ui.restore(before);assert.equal(ui.snapshot().tab,'vehicle');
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

test('Saudi plate editor supports both languages, category changes and legacy edits',()=>{
  const c={window:{},MutationObserver:class{observe(){}},document:{documentElement:{lang:'en'}},$:()=>({}),esc:String};
  vm.runInNewContext(fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate,snapshot,restore};','return {plateEditor,bindPlate,plateSearch};'),c);
  const {plateEditor,bindPlate,plateSearch}=c.window.workshopUI;
  const html=plateEditor({plate:'2016 HKS',plateCategory:'commercial',id:'v'});
  assert.match(html,/value="commercial" checked/);
  assert.match(html,/value="2016"/);
  assert.deepEqual([...html.matchAll(/value="([A-Z])" selected/g)].map(m=>m[1]),['H','K','S']);
  assert.doesNotMatch(html,/ws-convert/);
  c.document.documentElement.lang='ar';
  assert.match(plateEditor({...vehicle,id:'v'}),/ws-convert/);
  assert.match(plateEditor({}),/فئة المركبة/);
  const num={value:'٢٠١٦'},radio={value:'private'},preview={dataset:{},children:[{},{},{},{}]};
  const box={querySelectorAll:()=>[...'HKS'].map(value=>({value})),querySelector:k=>k==='#ws-num'?num:k==='.ws-preview'?preview:radio};
  const form={querySelector:k=>k==='.ws-registration'?box:null};
  const read=bindPlate(form);
  assert.equal(read(),'2016 HKS');
  assert.deepEqual(preview.children.map(o=>o.textContent),['٢٠١٦','ه ك س','2016','H K S']);
  num.value='۰۰۱۲';radio.value='public';form.oninput();
  assert.equal(read(),'0012 HKS');
  assert.equal(preview.dataset.kind,'public');
  const toggle={checked:false},original={value:vehicle.plate},old={querySelector:()=>original};
  const legacy=bindPlate({querySelector:k=>k==='#ws-convert'?toggle:k==='#ws-old'?old:{...box}});
  assert.equal(legacy(),vehicle.plate);
  for(const plateCategory of ['private','public','commercial']){
    const saved=workshopRecord('vehicle',{...vehicle,plate:read(),plateCategory});
    assert.equal(saved.plateCategory,plateCategory);
    for(const q of ['٠٠١٢','0012 h k s','ه ك س','س ك ه'])assert.ok(plateSearch(saved,q));
  }
  for(const plate of ['12345 HKS','123 HK','12 HCF','12 HKSZ','HKS'])assert.throws(()=>workshopRecord('vehicle',{...vehicle,plate,plateCategory:'private'}));
  assert.throws(()=>workshopRecord('vehicle',{...vehicle,plate:'1 HKS',plateCategory:'other'}));
});

test('queue check-in locks the vehicle, rejects duplicates and accumulates only waiting intervals',async t=>{
  const start=Date.parse('2026-12-30T21:15:00Z');
  let now=start,stored,duplicate=false;
  t.mock.method(Date,'now',()=>now);
  const c={connect:async()=>c,release(){},async query(sql,args){
    if(sql.startsWith('SELECT')&&sql.includes("kind='vehicle'")){assert.match(sql,/FOR UPDATE/);return {rowCount:1,rows:[{data:{driver:'Test driver'}}]}}
    if(sql.startsWith('SELECT data'))return {rows:[{data:stored}]};
    if(sql.startsWith('SELECT id'))return {rowCount:duplicate?1:0};
    if(sql.startsWith('INSERT INTO crm_workshop'))stored=args[2];
    if(sql.startsWith('UPDATE crm_workshop'))stored=args[0];
    return {rowCount:1};
  }};
  const data={vehicle:'v',title:'Oil leak',priority:'High',status:'Waiting',waitMs:90000,arrived:1};
  const save=(id,status)=>workshop(c,{role:'workshop_engineer',id:'e'},'POST',{kind:'queue',id,version:1,data:{...data,status}});
  const {id}=await save(null,'Waiting');
  assert.equal(stored.driver,'Test driver');assert.equal(stored.date,'2026-12-31');assert.equal(stored.time,'00:15');
  assert.equal(stored.arrived,start);assert.equal(stored.waitMs,0);
  duplicate=true;await assert.rejects(save(null,'Waiting'),{status:409});duplicate=false;
  now+=60000;await save(id,'Waiting');assert.equal(stored.changed,start);
  now+=60000;await save(id,'In progress');assert.equal(stored.waitMs,120000);
  now+=600000;await save(id,'Waiting for parts');
  now+=180000;await save(id,'Completed');
  now+=60000;await save(id,'Delivered');assert.equal(stored.waitMs,300000);
  data.date='2026-12-29';
  const second=await save(null,'Waiting');
  assert.equal(stored.date,data.date);assert.equal(stored.arrived,now-2*86400000);
  data.date='2026-12-30';await save(second.id,'Waiting');
  assert.equal(stored.changed,now-86400000);assert.equal(stored.time,'00:31');
  delete data.date;await save(second.id,'In progress');
  assert.equal(stored.date,'2026-12-30');assert.equal(stored.waitMs,86400000);
  for(const invalid of [{date:'2026-02-30'},{date:''},{title:''},{priority:'Bad'},{status:'Paid'}])assert.throws(()=>workshopRecord('queue',{...data,...invalid}));
});

test('engineer queue orders active vehicles and keeps delivered records in history',async()=>{
  const nodes={},node=k=>nodes[k]??={};
  const entry=(id,title,priority,status,arrived)=>({id,kind:'queue',data:{vehicle:'v'+id,title,priority,status,arrived,date:'2026-12-31',time:'08:00',waitMs:120000,changed:Date.now()}});
  const jobs=[entry('1','Normal job','Normal','Waiting',1),entry('2','Done job','Urgent','Delivered',2),entry('3','Later job','High','Waiting',4),entry('4','Earlier job','High','Completed',3)];
  const rows=[...jobs,...jobs.map(({id})=>({id:'v'+id,kind:'vehicle',data:{...vehicle,plate:id+' HKS'}}))];
  const c={window:{},document:{body:{dataset:{role:'workshop_engineer'}},documentElement:{lang:'en'}},page:'Workshop CMMS',MutationObserver:class{observe(){}},$:node,esc:String,crmRequest:async()=>({rows})};
  vm.runInNewContext(fs.readFileSync('dist/workshop.js','utf8'),c);
  const ui=c.window.workshopUI;await ui.load();
  const view=tab=>ui.restore({...ui.snapshot(),tab});
  view('queue');
  assert.match(node('ws-list').innerHTML,/Earlier job.*0h 2m.*Later job.*Normal job/s);
  assert.doesNotMatch(node('ws-list').innerHTML,/Done job/);
  node('ws-status').onchange({target:{value:'Delivered'}});
  assert.match(node('ws-list').innerHTML,/Done job/);
  ui.restore({...ui.snapshot(),tab:'history',stateFilter:''});
  assert.match(node('ws-list').innerHTML,/Done job/);
  c.document.documentElement.lang='ar';view('queue');assert.match(node('workshop').innerHTML,/إضافة إلى قائمة الانتظار/);
});

test('Arabic queue offers exactly three new priorities and keeps existing values on unrelated edits',()=>{
  const c={window:{},document:{documentElement:{lang:'ar'}},MutationObserver:class{observe(){}},$:()=>({}),esc:String};
  const src=fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate,snapshot,restore};','return {priorityField};');
  vm.runInNewContext(src,c);
  const field=c.window.workshopUI.priorityField;
  assert.deepEqual([...field().matchAll(/<option [^>]*>([^<]+)/g)].map(m=>m[1]),['عاجلة','غير عاجلة','صيانة دورية']);
  assert.match(field(),/value="Non-urgent" selected/);
  for(const priority of ['Urgent','Non-urgent','Periodic maintenance','High','Normal']){
    const saved=workshopRecord('queue',{vehicle:'v',title:'Test',status:'Waiting',priority});
    assert.equal(saved.priority,priority);
    const html=field(saved.priority);
    assert.equal((html.match(/<option value=/g)||[]).length,3);
    assert.match(html,new RegExp('<option (?=[^>]*selected)[^>]*value="'+priority+'"'));
  }
});

test('CMMS total wait uses complete days and 30-day months in both languages',()=>{
  const c={window:{},document:{documentElement:{lang:'en'}},MutationObserver:class{observe(){}},$:()=>({}),esc:String};
  const src=fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate,snapshot,restore};','return {elapsed};');
  vm.runInNewContext(src,c);
  const wait=(mins,status='Completed')=>c.window.workshopUI.elapsed({status,waitMs:mins*60000,changed:0},60000);
  assert.equal(wait(1439),'23h 59m');
  assert.equal(wait(1439,'Waiting'),'1 day');
  assert.equal(wait(30*1440-1,'Waiting for parts'),'1 month');
  assert.equal(wait(31*1440),'1 month 1 day');
  assert.equal(wait(2689*60+12),'3 months 22 days');
  c.document.documentElement.lang='ar';
  assert.match(wait(2689*60+12),/3 أشهر و22 يوم/);
});

test('CMMS names switch scripts, support bilingual search and retain preferred spelling',async()=>{
  const nodes={},node=k=>nodes[k]??={};
  const saved=workshopRecord('queue',{vehicle:'v',status:'Waiting',priority:'Urgent',title:'Oil',driver:'ابراهيم موسى',technician:'Ahmed Ali'});
  const rows=[{id:'v',kind:'vehicle',data:vehicle},{id:'job',kind:'queue',data:{...saved,waitMs:0,changed:Date.now()}}];
  const c={window:{},document:{body:{dataset:{role:'workshop_engineer'}},documentElement:{lang:'en'}},page:'Workshop CMMS',crmUser:{name:'Mohammed Khalid'},MutationObserver:class{observe(){}},$:node,esc:String,crmRequest:async()=>({rows})};
  vm.runInNewContext(fs.readFileSync('dist/workshop.js','utf8'),c);
  const ui=c.window.workshopUI;await ui.load();
  ui.restore({...ui.snapshot(),tab:'queue'});
  assert.match(node('ws-list').innerHTML,/Ibrahim Musa.*Ahmed Ali/s);
  node('ws-search').oninput({target:{value:'أحمد علي'}});
  assert.match(node('ws-list').innerHTML,/Ibrahim Musa/);
  c.document.documentElement.lang='ar';await ui.load();
  assert.match(node('clouduser').textContent,/محمد خالد/);
  node('ws-search').oninput({target:{value:'Ibrahim Musa'}});
  assert.match(node('ws-list').innerHTML,/ابراهيم موسى.*أحمد علي/s);
  rows[1].data=workshopRecord('queue',{...saved,driverAlt:'Ibrahim Moussa',technicianAlt:'احمد علي'});
  ui.restore({...ui.snapshot(),search:''});await ui.load();
  assert.match(node('ws-list').innerHTML,/احمد علي/);
  c.document.documentElement.lang='en';await ui.load();
  assert.match(node('ws-list').innerHTML,/Ibrahim Moussa.*Ahmed Ali/s);
  assert.equal(rows[1].data.driver,'ابراهيم موسى');
  assert.throws(()=>workshopRecord('vehicle',{...vehicle,driver:'Ali',driverAlt:'x'.repeat(151)}));
  for(const kind of ['inspection','service']){
    const record=workshopRecord(kind,{vehicle:'v',title:'Oil',date:'2026-12-31',time:'12:00',status:'Scheduled',technician:'علي',technicianAlt:'Aly'});
    assert.equal(record.technicianAlt,'Aly');
  }
});

test('vehicle details allow blank make, model, color and year with legacy display',()=>{
  for(const key of ['make','model','color']){
    for(const value of [undefined,'  '])assert.equal(workshopRecord('vehicle',{...vehicle,[key]:value})[key],'');
  }
  const saved=workshopRecord('vehicle',{...vehicle,year:'',color:' أبيض '});
  assert.equal(saved.color,'أبيض');assert.equal(saved.year,'');
  assert.throws(()=>workshopRecord('vehicle',{...vehicle,year:'2A00'}));
  const c={window:{},document:{documentElement:{lang:'en'}},MutationObserver:class{observe(){}},$:()=>({}),esc:String};
  const src=fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate,snapshot,restore};','return {vehicleDetails};');
  vm.runInNewContext(src,c);
  const describe=c.window.workshopUI.vehicleDetails;
  assert.equal(describe(workshopRecord('vehicle',{plate:'2016 HKS',plateCategory:'private',status:'Active'})),'');
  assert.equal(describe(vehicle),'Toyota Hilux 2020 · White');
  assert.equal(describe({model:'Legacy 2013'}),'Legacy 2013');
  assert.equal(describe(saved),'Toyota Hilux · أبيض');
});

test('compact KSA plates retain physical letter order, categories and button actions',()=>{
  const c={window:{},document:{documentElement:{lang:'en'}},MutationObserver:class{observe(){}},$:()=>({}),esc:String};
  const src=fs.readFileSync('dist/workshop.js','utf8').replace('return {load,clear,navigate,snapshot,restore};','return {plateButton};');
  vm.runInNewContext(src,c);
  const render=c.window.workshopUI.plateButton;
  for(const lang of ['en','ar']){
    c.document.documentElement.lang=lang;
    const html=render({id:'v',plate:'6198 EJR',plateCategory:'private'});
    assert.match(html,/data-act="car" data-id="v"/);
    assert.deepEqual([...html.matchAll(/<text [^>]*>([^<]+)</g)].map(m=>m[1]),['٦١٩٨','ع','ح','ر','6198','E','J','R','السعودية','K','S','A']);
    assert.match(render({id:'v',plate:'EJR ٠٠١٢',plateCategory:'commercial'},'cost'),/data-act="cost".*#3084ff.*>0012</s);
    assert.match(render({id:'v',plate:'9 HKS',plateCategory:'public'}),/#ffca0a/);
    assert.doesNotMatch(render({id:'v',plate:'legacy'}),/<svg/);
  }
});

test('vehicle selector opens a scoped dashboard with protected photo and separate history',async()=>{
  const nodes={},node=k=>nodes[k]??={};
  const rows=[
    {id:'a',kind:'vehicle',data:{...vehicle,plate:'123 HKS',driver:'Salem'},ext:'jpg'},
    {id:'b',kind:'vehicle',data:{...vehicle,plate:'6198 EJR'},ext:'pdf'},
    {id:'s',kind:'service',data:{vehicle:'a',title:'Filter change',status:'Completed',date:'2026-01-02'}},
    {id:'x',kind:'service',data:{vehicle:'b',title:'Other task',status:'Scheduled',date:'2026-01-03'}},
    {id:'i',kind:'invoice',data:{vehicle:'b',status:'Paid',total:999,date:'2026-01-03'}}
  ];
  const trail=[];
  const c={window:{mobileBack:{remember:()=>trail.push(ui.snapshot())}},document:{body:{dataset:{role:'workshop_engineer'}},documentElement:{lang:'en'}},page:'Workshop CMMS',MutationObserver:class{observe(){}},$:node,esc:String,crmRequest:async()=>({rows})};
  vm.runInNewContext(fs.readFileSync('dist/workshop.js','utf8'),c);
  const ui=c.window.workshopUI;await ui.load();
  assert.match(node('ws-list').innerHTML,/ws-vehicle-row/);
  node('ws-car').onchange({target:{value:'a'}});
  assert.equal(ui.snapshot().tab,'dashboard');
  assert.match(node('workshop').innerHTML,/<img .*file=a&amp;preview=1/);
  assert.match(node('workshop').innerHTML,/Filter change/);
  assert.doesNotMatch(node('workshop').innerHTML,/Other task|999.00/);
  node('ws-car').onchange({target:{value:'b'}});
  assert.match(node('workshop').innerHTML,/Download PDF/);
  assert.doesNotMatch(node('workshop').innerHTML,/<img |Filter change/);
  assert.match(node('workshop').innerHTML,/SAR 999.00/);
  ui.restore(trail.pop());assert.equal(ui.snapshot().vehicle,'a');
  ui.restore(trail.pop());assert.equal(ui.snapshot().tab,'vehicle');
  assert.equal(ui.snapshot().vehicle,'');
});

test('General Department can read CMMS records and files but cannot write',async()=>{
  const viewer={role:'viewer'},pool={query:async sql=>({rows:sql.includes('SELECT ext')?[{ext:'jpg',attachment:'test'}]:[{id:'v',kind:'vehicle',data:vehicle}]})};
  assert.equal((await workshop(pool,viewer,'GET')).rows[0].id,'v');
  assert.equal((await workshop(pool,viewer,'GET',{},'v')).ext,'jpg');
  for(const method of ['POST','PATCH','PUT','DELETE'])await assert.rejects(workshop(null,viewer,method,{kind:'vehicle',data:vehicle}),{status:403});
});

test('viewer can inspect vehicle costs and photos without any edit buttons',async()=>{
  const nodes={},node=k=>nodes[k]??={};
  const rows=[{id:'v',kind:'vehicle',data:vehicle,ext:'png'},{id:'i',kind:'invoice',data:workshopRecord('invoice',invoice)}];
  const c={window:{},document:{body:{dataset:{role:'viewer'}},documentElement:{lang:'en'}},page:'Workshop CMMS',MutationObserver:class{observe(){}},$:node,esc:String,crmRequest:async()=>({rows})};
  vm.runInNewContext(fs.readFileSync('dist/workshop.js','utf8'),c);
  const ui=c.window.workshopUI;await ui.load();
  assert.match(node('ws-list').innerHTML,/data-act="view"/);
  node('ws-car').onchange({target:{value:'v'}});
  assert.match(node('workshop').innerHTML,/preview=1/);
  assert.match(node('workshop').innerHTML,/SAR 25.40/);
  for(const tab of ['dashboard','vehicle','queue','invoice','inspection','document','service','history','reports']){
    ui.restore({...ui.snapshot(),tab});
    assert.doesNotMatch(node('workshop').innerHTML+node('ws-list').innerHTML,/data-act="(add|edit)"/);
  }
  for(const act of ['add','edit'])node('workshop').onclick({target:{closest:()=>({dataset:{act,id:'v'}})}});
  assert.equal(node('workshop-dialog').innerHTML,undefined);
});
