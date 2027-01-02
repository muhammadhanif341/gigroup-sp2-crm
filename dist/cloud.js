/* Shared company data: only acknowledged server saves are committed to the screen. */
let crmRevision=0, crmUser=null, crmReady=false, crmBusy=false, crmConfirmed=null;
const crmLegacy=structuredClone(db);
let crmSetupKey=new URLSearchParams(location.hash.slice(1)).get('setup')||'';
if(crmSetupKey) history.replaceState(null,'',location.pathname+location.search);
async function crmRequest(action,options={}) {
  const response=await fetch('/api/crm?action='+action,{credentials:'same-origin',cache:'no-store',...options,headers:{'Content-Type':'application/json',...options.headers}});
  const currentRole=response.headers?.get?.('X-CRM-Role');
  if(crmReady && crmUser && currentRole && currentRole!==crmUser.role){
    location.reload();
    throw Error('Account role changed. Reloading.');
  }
  const result=await response.json().catch(()=>({error:'Unexpected server response. Please refresh.'}));
  if(!response.ok){const e=Error(result.error||'Request failed.');e.status=response.status;throw e}return result;
}
function crmStatus(text){document.getElementById('cloudstatus').textContent=text}
async function cloudSave(next,kind='save',photo,issue) {
  if(crmUser?.role==='viewer')throw Error('General Department has read-only access.');
  if(crmBusy)throw Error('A save is already in progress. Please wait.');
  const prLine=issue && document.getElementById('entryform')?.dataset?.prLine ? JSON.parse(document.getElementById('entryform').dataset.prLine) : null;
  if(prLine && (!navigator.onLine||offlineIssues.desk))throw Error('Connect to confirm a purchase request handover.');
  if(issue && crmUser?.role==='storekeeper' && (offlineIssues.desk || !navigator.onLine)){
    crmBusy=true;
    try{await offlineIssues.queue(crmUser,issue);return true}finally{crmBusy=false}
  }
  if(!crmReady||!crmUser){if(crmConfirmed)db=structuredClone(crmConfirmed);throw Error('Reload company data before saving another entry.');}
  crmBusy=true;crmStatus('Saving…');document.documentElement.classList.add('crmsaving');
  try {
    if(issue){
      const result=await crmRequest('stock-out',{method:'POST',body:JSON.stringify({revision:crmRevision,issue,...(prLine?{prLine}:{})})});
      const index=db.items.findIndex(item=>item.id===result.item.id);
      db.items[index]=result.item;
      db.tx.unshift(result.issue);
      crmConfirmed.items[index]=structuredClone(result.item);
      crmConfirmed.tx.unshift(structuredClone(result.issue));
      crmRevision=result.revision;
    }else{
      const candidate=structuredClone(next);
      const response=await crmRequest('state',{method:'PUT',body:JSON.stringify({revision:crmRevision,kind,data:candidate,photo})});
      crmRevision=response.revision;db=response.data ?? candidate;crmConfirmed=structuredClone(db);
    }
    crmStatus('Saved · Shared company data');
    if(crmUser.role==='storekeeper')rememberStockOutCatalogue();
  } catch(e) {
    if(issue && !prLine && crmUser?.role==='storekeeper' && e instanceof TypeError){
      await offlineIssues.queue(crmUser,issue);return true;
    }
    if(crmConfirmed)db=structuredClone(crmConfirmed);
    if ([400, 403, 413, 415, 422, 429].includes(e.status)) {
      crmStatus('Changes were rejected · Review the message and correct the entry');
      render();
      throw e;
    }
    // A failed response can be an acknowledged server commit whose response was lost.
    // Require a fresh load before another write; never retry a movement blindly.
    crmReady=false;crmStatus('Save not confirmed · Reload company data');
    document.getElementById('cloudreload').hidden=false;
    const dialog = document.querySelector('dialog[open]');
    if (dialog && !dialog.querySelector('[data-reload-company]')) {
      const reload = document.createElement('button');
      reload.type = 'button';
      reload.dataset.reloadCompany = '';
      reload.textContent = 'Reload saved records and close edit';
      reload.onclick = () => crmReload();
      dialog.append(reload);
      dialog.addEventListener('close', () => reload.remove(), {once: true});
    }
    render();throw e;
  } finally {crmBusy=false;document.documentElement.classList.remove('crmsaving')}
}
function crmPanel(title,body){document.getElementById('labels-resume').hidden=true;document.getElementById('cloudgate').innerHTML=`<div class="cloudcard"><div class="eyebrow">GIGROUP STORE DESK</div><h1>${title}</h1>${body}<p id="cloudmessage" role="alert"></p></div>`;document.documentElement.classList.add('crmblocked')}
function crmForgotPassword(){
  const loginEmail=document.getElementById('cloudemail').value;
  crmPanel('Forgot password?',`<p>Enter your work email to request a password reset from your administrator.</p><form id="forgotform"><label for="forgotemail">Email</label><input id="forgotemail" name="email" type="email" required maxlength="254" autocomplete="email"><button class="primary">Request password reset</button></form><a class="auth-text-link" href="#sign-in" onclick="event.preventDefault();crmShowLogin()">Back to sign in</a>`);
  const form=document.getElementById('forgotform');
  form.elements.email.value=loginEmail;
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button'), message=document.getElementById('cloudmessage');
    button.disabled=true;
    try{
      await crmRequest('forgot-password',{method:'POST',body:JSON.stringify({email:form.elements.email.value})});
      form.hidden=true;
      message.textContent='If your employee account is active, your administrator will see your request. Contact them for your new password.';
    }catch(error){message.textContent=error.message;button.disabled=false}
  };
}
function crmShowLogin(setup=false){
  window.mobileBack?.reset();
  choosingWorkspace=false;
  document.body.dataset.workspace='';
  document.body.dataset.role='';
  document.getElementById('team').innerHTML='';
  document.getElementById('table').innerHTML='';
  window.workshopUI?.clear();
  if(typeof offlineIssues!=='undefined')offlineIssues.clear();
  crmPanel(setup?'Create owner account':'Sign in',`<p>${setup?'Choose your administrator email and password. This setup works once.':'Use your company account on any device.'}</p><form id="cloudlogin">${setup?'<label for="cloudname">Your name</label><input id="cloudname" name="name" required maxlength="100" autocomplete="name">':''}<label for="cloudemail">Email</label><input id="cloudemail" name="email" type="email" required autocomplete="username"><label for="cloudpassword">Password ${setup?'(at least 8 characters)':''}</label><input id="cloudpassword" name="password" type="password" required minlength="${setup?8:1}" maxlength="128" autocomplete="${setup?'new-password':'current-password'}">${setup?'':'<a class="auth-text-link" href="#forgot-password" onclick="event.preventDefault();crmForgotPassword()">Forgot Password?</a>'}<button class="primary" style="margin-top:22px;width:100%">${setup?'Create owner account':'Sign in'}</button></form>`);
  document.getElementById('cloudlogin').onsubmit=async event=>{
    event.preventDefault();const form=event.target,button=form.querySelector('button'),body=Object.fromEntries(new FormData(form));button.disabled=true;
    try {
      if(setup){await crmRequest('setup',{method:'POST',body:JSON.stringify({...body,token:crmSetupKey})});crmSetupKey=''}
      const response=await fetch('/api/auth/sign-in/email',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:body.email,password:body.password})});
      const result=await response.json();if(!response.ok)throw Error(result.message||result.error||'Sign in failed.');form.reset();await crmStart();
    }catch(e){document.getElementById('cloudmessage').textContent=e.message}finally{button.disabled=false}
  };
}
let choosingWorkspace=false;
function selectWorkspace(system){
  if(!crmReady||!['admin','viewer'].includes(crmUser?.role)||!['CRM','CMMS'].includes(system))return;
  const fromChoice=choosingWorkspace;
  if(fromChoice)window.mobileBack?.remember();
  choosingWorkspace=false;
  if(fromChoice)page=system==='CMMS'?'Workshop CMMS':'Dashboard';
  document.getElementById('cloudgate').innerHTML='';
  document.documentElement.classList.remove('crmblocked');
  go(system==='CMMS'?'Workshop CMMS':'Dashboard');
}
function startWorkspace(){
  crmUnlock();
  window.mobileBack?.start();
  showWorkspaceChoice();
}
function showWorkspaceChoice(){
  if(!['admin','viewer'].includes(crmUser.role))return;
  choosingWorkspace=true;
  crmPanel('Choose your workspace',`<div class="workspace-choice">
    <button type="button" onclick="selectWorkspace('CRM')">${uiIcons.inventory}<strong>CRM</strong><span>Store &amp; inventory</span></button>
    <button type="button" onclick="selectWorkspace('CMMS')">${uiIcons.reports}<strong>CMMS</strong><span>Workshop &amp; vehicles</span></button>
  </div><button type="button" onclick="crmLogout()">Sign out</button>`);
}
async function crmStart(){
  try {
    let result;
    try{result=await crmRequest('state&startup=1')}
    catch(e){
      if(e.status!==401)throw e;
      const setup=await crmRequest('setup');
      if(setup.configured)crmShowLogin();
      else if(crmSetupKey)crmShowLogin(true);
      else crmPanel('Owner setup required','<p>Open the private owner setup link provided by your administrator.</p><button onclick="location.reload()">Retry</button>');
      return;
    }
    crmUser=result.user;
    if(typeof offlineIssues!=='undefined')offlineIssues.activate(crmUser);
    page=({workshop_engineer:'Workshop CMMS',storekeeper:'Stock Out',applicant:'Purchase Requests',purchaser:'Purchase Requests'})[crmUser.role] || 'Dashboard';
    document.getElementById('clouduser').textContent=crmUser.name+' · '+(crmUser.role==='workshop_engineer'?'Workshop Engineer':crmUser.role==='viewer'?'General Department (Read only)':crmUser.role);
    db=result.data;crmRevision=result.revision;crmConfirmed=structuredClone(db);crmReady=true;
    if(!db.items.length&&!db.tx.length&&(crmLegacy.items.length||crmLegacy.tx.length)&&crmUser.role==='admin'){
      crmPanel('Transfer your existing records',`<p>This browser has <strong>${crmLegacy.items.length} inventory items</strong> and <strong>${crmLegacy.tx.length} stock entries</strong>. The company database is empty.</p><p>Transfer these records once so your other devices can use them. Physical quantities and history stay the same.</p><button id="cloudtransfer" class="primary">Transfer to company database</button><button id="cloudempty" style="margin-top:12px">Start with empty company records</button>`);
      document.getElementById('cloudtransfer').onclick=async()=>{const b=document.getElementById('cloudtransfer');b.disabled=true;try{await cloudSave(crmLegacy,'migrate');startWorkspace()}catch(e){document.getElementById('cloudmessage').textContent=e.message;b.disabled=false}};
      document.getElementById('cloudempty').onclick=startWorkspace;
      return;
    }
    startWorkspace();
    if(crmUser.role==='storekeeper') openForm('out');
  }catch(e){
    if(e instanceof TypeError && typeof offlineIssues!=='undefined'){
      try{if(await offlineIssues.showDesk())return}catch{}
    }
    if([401,403].includes(e.status)&&typeof offlineIssues!=='undefined')offlineIssues.clear();
    crmPanel('Connection needs attention',`<p>${esc(e.message)}</p><button onclick="crmStart()">Retry connection</button>`)}
}
function rememberStockOutCatalogue(){
  if(typeof offlineIssues==='undefined'||crmUser?.role!=='storekeeper')return;
  offlineIssues.remember(crmUser,crmConfirmed,crmRevision).then(()=>offlineIssues.badge()).catch(()=>crmStatus('Offline storage unavailable'));
}
function crmUnlock(){rememberStockOutCatalogue();document.body.dataset.role=crmUser.role;document.documentElement.classList.remove('crmblocked');document.getElementById('cloudgate').innerHTML='';document.getElementById('cloudreload').hidden=true;crmStatus('Shared company data · Connected');render();crmRenderTeam()}
async function crmReload(){if(crmBusy||choosingWorkspace)return;if(page==='Workshop CMMS')return window.workshopUI.load();crmReady=false;try{const result=await crmRequest('state');db=result.data;crmRevision=result.revision;crmConfirmed=structuredClone(db);crmReady=true;document.querySelectorAll('dialog[open]').forEach(d=>d.close());crmUnlock()}catch(e){toast(e.message)}}
async function crmLogout(){
  if(crmBusy)return;
  try{const r=await fetch('/api/auth/sign-out',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error('Sign out failed. Please retry.');crmReady=false;crmUser=null;crmConfirmed=null;document.querySelectorAll('dialog[open]').forEach(d=>d.close());db={items:[],tx:[]};render();crmShowLogin()}catch(e){toast(e.message)}
}
async function crmRenderTeam(){
  if(page!=='Team'||!crmUser)return;
  const panel=document.getElementById('team');
  if(crmUser.role!=='admin'){panel.innerHTML='<div class="panelhead"><h2>Company access</h2></div><p style="padding:22px">Ask the administrator to manage employee accounts.</p>';return}
  try{
    const {members}=await crmRequest('members');
    panel.innerHTML=`<div class="panelhead"><h2>Employee accounts</h2><button class="primary" onclick="crmAddMember()">＋ Add employee</button></div>${members.map(m=>`<div class="member"><div><strong>${esc(m.name)}</strong>${m.password_reset_requested_at?'<p class="pill">Password reset requested</p>':''}<div class="role">${esc(m.email)} · ${esc(m.role==='workshop_engineer'?'Workshop Engineer':m.role==='viewer'?'General Department (Read only)':m.role)} · ${m.active?'Active':'Disabled'}</div></div>${m.role==='admin'?'<span class="pill">Administrator</span>':`<div class="actions"><button type="button" data-id="${esc(m.id)}" data-role="${esc(m.role)}" data-name="${esc(m.name)}" onclick="crmEditRole(this)">Edit role</button><button type="button" data-id="${esc(m.id)}" data-email="${esc(m.email)}" onclick="crmResetPassword(this)">Reset password</button><button data-id="${esc(m.id)}" data-active="${!m.active}" onclick="crmToggleMember(this)">${m.active?'Disable access':'Enable access'}</button></div>`}</div>`).join('')}`;
  }catch(e){panel.textContent=e.message}
}
const employeeRoleOptions='<option value="viewer">General Department (Read only)</option><option value="purchaser">Purchaser — view and print approved requests</option><option value="applicant">Applicant — submit and track own purchase requests</option><option value="storekeeper">Storekeeper — new movements, view stock</option><option value="manager">Manager — inventory, edit, SAP completion</option><option value="workshop_engineer">Workshop Engineer — CMMS only</option>';
function crmChangePassword(){
  if(!crmReady || !crmUser)return;
  closeMobileNavigation();
  crmPasswordDialog();
}
function crmResetPassword(button){
  crmPasswordDialog(button.dataset);
}
function crmPasswordDialog(employee){
  const dialog=document.getElementById('cloudmemberdialog');
  const title=employee?'Reset password':'Change password';
  const email=employee?employee.email:crmUser.email;
  dialog.innerHTML=`<form>
    <h2>${title}</h2><p>${esc(email)}</p>
    ${employee?'':`<label>Current password<input name="current" type="password" required maxlength="128" autocomplete="current-password" autofocus></label>`}
    <label>New password<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
    <label>Confirm new password<input name="confirm" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label>
    ${employee?'':'<p class="formintro">Use at least 8 characters. Other devices will be signed out.</p>'}
    <p role="alert"></p>
    <div class="actions"><button type="button">Cancel</button><button class="primary">${title}</button></div>
  </form>`;
  const form=dialog.querySelector('form');
  const cancel=form.querySelector('[type=button]');
  const save=form.querySelector('.primary');
  dialog.addEventListener('close',()=>form.reset(),{once:true});
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(save.disabled)event.preventDefault()};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(save.disabled)return;
    const message=form.querySelector('[role=alert]');
    const password=form.elements.password.value;
    if(password!==form.elements.confirm.value){message.textContent='Passwords do not match.';return}
    if(!employee && password===form.elements.current.value){
      message.textContent='Choose a different new password.';
      return;
    }
    message.textContent='';
    save.disabled=cancel.disabled=true;
    try{
      if(employee){
        await crmRequest('employee-password',{method:'POST',body:JSON.stringify({id:employee.id,password})});
      }else{
        const response=await fetch('/api/auth/change-password',{
          method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({currentPassword:form.elements.current.value,newPassword:password,revokeOtherSessions:true})
        });
        const result=await response.json();
        if(!response.ok){
          if(result.code==='INVALID_PASSWORD')throw Error('Current password is incorrect.');
          throw Error(result.message||'Password change failed. Please try again.');
        }
      }
      if(form.isConnected && dialog.open)dialog.close();
      toast(employee?'Employee password reset.':'Password changed.');
      if(employee)await crmRenderTeam();
    }catch(error){message.textContent=error.message}
    finally{save.disabled=cancel.disabled=false}
  };
  dialog.showModal();
}
function crmEditRole(button){
  const dialog=document.getElementById('cloudmemberdialog');
  const {id,role,name}=button.dataset;
  dialog.innerHTML=`<form><h2>Edit role</h2><p>${esc(name)}</p><label>Role<select name="role">${employeeRoleOptions}</select></label><p role="alert"></p><div class="actions"><button type="button">Cancel</button><button class="primary">Save changes</button></div></form>`;
  const form=dialog.querySelector('form');
  form.elements.role.value=role;
  form.querySelector('[type=button]').onclick=()=>dialog.close();
  form.onsubmit=async event=>{
    event.preventDefault();
    const save=form.querySelector('.primary');
    save.disabled=true;
    try{
      await crmRequest('members',{method:'PATCH',body:JSON.stringify({id,role:form.elements.role.value,previousRole:role})});
      dialog.close();
      await crmRenderTeam();
      toast('Employee role updated.');
    }catch(error){form.querySelector('[role=alert]').textContent=error.message}
    finally{save.disabled=false}
  };
  dialog.showModal();
}
function crmAddMember(){
  const dialog=document.getElementById('cloudmemberdialog');dialog.innerHTML='<form id="cloudmemberform"><h2>Add employee</h2><label>Name</label><input name="name" required maxlength="100"><label>Email</label><input name="email" type="email" required><label>Password (at least 8 characters)</label><input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"><label>Role</label><select name="role">' + employeeRoleOptions + '</select><p id="cloudmembererror" role="alert"></p><div class="actions"><button type="button" onclick="this.closest(\'dialog\').close()">Cancel</button><button class="primary">Create account</button></div></form>';
  document.getElementById('cloudmemberform').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.primary');b.disabled=true;try{await crmRequest('members',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});e.target.reset();dialog.close();await crmRenderTeam();toast('Employee account created.')}catch(err){document.getElementById('cloudmembererror').textContent=err.message}finally{b.disabled=false}};dialog.showModal();
}
async function crmToggleMember(button){button.disabled=true;try{await crmRequest('members',{method:'PATCH',body:JSON.stringify({id:button.dataset.id,active:button.dataset.active==='true'})});await crmRenderTeam()}catch(e){toast(e.message);button.disabled=false}}
window.crmRenderTeam=crmRenderTeam;
setInterval(async()=>{
  if(!crmReady||crmBusy||document.hidden||document.querySelector('dialog[open]'))return;
  if(choosingWorkspace)return;
  if(page==='Workshop CMMS'){
    try{await crmRequest('me')}catch(e){if([401,403].includes(e.status))location.reload()}
    return;
  }
  if(page==='Purchase Requests') loadPurchases(true);
  const requestedRevision=crmRevision;try{const r=await crmRequest('state&revision='+requestedRevision);if(!crmBusy&&crmReady&&crmRevision===requestedRevision&&!r.unchanged&&r.revision>crmRevision){db=r.data;crmRevision=r.revision;crmConfirmed=structuredClone(db);rememberStockOutCatalogue();render();crmStatus('Updated from company database')}}catch(e){crmStatus('Connection interrupted · Saved records remain on server');if(e.status===401){crmReady=false;db={items:[],tx:[]};render();crmShowLogin()}}
},15000);
window.addEventListener('online',()=>{if(crmReady&&!document.querySelector('dialog[open]'))crmReload()});
crmStart();
let historyStockPreview=null;
async function openHistoryStock(){
 const dialog=$('historystockdialog');historyStockPreview=null;
 dialog.innerHTML='<h2>Apply imported Stock Out to inventory</h2><p class="importhelp">Use this only when the quantities in a history-only import have NOT already been deducted from your physical inventory. Existing entries stay in place. Each entry can reduce stock once. Zero-stock and insufficient entries stay pending for physical deduction. Complete and SAP-posted entries are included when stock is sufficient; their SAP status and Edit/Cancel locks stay unchanged.</p><label for="historybatch">History-only Stock Out import</label><select id="historybatch" onchange="previewHistoryStockBatch()"><option value="">Choose an import…</option></select><label for="historymode">Deduction mode</label><select id="historymode" onchange="previewHistoryStockBatch()"><option value="available">Deduct items with enough stock — skip zero/insufficient stock</option><option value="strict">Apply only when every remaining entry qualifies</option></select><div id="historypreview"></div><p id="historyerror" role="alert" style="color:#b44335;white-space:pre-wrap"></p><label class="importcheck"><input id="historyconfirm" type="checkbox" onchange="$(\'historyapply\').disabled=!this.checked||!historyStockPreview||historyStockPreview.errors.length>0"><span>The entries selected for deduction have not previously reduced the physical quantities shown above.</span></label><div class="actions"><button onclick="$(\'historystockdialog\').close()">Close</button><button id="historyapply" class="primary" disabled onclick="applyHistoryStockBatch()">Deduct from physical inventory once</button></div>';
 dialog.showModal();
 try{const {batches}=await crmRequest('history-stock');$('historybatch').innerHTML='<option value="">Choose an import…</option>'+batches.slice().reverse().map(b=>`<option value="${esc(b.id)}" ${b.stockAppliedAt?'disabled':''}>${esc(b.file)} · ${esc(new Date(b.time).toLocaleString())} · ${b.added} rows${b.stockAppliedAt?' · Already deducted':b.stockPartiallyAppliedAt?' · Partly deducted; remaining entries only':''}</option>`).join('');if(!batches.length)$('historyerror').textContent='No history-only Stock Out imports were found.'}catch(e){$('historyerror').textContent=e.message}
}
async function previewHistoryStockBatch(){
 historyStockPreview=null;$('historyapply').disabled=true;$('historyconfirm').checked=false;$('historypreview').innerHTML='';$('historyerror').textContent='';
 const id=$('historybatch').value,mode=$('historymode').value;if(!id)return;
 try{const p=await crmRequest('history-stock&batch='+encodeURIComponent(id)+'&mode='+encodeURIComponent(mode));if($('historybatch').value!==id||$('historymode').value!==mode)return;historyStockPreview=p;$('historypreview').innerHTML=`<p>${p.entries} entries to deduct · ${p.changes.length} eligible items · ${p.skipped} entries skipped (including ${p.alreadyApplied} already deducted). No new Stock Out entries will be created.</p><div class="tablewrap" style="max-height:40vh"><table><thead><tr><th>Item No.</th><th>Description</th><th>Available</th><th>Deduct</th><th>After</th><th>UOM</th></tr></thead><tbody>${p.changes.map(c=>`<tr><td>${esc(c.item)}</td><td>${esc(c.description)}</td><td>${c.before}</td><td>${c.quantity}</td><td>${c.after}</td><td>${esc(c.uom)}</td></tr>`).join('')}</tbody></table></div>${p.skippedEntries.length?'<details style="margin-top:15px"><summary>Skipped entries — no deduction</summary><div class="tablewrap" style="max-height:25vh"><table><thead><tr><th>Item</th><th>Quantity</th><th>Reason</th></tr></thead><tbody>'+p.skippedEntries.map(t=>'<tr><td>'+esc(t.item)+'</td><td>'+t.quantity+'</td><td>'+esc(t.reason)+'</td></tr>').join('')+'</tbody></table></div></details>':''}`;$('historyerror').textContent=p.errors.join('\n')}catch(e){$('historyerror').textContent=e.message}
}
async function applyHistoryStockBatch(){
 const p=historyStockPreview;if(!p||p.errors.length||!$('historyconfirm').checked||crmBusy)return;
 crmBusy=true;$('historyapply').disabled=true;document.documentElement.classList.add('crmsaving');
 try{await crmRequest('history-stock',{method:'POST',body:JSON.stringify({revision:p.revision,batchId:p.batch.id,mode:p.mode})});historyStockPreview=null;$('historystockdialog').close();crmBusy=false;await crmReload();toast(p.entries+' eligible entries deducted once. '+p.skipped+' entries skipped; existing records retained.')}catch(e){historyStockPreview=null;$('historyerror').textContent=e.message+' Preview the import again before retrying.';crmReady=false;$('cloudreload').hidden=false;crmStatus('Reload company data before another save.')}finally{crmBusy=false;document.documentElement.classList.remove('crmsaving')}
}
