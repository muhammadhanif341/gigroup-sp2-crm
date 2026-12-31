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
// Use platform close requests for installed Android apps. Keep the actual
// screens in memory so history never contains employee or vehicle data.
window.mobileBack=(()=>{
  const trail=[],opened=[];
  const marker='gigroupBack';
  let active=false,restoring=false,watcher=null,armed=false,resumable=false;
  function watch(){
    if(!active||watcher||!window.CloseWatcher)return;
    try{
      const instance=new window.CloseWatcher();
      watcher=instance;
      instance.addEventListener('close',()=>{
        if(watcher!==instance)return;
        watcher=null;
        // A modal has its own platform close handler and may share a group.
        if(document.querySelectorAll('dialog[open]').length){setTimeout(watch,0);return}
        handleBack(false);
      });
    }catch{watcher=null}
  }
  function guard(){
    if(!active||armed)return;
    try{
      if(!history.state?.[marker])history.pushState({...history.state,[marker]:true},'');
      armed=true;
    }catch{ /* The platform close handler can operate without history. */ }
  }
  function arm(){
    watch();
    guard();
  }
  function reset(){
    watcher?.destroy();
    watcher=null;
    active=armed=resumable=false;
    trail.length=0;
    opened.length=0;
  }
  function start(){
    reset();
    active=!!window.matchMedia?.('(pointer: coarse), (max-width: 900px), (display-mode: standalone)').matches||pwaIsInstalled();
    watch();
    // A history entry created before the first tap can be skipped by Chrome.
    // With native handling, wait for the first interaction to add a fallback.
    if(!watcher||history.state?.[marker]||window.navigator?.userActivation?.hasBeenActive)guard();
  }
  function remember(){
    if(!active||restoring)return;
    arm();
    trail.push({page,workshop:page==='Workshop CMMS'?window.workshopUI?.snapshot?.():null});
  }
  function restore(previous){
    restoring=true;
    try{
      if(page!==previous.page)go(previous.page);
      if(previous.workshop&&page==='Workshop CMMS')window.workshopUI.restore(previous.workshop);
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
  function handleBack(fromHistory){
    if(!active)return;
    if(dismiss()){arm();return}
    if(trail.length){
      arm();
      restore(trail.pop());
      return;
    }
    if(document.body.dataset.role==='admin'&&!choosingWorkspace){
      arm();
      window.workshopUI?.clear();
      showWorkspaceChoice();
      return;
    }
    const ar=document.documentElement.lang==='ar';
    if(!window.confirm(ar?'هل تريد إغلاق التطبيق؟':'Do you want to close the app?')){
      arm();
      return;
    }
    const extra=!fromHistory&&armed;
    const prior=history.length>(armed||fromHistory?2:1);
    reset();
    resumable=true;
    if(prior){
      if(extra)history.go(-2);else history.back();
    }else{
      if(extra)history.back();
      window.close();
      setTimeout(()=>{if(!active)toast(ar?'اضغط رجوع مرة أخرى للخروج':'Press Back again to exit')},350);
    }
  }
  window.addEventListener('popstate',event=>{
    if(!active||!armed||event.state?.[marker])return;
    armed=false;
    handleBack(true);
  });
  document.addEventListener('click',()=>{
    if(resumable)start();
    arm();
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&document.body?.classList.contains('draweropen')){
      event.preventDefault();closeMobileNavigation();return;
    }
    arm();
  },true);
  window.addEventListener('pageshow',e=>{if(e.persisted&&resumable)start();else watch()});
  return {start,reset,remember};
})();
