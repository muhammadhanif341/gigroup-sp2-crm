import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function simulate(role='storekeeper',mobile=true,installed=false){
  const events={},listeners={},buttons=[],dialogs=[],history={state:null,length:3,back(){c.left=true},pushState(state){this.state=state}};
  const c={history,choosingWorkspace:false,page:'Stock Out',drawer:false,
    document:{addEventListener:(key,fn)=>listeners[key]=fn,documentElement:{lang:'en'},body:{dataset:{role},classList:{contains:()=>c.drawer}},querySelectorAll:()=>dialogs},
    window:{addEventListener:(key,fn)=>events[key]=fn,matchMedia:()=>({matches:mobile}),
      confirm:msg=>{buttons.push(msg);return c.yes},workshopUI:{snapshot:()=>({tab:c.tab}),restore:s=>c.tab=s.tab,clear(){}}},
    showWorkspaceChoice(){c.choosingWorkspace=true},closeMobileNavigation(){c.drawer=false},
    go(p){if(p!==c.page)c.window.mobileBack.remember();c.page=p}};
  if(installed){
    c.page='Workshop CMMS';c.tab='dashboard';
    c.window.matchMedia=q=>({matches:q==='(display-mode: standalone)'});
    c.window.CloseWatcher=class{
      constructor(){c.watcher=this}
      addEventListener(key,fn){this[key]=fn}
      destroy(){this.dead=true}
    };
    c.hardwareBack=()=>{assert.ok(!c.watcher.dead);c.watcher.dead=true;c.watcher.close()};
    c.click=()=>listeners.click();
    history.length=1;
    history.pushState=state=>{history.state=state;history.length++};
    c.window.close=()=>c.closed=true;
    c.setTimeout=()=>{};
  }
  vm.runInNewContext(fs.readFileSync('dist/pwa.js','utf8'),c);
  c.window.mobileBack.start();
  return Object.assign(c,{dialogs,buttons,back(){history.state=null;events.popstate({state:null})}});
}
test('mobile Back dismisses dialog and drawer before CRM tabs and exit confirmation',()=>{
  const c=simulate();
  c.go('Inventory');c.go('Reports');c.drawer=true;
  c.dialogs.push({requestClose:()=>c.dialogs.pop()});
  c.back();assert.equal(c.dialogs.length,0);assert.ok(c.drawer);
  c.back();assert.ok(!c.drawer);assert.equal(c.page,'Reports');
  c.back();assert.equal(c.page,'Inventory');
  c.back();assert.equal(c.page,'Stock Out');assert.equal(c.buttons.length,0);
  c.back();assert.equal(c.buttons[0],'Do you want to close the app?');assert.ok(!c.left);
  c.yes=true;c.back();assert.ok(c.left);
});
test('admin returns through workshop and workspace picker before exit',()=>{
  const c=simulate('admin');
  c.page='Dashboard';c.go('Workshop CMMS');c.tab='vehicle';c.window.mobileBack.remember();c.tab='history';c.go('Dashboard');
  c.back();assert.equal(c.page,'Workshop CMMS');assert.equal(c.tab,'history');
  c.back();assert.equal(c.tab,'vehicle');c.back();assert.equal(c.page,'Dashboard');
  c.back();assert.ok(c.choosingWorkspace);assert.equal(c.buttons.length,0);
  c.document.documentElement.lang='ar';c.back();assert.match(c.buttons[0],/إغلاق/);
});
test('session reset discards old screens and desktop browser is left alone',()=>{
  const c=simulate();c.go('Inventory');c.window.mobileBack.reset();c.window.mobileBack.start();
  c.back();assert.equal(c.buttons.length,1);
  const d=simulate('admin',false);d.go('Reports');d.back();assert.equal(d.buttons.length,0);assert.equal(d.page,'Reports');
});
test('installed engineer on auto-login gets native confirmation before first tap',()=>{
  const c=simulate('workshop_engineer',false,true);
  assert.equal(c.history.length,1);
  c.hardwareBack();assert.equal(c.buttons.length,1);assert.ok(!c.closed);
  c.hardwareBack();assert.equal(c.buttons.length,2);
  c.yes=true;c.hardwareBack();assert.ok(c.closed);
  c.click();c.yes=false;c.hardwareBack();assert.equal(c.buttons.length,4);
});
test('installed CMMS handles repeated platform Back without popstate, and browser fallback',()=>{
  const c=simulate('workshop_engineer',false,true);
  c.click();
  for(const tab of ['vehicle','history']){c.window.mobileBack.remember();c.tab=tab}
  c.drawer=true;c.hardwareBack();assert.equal(c.tab,'history');assert.ok(!c.drawer);
  c.hardwareBack();assert.equal(c.tab,'vehicle');
  c.hardwareBack();assert.equal(c.tab,'dashboard');
  assert.equal(c.buttons.length,0);
  c.back();assert.equal(c.buttons.length,1);
  c.hardwareBack();assert.equal(c.buttons.length,2);
  c.window.mobileBack.reset();assert.ok(c.watcher.dead);
});
