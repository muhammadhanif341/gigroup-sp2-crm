let gigroupInstallPrompt=null;
function pwaIsInstalled(){return !!window.matchMedia?.('(display-mode: standalone)').matches||(typeof navigator!=='undefined'&&navigator.standalone===true)}
function updatePWAInstallUI(){const button=document.getElementById('pwainstall');if(!button)return;button.classList.toggle('hidden',pwaIsInstalled())}
function updatePWAConnection(){const label=document.getElementById('pwaconnection');if(label&&typeof navigator!=='undefined')label.textContent=navigator.onLine?'':'Offline — local records only'}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();gigroupInstallPrompt=event;updatePWAInstallUI()});
window.addEventListener('appinstalled',()=>{gigroupInstallPrompt=null;document.getElementById('pwainstall')?.classList.add('hidden');toast('GIGROUP app installed.')});
window.addEventListener('online',updatePWAConnection);window.addEventListener('offline',updatePWAConnection);
async function installGIGROUPApp(){if(pwaIsInstalled())return;if(gigroupInstallPrompt){const prompt=gigroupInstallPrompt;gigroupInstallPrompt=null;try{await prompt.prompt();await prompt.userChoice}catch{showPWAInstallSteps()}return}showPWAInstallSteps()}
function showPWAInstallSteps(){const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);document.getElementById('installappsteps').innerHTML=ios?'<p>On iPhone / iPad:</p><ol><li>Open this CRM in Safari.</li><li>Tap the <strong>Share</strong> button.</li><li>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li></ol>':'<p>On Android:</p><ol><li>Open this CRM in Chrome and sign in if asked.</li><li>Tap the browser menu <strong>⋮</strong>.</li><li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li></ol><p>On a computer, look for the install option in the browser address bar or menu.</p>';document.getElementById('installappdialog').showModal()}
window.addEventListener('load',()=>{updatePWAInstallUI();updatePWAConnection();if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{ /* Browser-menu installation remains available; no false offline claim. */ })});

// Only numeric positions go in browser history. Keep screen data in this login.
window.mobileBack=(()=>{
  const screens=[],opened=[];
  const marker='gigroupBack';
  let active=false,restoring=false,watcher=null,resumable=false;
  let index=0,session='',offset=0,platform=false;
  const state=position=>({...history.state,[marker]:{session,position,depth:offset+position+1}});
  function capture(){
    if(choosingWorkspace)return {choice:true};
    return {page,workshop:page==='Workshop CMMS'?window.workshopUI?.snapshot?.():null};
  }
  function reset(){
    watcher?.destroy();
    watcher=null;
    active=resumable=false;
    screens.length=opened.length=index=0;
  }
  function start(){
    reset();
    active=true;
    platform=pwaIsInstalled()||!!window.matchMedia?.('(pointer: coarse)').matches;
    session=Date.now()+'-'+Math.random();
    // A reload or a new login can be above old same-document entries. Never
    // restore their screen data, even if another employee used this tab.
    const old=history.state?.[marker];
    offset=Number.isSafeInteger(old?.depth)?old.depth:Number(old===true);
    try{
      history.replaceState(state(-1),'');
      history.pushState(state(0),'');
    }catch{ /* Native close requests still work when history is restricted. */ }
    watch();
  }
  function remember(){
    if(!active||restoring)return;
    screens[index]=capture();
    screens.length=index+1;
    try{history.pushState(state(index+1),'')}catch{return}
    index++;
  }
  function restore(screen){
    restoring=true;
    try{
      if(screen.choice){
        window.workshopUI?.clear();
        showWorkspaceChoice();
        return;
      }
      if(choosingWorkspace)selectWorkspace(screen.page==='Workshop CMMS'?'CMMS':'CRM');
      if(page!==screen.page)go(screen.page);
      if(screen.workshop&&page==='Workshop CMMS')window.workshopUI.restore(screen.workshop);
    }finally{restoring=false}
  }
  document.addEventListener('beforetoggle',e=>{
    if(e.target.tagName!=='DIALOG')return;
    const i=opened.indexOf(e.target);
    if(i>=0)opened.splice(i,1);
    if(e.newState==='open')opened.push(e.target);
  },true);
  function dismiss(){
    const modal=opened.filter(d=>d.open).at(-1)||Array.from(document.querySelectorAll('dialog[open]')).at(-1);
    if(modal){
      if(modal.requestClose)modal.requestClose();
      else if(modal.dispatchEvent(new Event('cancel',{cancelable:true})))modal.close();
      return true;
    }
    if(document.body.classList.contains('draweropen')){closeMobileNavigation();return true}
    return false;
  }
  function exit(fromBase){
    const ar=document.documentElement.lang==='ar';
    if(!window.confirm(ar?'هل تريد إغلاق التطبيق؟':'Do you want to close the app?')){
      if(fromBase)history.go(1);
      return;
    }
    const depth=offset+(fromBase?0:1);
    reset();
    resumable=true;
    // history.length also counts Forward entries. Never assume they are
    // previous pages. Skip only this app's entries on confirmed exit.
    if(depth)history.go(-depth-1);
    else history.back();
    if(platform||history.length<=depth+1)window.close();
    setTimeout(()=>{
      if(!resumable)return;
      if(depth&&history.state?.[marker]?.session===session)history.go(-depth);
      toast(ar?'يمكنك الآن إغلاق التطبيق أو علامة التبويب':'You can now close this app or tab.');
    },450);
  }
  window.addEventListener('popstate',event=>{
    const target=event.state?.[marker];
    if(!active||target?.session!==session)return;
    const next=target.position;
    if(next===index)return;
    if(dismiss()){history.go(index-next);return}
    if(next===-1){exit(true);return}
    if(!screens[next])return;
    screens[index]=capture();
    index=next;
    restore(screens[index]);
  });
  // Android may dispatch a platform close request instead of traversing
  // history. Use the same history traversal, never a second stack.
  function watch(){
    if(!active||!platform||watcher||!window.CloseWatcher)return;
    try{
      const instance=new window.CloseWatcher();
      watcher=instance;
      instance.addEventListener('close',()=>{
        if(watcher!==instance)return;
        watcher=null;
        if(document.querySelectorAll('dialog[open]').length){setTimeout(watch,0);return}
        if(!dismiss()){
          if(index>0)history.back();
          else exit(false);
        }
        watch();
      });
    }catch{watcher=null}
  }
  document.addEventListener('click',()=>{if(resumable)start()},true);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&document.body?.classList.contains('draweropen')){
      event.preventDefault();closeMobileNavigation();
    }
  },true);
  window.addEventListener('pageshow',e=>{if(e.persisted&&resumable)start();else watch()});
  return {start,reset,remember};
})();
