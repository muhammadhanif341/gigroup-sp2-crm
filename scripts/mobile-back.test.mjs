import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function simulate(role='storekeeper',device='desktop',prior=true){
  const events={},listeners={},buttons=[],dialogs=[],entries=prior?[null,null]:[null];
  let at=entries.length-1;
  const history={
    get state(){return entries[at]},get length(){return entries.length},
    replaceState(state){entries[at]=state},
    pushState(state){entries.splice(at+1,Infinity,state);at++},
    go(n){
      if(at+n<0||at+n>=entries.length)return;
      at+=n;
      if(!entries[at]){c.left=true;return}
      events.popstate({state:entries[at]});
    },
    back(){history.go(-1)}
  };
  const c={history,choosingWorkspace:role==='admin',page:role==='admin'?'Dashboard':role==='workshop_engineer'?'Workshop CMMS':'Stock Out',drawer:false,
    document:{addEventListener:(key,fn)=>listeners[key]=fn,documentElement:{lang:'en',classList:{remove(){}}},body:{dataset:{role},classList:{contains:()=>c.drawer}},querySelectorAll:()=>dialogs,getElementById:()=>({})},
    window:{addEventListener:(key,fn)=>events[key]=fn,matchMedia:q=>({matches:device==='installed'?q.includes('standalone'):device==='mobile'&&q.includes('coarse')}),
      confirm:msg=>{buttons.push(msg);return c.yes},workshopUI:{snapshot:()=>({tab:c.tab}),restore:s=>c.tab=s.tab,clear(){c.tab='dashboard'}}},
    crmReady:true,crmUser:{role},showWorkspaceChoice(){c.choosingWorkspace=true},closeMobileNavigation(){c.drawer=false},
    setTimeout(){},tab:'dashboard',render(){},$:()=>({})};
  if(device==='installed'){
    c.window.CloseWatcher=class{
      constructor(){c.watcher=this}
      addEventListener(key,fn){this[key]=fn}
      destroy(){this.dead=true}
    };
    c.hardwareBack=()=>{assert.ok(!c.watcher.dead);c.watcher.dead=true;c.watcher.close()};
  }
  c.window.close=()=>c.closed=true;
  const cloud=fs.readFileSync('dist/cloud.js','utf8'),html=fs.readFileSync('dist/index.html','utf8');
  vm.createContext(c);
  vm.runInContext(html.slice(html.indexOf('function go(p){'),html.indexOf('function render(){ window.renderDepartmentExpense')),c);
  vm.runInContext(cloud.slice(cloud.indexOf('function selectWorkspace('),cloud.indexOf('function startWorkspace(')),c);
  vm.runInContext(fs.readFileSync('dist/pwa.js','utf8'),c);
  c.window.mobileBack.start();
  return Object.assign(c,{dialogs,buttons,back:()=>history.back(),forward:()=>history.go(1),click:()=>listeners.click(),
    view(tab){c.window.mobileBack.remember();c.tab=tab}});
}

for(const device of ['desktop','mobile','installed']){
  test(device+' Back and Forward follow actual visits across CRM, CMMS and workspace selection',()=>{
    const c=simulate('admin',device);
    c.selectWorkspace('CRM');c.go('Inventory');c.go('Stock Out');c.go('Inventory');
    c.selectWorkspace('CMMS');c.view('vehicle');c.view('history');c.selectWorkspace('CRM');
    assert.equal(c.page,'Dashboard');
    c.back();assert.equal(c.page,'Workshop CMMS');assert.equal(c.tab,'history');
    c.back();assert.equal(c.tab,'vehicle');c.back();assert.equal(c.tab,'dashboard');
    c.back();assert.equal(c.page,'Inventory');c.back();assert.equal(c.page,'Stock Out');
    c.forward();assert.equal(c.page,'Inventory');c.go('Reports');c.forward();assert.equal(c.page,'Reports');
    for(const expected of ['Inventory','Stock Out','Inventory','Dashboard']){c.back();assert.equal(c.page,expected)}
    c.back();assert.ok(c.choosingWorkspace);assert.equal(c.buttons.length,0);
    c.document.documentElement.lang='ar';c.back();assert.match(c.buttons[0],/إغلاق/);assert.ok(!c.left);
    c.forward();assert.equal(c.page,'Dashboard');assert.ok(!c.choosingWorkspace);
    c.back();c.yes=true;c.back();assert.ok(c.left);
  });
}

test('dialog and drawer close first without consuming the underlying page',()=>{
  const c=simulate('storekeeper','mobile');
  c.go('Inventory');c.go('Reports');c.drawer=true;
  c.dialogs.push({requestClose:()=>c.dialogs.pop()});
  c.back();assert.equal(c.dialogs.length,0);assert.ok(c.drawer);
  c.back();assert.ok(!c.drawer);assert.equal(c.page,'Reports');
  c.back();assert.equal(c.page,'Inventory');
  c.back();assert.equal(c.page,'Stock Out');assert.equal(c.buttons.length,0);
  c.back();assert.equal(c.buttons[0],'Do you want to close the app?');assert.ok(!c.left);
  c.yes=true;c.back();assert.ok(c.left);
});
test('session reset discards old screens and history state contains no data',()=>{
  const c=simulate();c.go('Inventory');
  assert.doesNotMatch(JSON.stringify(c.history.state),/Inventory|Stock Out/);
  c.window.mobileBack.reset();c.page='Stock Out';c.window.mobileBack.start();
  c.back();assert.equal(c.buttons.length,1);assert.equal(c.page,'Stock Out');
  c.yes=true;c.back();assert.ok(c.left);
});
test('installed engineer on auto-login gets native confirmation before first tap',()=>{
  const c=simulate('workshop_engineer','installed',false);
  c.hardwareBack();assert.equal(c.buttons.length,1);assert.ok(!c.closed);
  c.hardwareBack();assert.equal(c.buttons.length,2);
  c.yes=true;c.hardwareBack();assert.ok(c.closed);
  c.click();c.yes=false;c.hardwareBack();assert.equal(c.buttons.length,4);
});
test('installed CMMS uses one history for native and browser Back',()=>{
  const c=simulate('workshop_engineer','installed',false);
  c.click();c.view('vehicle');c.view('history');
  c.drawer=true;c.hardwareBack();assert.equal(c.tab,'history');assert.ok(!c.drawer);
  c.hardwareBack();assert.equal(c.tab,'vehicle');
  c.back();assert.equal(c.tab,'dashboard');assert.equal(c.buttons.length,0);
  c.back();assert.equal(c.buttons.length,1);
  c.hardwareBack();assert.equal(c.buttons.length,2);
  c.window.mobileBack.reset();assert.ok(c.watcher.dead);
});
