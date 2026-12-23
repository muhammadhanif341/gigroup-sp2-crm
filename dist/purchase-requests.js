let queueVersion=0;
async function openStoreQueue(){
 const dialog=$('pr-store-queue'),list=$('pr-store-rows'),version=++queueVersion;
 list.textContent='Loading requests…';
 if(!dialog.open)dialog.showModal();
 try{
   const {requests}=await crmRequest('store-queue');
   if(version!==queueVersion)return;
   list.replaceChildren();
   for(const row of requests){
     const group=document.createElement('section');
     group.innerHTML='<h3>PR-'+esc(row.number)+' · '+esc(row.requester)+'</h3>';
     (row.lines||[row]).forEach((line,index)=>{
       const left=remainingPR(row,line,index);
       if(left<=0)return;
       const item=db.items.find(i=>i.id===line.item);
       const available=item && item.uom?.toLowerCase()===line.uom.toLowerCase()?item.qty:0;
       const card=document.createElement('div');card.className='pr-issue-line';
       card.innerHTML='<strong>'+esc(line.item)+'</strong> '+esc(item?.name||'')+
         '<p>Remaining: '+esc(left)+' '+esc(line.uom)+' · Available: '+esc(available)+'</p>';
       if(available>0){
         const btn=document.createElement('button');btn.textContent='Issue from Store';
         btn.onclick=()=>{
           dialog.close();openForm('out',item.id);
           const form=$('entryform');
           form.dataset.prLine=JSON.stringify({id:row.id,index,revision:row.edit_revision});
           $('formtitle').textContent='Stock Out · PR-'+row.number;
           $('f-applicant_name').value=row.requester;$('f-applicant_name').readOnly=true;
           $('f-qty').max=available;$('f-qty').value='';
           $('f-item-suffix').readOnly=true;
           const wanted=line.production_line||row.production_line;
           const deps=departmentMaster.filter(d=>d.active!==false && d.lines.includes(wanted));
           if(deps.length===1){$('f-dept').value=deps[0].description;changeSelectedDepartment();$('f-production_line').value=wanted}
         };
         card.append(btn);
       }
       const link=document.createElement('button');link.type='button';link.textContent='Link existing Stock Out';
       link.onclick=()=>{link.hidden=true;selectPastIssue(card,row,line,index,item)};
       card.append(link);
       group.append(card);
     });
     list.append(group);
   }
   if(!requests.length)list.textContent='No purchase requests waiting for store issue.';
 }catch(e){if(version===queueVersion)list.textContent=e.message}
}
function selectPastIssue(card,row,line,index,item){
 const revision=crmRevision;
 const choices=db.tx.filter(t=>t.type==='out' && !t.prLine && !t.cancelledAt && t.affectsStock!==false &&
   t.item===line.item && t.qty>0 && t.person?.trim() &&
   (t.uom||item?.uom||'').toLowerCase()===line.uom.toLowerCase());
 const message=document.createElement('p');message.setAttribute('role','status');
 card.append(message);
 if(!choices.length){message.textContent='No matching unlinked Stock Out.';return}
 const select=document.createElement('select');
 select.setAttribute('aria-label','Select existing Stock Out');
 select.add(new Option('Select existing Stock Out',''));
 for(const t of choices){
   select.add(new Option([t.date,t.item,t.qty+' '+line.uom,t.person,t.applicant_name,t.production_line,t.id].filter(Boolean).join(' · '),t.id));
 }
 const save=document.createElement('button');save.type='button';save.textContent='Confirm link';save.disabled=true;
 select.onchange=()=>{save.disabled=!select.value};
 save.onclick=async()=>{
   if(crmBusy||!crmReady||!select.value)return;
   const issueId=select.value;
   crmBusy=true;save.disabled=true;select.disabled=true;
   try{
     const saved=await crmRequest('link-pr-issue',{method:'POST',body:JSON.stringify({revision,issueId,prLine:{id:row.id,index,revision:row.edit_revision}})});
     if(crmRevision===revision){
       for(const state of [db,crmConfirmed]){
         const tx=state?.tx.find(t=>t.id===issueId);if(tx)tx.prLine=saved.prLine;
       }
       crmRevision=saved.revision;
     }
     toast('Stock Out linked to purchase request.');await openStoreQueue();
   }catch(e){message.textContent=e.message}
   finally{crmBusy=false;save.disabled=false;select.disabled=false}
 };
 card.append(select,save);
}
function remainingPR(row,line,index){return Math.max(0,Number((Number(line.qty)-(row.store_issued?.[index]||0)).toFixed(8)))}
function prStage(row){
 if(row.store_stage==='purchaser' && row.lines?.some(line=>line.purchasedQty))return 'Partially purchased';
 return ({store:'Awaiting store issue',purchaser:'Sent to purchaser',purchased:'Purchased',fulfilled:'Fulfilled from Store'})[row.store_stage]||row.status;
}
let purchaseListVersion = 0;
let purchasePrintRows = new Map();
let selectedPurchases=new Set();
let purchaseSelectionOwner='';
function purchasedCell(row,index,required,bought){
  if(!required)return '<td>—</td>';
  const status=bought>=required?'Purchased':bought?'Partial':'Pending';
  const canBuy=bought<required && ['admin','purchaser'].includes(crmUser.role);
  return `<td><div class="pr-issue-summary">
    <strong dir="ltr">${esc(bought)} / ${esc(required)}</strong>
    <span class="pr-issue-badge" data-issue-status="${status}" data-term>${status}</span>
    ${canBuy?`<button type="button" data-buy-line="${index}" data-id="${esc(row.id)}">Mark purchased</button>`:''}
  </div></td>`;
}
function openPurchaseQuantity(row,index){
  const line=(row.lines||[row])[index];
  const required=remainingPR(row,line,index);
  const bought=line.purchasedQty||0;
  const dialog=document.createElement('dialog');
  const ar=document.documentElement.lang==='ar';
  const item=db.items.find(item=>item.id===line.item);
  dialog.innerHTML=`<form>
    <h2>PR-${esc(row.number)} · ${esc(line.item)}</h2>
    ${item?`<p data-item-description>${esc(item.name)}</p>`:''}
    <p>${ar?'تم الشراء':'Purchased'} · ${esc(bought)} / ${esc(required)} ${esc(line.uom)}</p>
    <label>${ar?'إجمالي الكمية المشتراة حتى الآن':'Total purchased so far'}
      <input name="total" type="number" step="any" min="${bought}" required autofocus>
    </label>
    <p role="alert"></p>
    <div class="actions"><button type="button">Cancel</button><button class="primary" type="submit">Save</button></div>
  </form>`;
  const form=dialog.querySelector('form');
  const save=form.querySelector('[type=submit]');
  form.querySelector('[type=button]').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  form.onsubmit=async event=>{
    event.preventDefault();
    if(save.disabled)return;
    const qty=form.elements.total.valueAsNumber;
    const message=form.querySelector('[role=alert]');
    if(qty<=bought){
      message.textContent=ar?'أدخل إجماليًا أكبر من السابق':'Enter a total higher than the previous quantity.';
      return;
    }
    save.disabled=true;
    try{
      const body={id:row.id,revision:row.edit_revision,action:'purchase-line',index,qty};
      await crmRequest('purchase-requests',{method:'PATCH',body:JSON.stringify(body)});
      dialog.close();
      await loadPurchases();
    }catch(error){
      message.textContent=error.message;
      save.disabled=false;
      if(error.status===409)await loadPurchases(true);
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}
function purchaseItemsTable(request,combined=false,register=false) {
  const requests=combined?request:[request];
  const split=!combined && request.store_stage && crmUser.role!=='purchaser';
  const progress=register && ['purchaser','purchased'].includes(request.store_stage);
  const showAvailable=register && crmUser.role==='admin';
  let serial=0;
  const rows=requests.flatMap(row=>(row.lines || [row]).map((line,index)=>{
    const master=db.items.find(item=>item.id===line.item);
    const code=master?.id || (/^R-SP2\S+$/i.test(line.item) ? line.item : '');
    const description=master?.name || (code ? '' : line.item);
    const issued=row.store_issued?.[index]||0;
    const remaining=remainingPR(row,line,index);
    const purchased=Math.max(line.purchasedQty||0,row.store_stage==='purchased'?remaining:0);
    const balance=progress?Math.max(0,Number((remaining-purchased).toFixed(8))):remaining;
    let issuedCell=esc(issued);
    if(split && register){
      const status=issued<=0?'Not issued':remaining>0?'Partially issued':'Issued';
      issuedCell=`<div class="pr-issue-summary"><strong>${esc(issued)}</strong><span class="pr-issue-badge" data-issue-status="${status}" data-term>${status}</span></div>`;
    }
    const requestCells=combined?`<td>PR-${esc(row.number)}</td><td>${esc(row.requester)}</td>`:'';
    return `<tr><td>${++serial}</td>${requestCells}<td>${esc(code || '—')}</td><td data-item-description>${esc(description || '—')}</td><td>${esc(line.qty)}</td>${showAvailable?`<td>${esc(master?.uom?.toLowerCase()===line.uom?.toLowerCase()?master?.qty??0:0)}</td>`:''}${split?`<td>${issuedCell}</td><td>${esc(balance)}</td>`:''}${progress?purchasedCell(row,index,remaining,purchased):''}<td data-term>${esc(line.uom)}</td><td data-term>${esc(line.production_line || row.production_line || '—')}</td></tr>`;
  }));
  const headers=['Sr.',...(combined?['Request number','Applicant']:[]),'Item code','Description',split?'Requested':'Quantity',...(showAvailable?['Available stock']:[]),...(split?['Issued by Store','Remaining']:[]),...(progress?['Purchased']:[]),'Unit','Production line'];
  return `<table class="purchase-items${combined?' combined-items':''}"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
function outstandingPurchase(row) {
  const lines=(row.lines || [row]).map((line,index)=>({...line,qty:remainingPR(row,line,index)})).filter(line=>line.qty>0);
  return {...row,store_stage:null,store_issued:[],lines};
}
function previewPurchaserSend(row) {
  const preview=outstandingPurchase(row);
  const ar=document.documentElement.lang==='ar';
  const dialog=document.createElement('dialog');
  dialog.className='movement';
  dialog.setAttribute('aria-labelledby','purchaser-preview-title');
  dialog.innerHTML=`<h2 id="purchaser-preview-title">${ar?'معاينة طلب الشراء':'Purchase request preview'} · PR-${esc(row.number)}</h2>
    <p><strong>${ar?'مقدم الطلب':'Applicant'}</strong> · ${esc(row.requester)}</p>
    ${row.reason?`<p><strong>${ar?'سبب الشراء':'Reason for purchase'}</strong> · ${esc(row.reason)}</p>`:''}
    ${preview.lines.length?`<p>${ar?'الأصناف والكميات التي ستُرسل إلى مسؤول المشتريات':'Items and quantities to send to the purchaser'}</p><div class="pr-register-items" style="overflow-x:auto">${purchaseItemsTable(preview)}</div>`:`<p>${ar?'تم صرف جميع الأصناف':'All items have been issued.'}</p>`}
    <div class="actions"><button type="button" data-cancel autofocus>${ar?'إلغاء':'Cancel'}</button>
    ${preview.lines.length?`<button type="button" class="primary" data-send>${ar?'تأكيد الإرسال':'Confirm send'}</button>`:''}</div>`;
  document.body.append(dialog);
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>{
      const confirmed=dialog.returnValue==='send';
      dialog.remove();
      resolve(confirmed);
    },{once:true});
    dialog.querySelector('[data-cancel]').onclick=()=>dialog.close('cancel');
    const send=dialog.querySelector('[data-send]');
    if(send)send.onclick=()=>dialog.close('send');
    dialog.showModal();
  });
}
function syncPurchaseSelection(){
  const list=$('purchase-list'), all=list.querySelector('[data-all-pr]');
  if(!all)return;
  all.checked=selectedPurchases.size===purchasePrintRows.size;
  all.indeterminate=selectedPurchases.size>0 && !all.checked;
  for(const button of list.querySelectorAll('[data-batch-pr]'))button.disabled=!selectedPurchases.size;
}
async function loadPurchases(quiet=false) {
  const version = ++purchaseListVersion;
  const list = $('purchase-list');
  if(!quiet) list.textContent = 'Loading requests…';
  try {
    const {requests} = await crmRequest('purchase-requests');
    if (version !== purchaseListVersion || page !== 'Purchase Requests') return;
    purchasePrintRows=new Map(requests.map(row=>[row.id,row]));
    const canReview = ['admin','manager'].includes(crmUser.role);
    if(purchaseSelectionOwner!==crmUser.id)selectedPurchases.clear();
    purchaseSelectionOwner=crmUser.id;
    for(const id of selectedPurchases)if(!purchasePrintRows.has(id))selectedPurchases.delete(id);
    const toolbar=requests.length?`<div class="pr-register-actions pr-selection"><label><input type="checkbox" data-all-pr> <span>Select all</span></label><button type="button" data-batch-pr="view">View selected</button><button type="button" data-batch-pr="print">Print selected</button></div>`:'';
    list.innerHTML = toolbar + (requests.map(row => `<article class="member pr-register-card">
      <h3><label class="pr-select"><input type="checkbox" data-select-pr="${esc(row.id)}" ${selectedPurchases.has(row.id)?'checked':''}> PR-${esc(row.number)}</label> <span class="pr-status${row.store_stage==='purchaser'?' pr-awaiting-purchase':''}">${esc(prStage(row))}</span></h3>
      ${row.production_line ? `<p>Production line: ${esc(row.production_line)}</p>` : ''}
      <div class="pr-register-items">${purchaseItemsTable(row,false,true)}</div>
      ${row.reason ? `<p><strong>Reason</strong> · ${esc(row.reason)}</p>` : ''}
      <small>Requested by ${esc(row.requester)} · ${esc(new Date(row.created_at).toLocaleDateString())}</small>
      ${row.reviewer ? `<small>Reviewed by ${esc(row.reviewer)} · ${esc(new Date(row.reviewed_at).toLocaleDateString())}</small>` : ''}
      <footer class="pr-register-actions">
        ${['purchaser','viewer'].includes(crmUser.role) ? `<button type="button" data-view-pr="${esc(row.id)}">View</button>` : ''}
        <button type="button" data-print-pr="${esc(row.id)}" aria-label="Print / Save PDF">Print<span> / Save PDF</span></button>
        ${((row.status==='Pending' && (canReview || (crmUser.role!=='viewer' && row.requester_id===crmUser.id))) || (row.status==='Approved' && crmUser.role==='admin')) ? `<button type="button" data-edit-pr="${esc(row.id)}">Edit</button>` : ''}
        ${crmUser.role==='admin' && !row.store_stage && ['Pending','Approved'].includes(row.status) ? `<button type="button" data-route-pr="store" data-id="${esc(row.id)}">Send to Store Keeper</button>` : ''}
        ${crmUser.role==='admin' && (row.store_stage==='store'||(!row.store_stage&&row.status==='Pending')) ? `<button type="button" data-route-pr="purchaser" data-id="${esc(row.id)}">Send to Purchaser</button>` : ''}
        ${crmUser.role==='admin' && row.store_stage==='purchaser' ? `<button type="button" data-complete-purchase="${esc(row.id)}">Mark all purchased</button>` : ''}
        ${canReview && row.status==='Pending' ? `<button type="button" data-id="${esc(row.id)}" data-decision="Approved" ${crmUser.role==='admin'?'hidden':''}>Approve</button><button type="button" data-id="${esc(row.id)}" data-decision="Rejected">Reject</button>` : ''}
        ${!row.store_issued?.some(Boolean) && (canReview || ((crmUser.role!=='viewer' && row.requester_id===crmUser.id) && row.status==='Pending')) ? `<button type="button" class="danger" data-delete-pr="${esc(row.id)}" aria-label="Delete request">Delete<span> request</span></button>` : ''}
      </footer>
    </article>`).join('') || '<p>No purchase requests yet.</p>');
    syncPurchaseSelection();
  } catch (error) { if(version===purchaseListVersion) list.textContent=error.message; }
}
async function addApplicantSelector(form,row){
  const label=document.createElement('label');
  label.id='pr-applicant-field';
  label.textContent='Applicant name';
  const select=document.createElement('select');
  select.name='requesterId';
  select.dataset.original=row?.requester_id || crmUser.id;
  select.add(new Option(row?.requester || crmUser.name,select.dataset.original));
  select.disabled=true;
  label.append(select);
  form.querySelector('h2').after(label);
  const admin=crmUser;
  try{
    const {members}=await crmRequest('members');
    if(!label.isConnected || crmUser!==admin)return;
    const applicants=members.filter(member=>member.active && member.role==='applicant');
    applicants.push(admin);
    applicants.sort((a,b)=>a.name.localeCompare(b.name));
    for(const member of applicants){
      const duplicate=applicants.some(other=>other.id!==member.id && other.name===member.name);
      const name=duplicate?member.name+' ('+member.email+')':member.name;
      if(member.id===select.dataset.original)select.options[0].text=name;
      else select.add(new Option(name,member.id));
    }
    select.disabled=false;
  }catch(error){
    if(label.isConnected)$('purchase-error').textContent=error.message;
  }
}
function newPurchase(row=null) {
  const form=$('purchase-form');
  form.querySelector('#pr-applicant-field')?.remove();
  form.reset();
  $('purchase-lines').replaceChildren();
  resetPurchaseDraft();
  form.dataset.id=row ? row.id : crypto.randomUUID();
  form.dataset.revision=row ? String(row.edit_revision ?? 0) : '';
  form.querySelector('h2').textContent=row ? 'Edit purchase request · PR-'+row.number : 'New purchase request';
  form.querySelector('[type=submit]').textContent=row ? 'Save changes' : 'Submit request';
  if(row) {
    form.elements.reason.value=row.reason;
    for(const line of row.lines || [row]) {
      const item=db.items.find(i=>i.id===line.item);
      $('purchase-lines').append(purchaseCard({code:item?.id,label:item?.name || line.item,
        qty:Number(line.qty),uom:line.uom,production_line:line.production_line || row.production_line || ''}));
    }
  }
  $('purchase-error').textContent='';
  $('purchase-items').innerHTML=db.items.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  if(crmUser.role==='admin')addApplicantSelector(form,row);
  $('purchase-dialog').showModal();
}
function showPurchaseDescription(field) {
  const item = db.items.find(entry => entry.id.toUpperCase() === field.value.trim().toUpperCase());
  if (!item) return;
  field.dataset.itemCode = item.id;
  field.value = item.name || item.id;
  field.closest('fieldset').querySelector('[name=uom]').value = item.uom;
}
function purchaseEditor(title, saved) {
  const editor=$('purchase-line-template').content.firstElementChild.cloneNode(true);
  const item=editor.querySelector('[name=item]');
  editor.querySelector('legend').textContent=title;
  const production=editor.querySelector('[name=production_line]');
  const results=editor.querySelector('[data-line-results]');
  const choices=(db.departments || departmentMaster).filter(group=>group.active!==false)
    .flatMap(group=>group.lines.map(line=>group.description+' — '+line));
  function showMatches() {
    const query=production.value.trim().toLowerCase();
    production.setCustomValidity('');
    results.replaceChildren();
    if(!query || choices.includes(production.value)) return;
    const matches=choices.filter(option=>option.toLowerCase().includes(query));
    if(!matches.length) results.textContent='No matching production line.';
    for(const option of matches) {
      const pick=document.createElement('button');
      pick.type='button';pick.textContent=option;
      pick.onclick=()=>{production.value=option;production.setCustomValidity('');results.replaceChildren();production.focus()};
      results.append(pick);
    }
  }
  production.oninput=showMatches;
  production.onkeydown=event=>{
    if(event.key==='ArrowDown' && results.firstElementChild){event.preventDefault();results.firstElementChild.focus()}
    if(event.key==='Escape' && results.childNodes.length){event.preventDefault();results.replaceChildren()}
  };
  production.onchange=()=>{
    const query=production.value.trim().toLowerCase();
    const exact=choices.find(option=>option.toLowerCase()===query);
    if(exact) production.value=exact;
    production.setCustomValidity(!query || exact ? '' : 'Select a matching production line.');
  };
  if (saved) {
    production.value=saved.production_line || '';
    item.value=saved.label;
    if(saved.code) item.dataset.itemCode=saved.code;
    editor.querySelector('[name=qty]').value=saved.qty;
    editor.querySelector('[name=uom]').value=saved.uom;
  }
  item.oninput=event=>{
    delete item.dataset.itemCode;
    if (!event.inputType || event.inputType==='insertReplacementText') showPurchaseDescription(item);
  };
  item.onchange=()=>{if(!item.dataset.itemCode) showPurchaseDescription(item)};
  return editor;
}
function readPurchaseEditor(editor) {
  editor.querySelector('[name=production_line]').onchange();
  for (const field of editor.querySelectorAll('input')) {
    if (field.type!=='number') field.value=field.value.trim();
    if (!field.reportValidity()) return null;
  }
  const item=editor.querySelector('[name=item]');
  return {label:item.value,code:item.dataset.itemCode,qty:Number(editor.querySelector('[name=qty]').value),uom:editor.querySelector('[name=uom]').value,production_line:editor.querySelector('[name=production_line]').value};
}
function resetPurchaseDraft() {
  const editor=purchaseEditor('Item details');
  $('purchase-draft').replaceChildren(editor);
  editor.querySelector('input').focus();
}
function purchaseCard(saved) {
  const card=document.createElement('div');
  card.className='pr-card';
  card.purchaseLine=saved;
  const summary=()=>{
    card.innerHTML=`<strong>${esc(saved.label)}</strong><span>${esc(saved.qty)} ${esc(saved.uom)}</span>${saved.production_line ? `<span>${esc(saved.production_line)}</span>` : ''}<button type="button" data-edit>Edit</button><button type="button" data-remove>Remove</button>`;
    card.querySelector('[data-remove]').onclick=()=>card.remove();
    card.querySelector('[data-edit]').onclick=()=>{
      const editor=purchaseEditor('Edit item',saved);
      card.replaceChildren(editor);
      const save=document.createElement('button'), cancel=document.createElement('button');
      save.type=cancel.type='button';
      save.textContent='Save changes';cancel.textContent='Cancel edit';
      save.onclick=()=>{
        const revised=readPurchaseEditor(editor);
        if(revised) card.replaceWith(purchaseCard(revised));
      };
      cancel.onclick=summary;
      card.append(save,cancel);
      editor.querySelector('input').focus();
    };
  };
  summary();
  return card;
}
$('purchase-add-line').onclick=()=>{
  const line=readPurchaseEditor($('purchase-draft').firstElementChild);
  if(!line) return;
  $('purchase-lines').append(purchaseCard(line));
  resetPurchaseDraft();
};
$('purchase-form').onsubmit=async event=>{
  event.preventDefault();
  const form=event.target, button=form.querySelector('[type=submit]');
  if(button.disabled) return;
  button.disabled=true;
  try {
    const entries=[];
    for(const card of $('purchase-lines').children) {
      const editor=card.querySelector('fieldset');
      const line=editor ? readPurchaseEditor(editor) : card.purchaseLine;
      if(!line) return;
      entries.push(line);
    }
    const draft=$('purchase-draft').firstElementChild;
    if (!entries.length || Array.from(draft.querySelectorAll('input')).some(field=>field.value || field.validity.badInput)) {
      const line=readPurchaseEditor(draft);
      if(!line) return;
      entries.push(line);
    }
    if(!form.elements.reason.reportValidity()) return;
    const lines=entries.map(line=>({item:line.code || line.label,qty:line.qty,uom:line.uom,production_line:line.production_line}));
    const body={id:form.dataset.id,reason:form.elements.reason.value,lines};
    const applicant=form.elements.requesterId;
    if(applicant && applicant.value!==applicant.dataset.original)body.requesterId=applicant.value;
    const editing=form.dataset.revision!=='';
    if(editing) body.revision=Number(form.dataset.revision);
    await crmRequest('purchase-requests',{method:editing?'PUT':'POST',body:JSON.stringify(body)});
    $('purchase-dialog').close();
    await loadPurchases();
  } catch(error){$('purchase-error').textContent=error.message}
  finally {button.disabled=false}
};
$('purchase-list').onchange=event=>{
  const input=event.target;
  if(input.matches('[data-all-pr]')){
    selectedPurchases=input.checked?new Set(purchasePrintRows.keys()):new Set();
    for(const box of $('purchase-list').querySelectorAll('[data-select-pr]'))box.checked=input.checked;
  }else if(input.matches('[data-select-pr]')){
    if(input.checked)selectedPurchases.add(input.dataset.selectPr);
    else selectedPurchases.delete(input.dataset.selectPr);
  }else return;
  syncPurchaseSelection();
};
$('purchase-list').onclick=async event=>{
  const batch=event.target.closest('[data-batch-pr]');
  if(batch){
    const rows=[...purchasePrintRows.values()].filter(row=>selectedPurchases.has(row.id));
    if(rows.length)printPurchase(rows,batch.dataset.batchPr==='view');
    return;
  }
  const edit=event.target.closest('button[data-edit-pr]');
  if(edit){
    const row=purchasePrintRows.get(edit.dataset.editPr);
    if(row) newPurchase(row);
    return;
  }
  const buy=event.target.closest('button[data-buy-line]');
  if(buy){
    const row=purchasePrintRows.get(buy.dataset.id);
    if(row)openPurchaseQuantity(row,Number(buy.dataset.buyLine));
    return;
  }
  const complete=event.target.closest('button[data-complete-purchase]');
  if(complete){
    const row=purchasePrintRows.get(complete.dataset.completePurchase);
    if(!row || !confirm(complete.textContent+' · PR-'+row.number+'?'))return;
    complete.disabled=true;
    try{await crmRequest('purchase-requests',{method:'PATCH',body:JSON.stringify({id:row.id,revision:row.edit_revision,action:'complete-purchase'})})}
    catch(e){toast(e.message)}
    await loadPurchases();return;
  }
  const route=event.target.closest('button[data-route-pr]');
  if(route){
    const row=purchasePrintRows.get(route.dataset.id);
    if(!row)return;
    const confirmed=route.dataset.routePr==='purchaser'
      ? await previewPurchaserSend(row)
      : confirm(route.textContent+' · PR-'+row.number+'?');
    if(!confirmed)return;
    route.disabled=true;
    try{await crmRequest('purchase-requests',{method:'PATCH',body:JSON.stringify({id:row.id,revision:row.edit_revision,route:route.dataset.routePr})})}
    catch(e){toast(e.message)}
    await loadPurchases();return;
  }
  const remove=event.target.closest('button[data-delete-pr]');
  if(remove){
    const row=purchasePrintRows.get(remove.dataset.deletePr);
    if(!row || !window.confirm(document.documentElement.lang==='ar'?'حذف طلب الشراء PR-'+row.number+' وجميع أصنافه من السجل؟':'Delete PR-'+row.number+' ('+row.status+') and all its items from the register?')) return;
    remove.disabled=true;
    try {
      await crmRequest('purchase-requests',{method:'DELETE',body:JSON.stringify({id:row.id})});
      toast('PR-'+row.number+' removed from the register.');
    } catch(error){toast(error.message)}
    await loadPurchases();
    return;
  }
  const view=event.target.closest('button[data-view-pr]');
  if(view){printPurchase(purchasePrintRows.get(view.dataset.viewPr),true);return}
  const print=event.target.closest('button[data-print-pr]');
  if(print){printPurchase(purchasePrintRows.get(print.dataset.printPr));return}
  const button=event.target.closest('button[data-decision]');
  if(!button || !window.confirm((document.documentElement.lang==='ar'?button.textContent+' طلب الشراء هذا؟':button.textContent+' this purchase request?'))) return;
  button.disabled=true;
  try {
    await crmRequest('purchase-requests',{method:'PATCH',body:JSON.stringify({id:button.dataset.id,status:button.dataset.decision,revision:purchasePrintRows.get(button.dataset.id)?.edit_revision ?? 0})});
  } catch(error){toast(error.message)}
  await loadPurchases();
};

function printPurchase(request, preview=false) {
  if (!request) return;
  const combined=Array.isArray(request);
  const forPrint=r=>{
    if(crmUser.role==='purchaser'||!['purchaser','purchased'].includes(r.store_stage))return r;
    return outstandingPurchase(r);
  };
  request=combined?request.map(forPrint):forPrint(request);
  const row=combined?request[0]:request;
  const title=combined?'Combined Purchase Requests':'Purchase Request';
  const filename=combined?'Purchase-requests':'PR-'+row.number;
  const sheet = window.open('', '_blank');
  if (!sheet) { toast('Allow pop-ups to print this request.'); return; }
  sheet.opener = null;

  const date = value => new Date(value).toLocaleDateString('en-GB', {timeZone:'Asia/Riyadh'});
  const fields = [
    ['Request number', 'PR-' + row.number], ['Request date', date(row.created_at)],
    ['Applicant', row.requester], ['Status', row.status],
    ...(row.production_line ? [['Production line', row.production_line]] : []),
    ['Reason for purchase', row.reason]
  ];
  if (row.reviewer) fields.push(['Reviewed by', row.reviewer], ['Review date', date(row.reviewed_at)]);
  sheet.document.open();
  sheet.document.write(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(combined?title:filename)}</title>
    <style>@page{size:A4;margin:18mm}body{max-width:760px;margin:30px auto;padding:0 16px;color:#192830;font:15px/1.6 Arial,sans-serif}h1{margin:4px 0 24px}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;border-bottom:1px solid #ccd3d6;padding:10px;overflow-wrap:anywhere}.request-summary th{width:35%}td{white-space:pre-wrap}footer{margin-top:48px}@media print{body{margin:0;padding:0}button{display:none}}</style>
    <link rel="stylesheet" href="${location.origin}/print-header.css"><body><div id="pr-document" dir="${document.documentElement.dir==='rtl'?'rtl':'ltr'}">${companyPrintHeader(title)}
    ${combined?'':`<table class="request-summary">${fields.map(([label,value])=>`<tr><th>${esc(label)}</th><td ${label==='Status' || label==='Production line'?'data-term':''}>${esc(value)}</td></tr>`).join('')}</table>`}
    ${purchaseItemsTable(request,combined)}
    <footer>Handed to purchaser ____________________ &nbsp; Date ______________</footer></div>
    <p><button disabled onclick="window.print()">Print / Save PDF</button></p></html>`);
  sheet.addEventListener('load', async () => {
    const doc=sheet.document;
    const button=doc.querySelector('button');
    try {
      if (!doc.querySelector('link[rel=stylesheet]').sheet) throw Error('Styles unavailable');
      await Promise.all(Array.from(doc.images, image=>image.decode()));
      await doc.fonts.ready;
    } catch {
      button.parentElement.textContent='Print layout could not load. Close this tab and select Print again.';
      return;
    }
    if (sheet.closed) return;
    button.disabled=false;
    sheet.focus();
    if(preview){
      try { await showPurchasePdf(sheet,filename); }
      catch { if(!sheet.closed)button.parentElement.prepend(doc.createTextNode(doc.documentElement.lang==='ar'?'تعذرت معاينة PDF. ':'PDF preview unavailable. ')); }
    }else sheet.print();
  }, {once:true});
  window.applyCrmLanguage?.(sheet.document);
  sheet.document.close();
}

async function showPurchasePdf(sheet,filename){
  const doc=sheet.document;
  await new Promise((resolve,reject)=>{
    const script=doc.createElement('script');
    script.onload=resolve;
    script.onerror=reject;
    script.src=location.origin+'/html2pdf.bundle.min.js';
    doc.head.append(script);
  });
  const source=doc.getElementById('pr-document');

  const worker=sheet.html2pdf().set({
    margin:18, jsPDF:{unit:'mm',format:'a4'}, html2canvas:{scale:1.6,backgroundColor:'#ffffff'},
    pagebreak:{avoid:['tr','.company-print-header']}
  }).from(source).toPdf();
  const blob=await worker.outputPdf('blob');
  if(sheet.closed)return;
  const url=sheet.URL.createObjectURL(blob);
  const download=doc.createElement('a');
  download.href=url;
  download.download=filename+'.pdf';
  download.textContent=doc.documentElement.lang==='ar'?'تنزيل PDF':'Download PDF';
  const canvas=await worker.get('canvas');
  const pageSize=await worker.get('pageSize');
  const pageHeight=Math.floor(canvas.width*pageSize.inner.ratio);
  const pages=doc.createDocumentFragment();
  for(let top=0;top<canvas.height;top+=pageHeight){
    const page=doc.createElement('canvas');
    page.width=canvas.width;
    page.height=pageHeight;
    const context=page.getContext('2d');
    context.fillStyle='#fff';
    context.fillRect(0,0,page.width,page.height);
    const height=Math.min(pageHeight,canvas.height-top);
    context.drawImage(canvas,0,top,page.width,height,0,0,page.width,height);
    page.setAttribute('role','img');
    page.setAttribute('aria-label',filename+' · '+(1+top/pageHeight));
    page.style.cssText='display:block;width:100%;height:auto;background:white;box-sizing:border-box;padding:8.57%;margin:8px 0';
    pages.append(page);
  }
  doc.body.style.cssText='box-sizing:border-box;max-width:860px;margin:0 auto;padding:8px;background:#eee';
  doc.body.replaceChildren(download,pages);
}
