let nextLabelPrintOrder=0;

function openLabelSheet(code) {
  const options=$('labels-options');
  options.innerHTML=db.items.map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  const resume=$('labels-resume');
  if(resume.hidden){
    $('labels-lines').replaceChildren();
    nextLabelPrintOrder=0;
    $('labels-error').textContent='';
    $('labels-item').value='';
  }
  resume.hidden=true;
  if(code) addLabelItem(code);
  $('labels-dialog').showModal();
}

$('labels-minimize').onclick=()=>{
  $('labels-dialog').close();
  const resume=$('labels-resume');
  resume.hidden=false;
  resume.focus();
};
$('labels-resume').onclick=()=>openLabelSheet();

function addLabelItem(input) {
  const query=input.trim().toLowerCase();
  const item=db.items.find(i=>i.id.toLowerCase()===query) ||
    db.items.find(i=>i.name.toLowerCase()===query);
  if(!item){$('labels-error').textContent='Choose an inventory item from the suggestions.';return;}
  const lines=$('labels-lines');
  const existing=Array.from(lines.children).find(row=>row.dataset.code===item.id);
  if(existing){
    existing.querySelector('input').stepUp();
    lines.prepend(existing);
  }
  else {
    const row=document.createElement('div');
    row.className='label-selection';
    row.dataset.code=item.id;
    row.dataset.printOrder=nextLabelPrintOrder++;
    row.innerHTML=`<div><strong>${esc(item.id)}</strong><small>${esc(item.name)}</small></div><label>Copies<input type="number" min="1" max="999" step="1" required value="1"></label><button type="button">Remove</button>`;
    row.querySelector('button').onclick=()=>row.remove();
    lines.prepend(row);
  }
  $('labels-item').value='';
  $('labels-error').textContent='';
}

$('labels-add').onsubmit=event=>{event.preventDefault();addLabelItem($('labels-item').value);};

function printLabelSheet() {
  const labels=[];
  const rows=Array.from($('labels-lines').children);
  rows.sort((a,b)=>Number(a.dataset.printOrder)-Number(b.dataset.printOrder));
  for(const row of rows){
    const count=row.querySelector('input');
    if(!count.reportValidity())return;
    const item=db.items.find(i=>i.id===row.dataset.code);
    if(!item){$('labels-error').textContent='Item unavailable. Reopen the label sheet.';return;}
    qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
    const qr=qrcode(0,'M');
    qr.addData(item.id,'Byte');qr.make();
    const label=`<article translate="no">${qr.createSvgTag(2,8)}<strong>${esc(item.id)}</strong><span>${esc(item.name)}</span></article>`;
    for(let n=0;n<count.valueAsNumber;n++)labels.push(label);
  }
  if(!labels.length){$('labels-error').textContent='Add an item to print.';return;}
  const win=window.open('','_blank');
  if(!win){$('labels-error').textContent='Allow pop-ups to print the label sheet.';return;}
  win.opener=null;
  const pages=[];
  for(let pos=0;pos<labels.length;pos+=40)pages.push('<section>'+labels.slice(pos,pos+40).join('')+'</section>');
  const doc=win.document;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Inventory QR labels</title><style>
    @page{size:A4 portrait;margin:6mm}*{box-sizing:border-box}
    body{margin:0;color:#000;background:#fff;font-family:Arial,sans-serif}
    section{width:197.5mm;display:grid;grid-template-columns:repeat(5,39.5mm);grid-auto-rows:35mm;align-content:start;break-after:page}
    section:last-child{break-after:auto}
    article{outline:.18mm solid #777;outline-offset:-.1mm;display:flex;align-items:center;flex-direction:column;justify-content:center;padding:.8mm 1mm;text-align:center;break-inside:avoid}
    svg{display:block;width:21mm;height:21mm;flex:none;shape-rendering:crispEdges}
    strong,span{display:block;width:100%;overflow-wrap:anywhere;line-height:1.1}
    strong{font-size:9pt}span{font-size:8pt;margin-top:.5mm}
    @media screen{body{padding:6mm}section{margin-bottom:5mm}}
    @media print{button{display:none}}
    </style></head><body><button onclick="window.print()">Print / Save PDF</button>${pages.join('')}</body></html>`);
  // Fit long codes and descriptions within the physical label before the first print.
  for(const label of doc.querySelectorAll('article')){
    const text=label.querySelector('span'),code=label.querySelector('strong');
    for(let size=8;size>=4 && label.scrollHeight>label.clientHeight;size-=0.5){
      text.style.fontSize=size+'pt';code.style.fontSize=(size+1)+'pt';
    }
  }
  if(document.documentElement.lang==='ar'){doc.documentElement.lang='ar';doc.querySelector('button').textContent='طباعة / حفظ PDF'}
  doc.close();win.focus();win.print();
}
