function itemPhotoUrl(item, small=false) {
  return '/api/crm?action=item-photo&item='+encodeURIComponent(item.id)+'&version='+encodeURIComponent(item.photoVersion)+(small?'&size=thumb':'');
}

async function prepareItemPhoto(file, item) {
  if (file.size > 20*1024*1024) throw Error('Choose a photo under 20 MB.');
  const url=URL.createObjectURL(file), image=new Image();
  try {
    image.src=url;
    try { await image.decode(); } catch { throw Error('This photo could not be opened. Choose a JPG, PNG or WebP image.'); }
    function resize(side, limit) {
      const canvas=document.createElement('canvas');
      while (side >= 64) {
        const scale=Math.min(1,side/Math.max(image.width,image.height));
        canvas.width=Math.max(1,Math.round(image.width*scale));
        canvas.height=Math.max(1,Math.round(image.height*scale));
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const encoded=canvas.toDataURL('image/jpeg',0.82).split(',')[1];
        if (encoded && encoded.length*0.75<=limit) return encoded;
        side=Math.floor(side*0.75);
      }
      throw Error('Choose a smaller photo.');
    }
    return {item,version:crypto.randomUUID(),image:resize(1280,256000),thumbnail:resize(120,16000)};
  } finally { URL.revokeObjectURL(url); }
}

function openItemPhotoViewer(trigger) {
  if (document.getElementById('item-photo-viewer')) return;
  const viewer=document.createElement('dialog');
  viewer.id='item-photo-viewer';
  viewer.setAttribute('aria-label',trigger.getAttribute('aria-label'));
  viewer.innerHTML='<button type="button" autofocus>Close</button><img alt="">';
  const image=viewer.querySelector('img'), preview=trigger.querySelector('img');
  image.src=preview.currentSrc || preview.src;
  image.alt=preview.alt;
  viewer.querySelector('button').onclick=()=>viewer.close();
  viewer.addEventListener('close',()=>{
    viewer.remove();
    if (trigger.isConnected) trigger.focus({preventScroll:true});
  },{once:true});
  document.body.append(viewer);
  viewer.showModal();
}

function itemPhotoControls(item) {
  const canEdit=['admin','manager'].includes(document.body.dataset.role);
  if (!canEdit && !item.photoVersion) return '';
  return `<section aria-label="Item photo">${item.photoVersion ? `<button type="button" class="item-photo-preview" aria-label="Enlarge photo of ${esc(item.name)}" title="Double-click to enlarge" ondblclick="openItemPhotoViewer(this)" onclick="if(event.detail===0 || event.pointerType==='touch')openItemPhotoViewer(this)"><img src="${esc(itemPhotoUrl(item))}" alt="Photo of ${esc(item.name)}" style="display:block;max-width:100%;max-height:55vh;object-fit:contain;border-radius:8px"></button>` : ''}
    ${canEdit ? `<label>${item.photoVersion?'Replace photo':'Add photo'}<input type="file" accept="image/*" onchange="updateItemPhoto(this)"></label>` : ''}</section>`;
}

async function updateItemPhoto(input) {
  const file=input.files[0], item=db.items.find(i=>i.id===currentItemRecord);
  if (!file || !item) return;
  input.disabled=true;
  try {
    const photo=await prepareItemPhoto(file,item.id);
    const next=structuredClone(db), target=next.items.find(i=>i.id===item.id);
    if (!target || target.photoVersion!==item.photoVersion) throw Error('Item changed. Reopen its record and retry.');
    target.photoVersion=photo.version;
    await cloudSave(next,'save',photo);
    render();
    if ($('itemrecorddialog').open && currentItemRecord===item.id) openItemRecord(item.id);
    toast('Item photo saved.');
  } catch (error) { toast(error.message); }
  finally { input.disabled=false; input.value=''; }
}
