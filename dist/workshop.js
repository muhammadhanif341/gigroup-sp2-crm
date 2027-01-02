window.workshopUI=(()=>{
  const root=$('workshop'),dialog=$('workshop-dialog');
  const t=(en,ar)=>document.documentElement.lang==='ar'?ar:en;
  // Suggestions are display-only. Preserve the entered spelling and any explicit correction.
  const arabicName=s=>/\p{Script=Arabic}/u.test(s);
  const arNames=new Map(),enNames=new Map();
  const normalizeName=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'');
  for(const entry of [
    'محمد Muhammad Mohammed Mohammad Mohamed Muhammed','أحمد Ahmed Ahmad','محمود Mahmoud Mahmud','إبراهيم Ibrahim Ebrahim',
    'موسى Musa Moussa Moosa','علي Ali','حسن Hassan Hasan','حسين Hussein Hussain','عبدالله Abdullah Abdallah',
    'عبد Abdul Abd','الرحمن Rahman Rehman','عبدالرحمن Abdulrahman Abdulrehman','عبيد Obaid','الله Allah',
    'خالد Khalid Khaled','سعيد Saeed Said','سعد Saad','عمر Omar Umar','عثمان Osman Usman','بلال Bilal',
    'يوسف Yusuf Yousuf Youssef','ياسر Yasser Yasir','خليل Khalil','سالم Salem Salim','سليم Saleem',
    'صالح Saleh Salih','ماجد Majid Majed','فيصل Faisal','فهد Fahad Fahd','عادل Adel Adil','سامي Sami','بدر Badr',
    'ناصر Nasser Nasir','وليد Waleed Walid','طارق Tariq Tarek','زياد Ziad','زيد Zaid','حمزة Hamza','أمين Amin',
    'عمران Imran','خان Khan','حنيف Hanif Haneef','أمير Amir Ameer','عامر Aamir Amer','عاصم Asim','سلمان Salman',
    'أسلم Aslam','أنور Anwar','شاهد Shahid','عابد Abid','رضا Raza Reda','عرفان Irfan','رياض Riyadh Riaz',
    'رشيد Rashid','فاروق Farooq Farouk','جميل Jameel Jamil','كريم Karim Kareem','نور Noor Nur','سيف Saif',
    'مصطفى Mustafa Mostafa','جمال Jamal','سمير Samir Sameer','عماد Emad Imad',
    'المهندس Engineer','مهندس Eng','ال Al'
  ]){
    const [ar,...variants]=entry.split(' ');
    enNames.set(normalizeName(ar),variants[0]);
    for(const name of variants)if(!arNames.has(name.toLowerCase()))arNames.set(name.toLowerCase(),ar);
  }
  const latin={ا:'a',ب:'b',ت:'t',ث:'th',ج:'j',ح:'h',خ:'kh',د:'d',ذ:'dh',ر:'r',ز:'z',س:'s',ش:'sh',ص:'s',ض:'d',ط:'t',ظ:'z',ع:'a',غ:'gh',ف:'f',ق:'q',ك:'k',ل:'l',م:'m',ن:'n',ه:'h',و:'w',ي:'y',ى:'a',ة:'a',ؤ:'u',ئ:'i',ء:"'",پ:'p',چ:'ch',ک:'k',گ:'g',ی:'y'};
  const arabic={sh:'ش',kh:'خ',gh:'غ',th:'ث',dh:'ذ',ch:'تش',ph:'ف',ee:'ي',oo:'و',aa:'ا',ou:'و',a:'ا',b:'ب',c:'ك',d:'د',e:'ي',f:'ف',g:'ج',h:'ه',i:'ي',j:'ج',k:'ك',l:'ل',m:'م',n:'ن',o:'و',p:'ب',q:'ق',r:'ر',s:'س',t:'ت',u:'و',v:'ف',w:'و',x:'كس',y:'ي',z:'ز'};
  function spellName(source,ar){
    return source.replace(ar?/[A-Za-z]+/g:/[\p{Script=Arabic}\u064b-\u065f]+/gu,word=>{
      const key=normalizeName(word);
      if(ar)return arNames.get(key)||key.replace(/sh|kh|gh|th|dh|ch|ph|ee|oo|aa|ou|[a-z]/g,k=>arabic[k]);
      return enNames.get(key)||Array.from(key,k=>latin[k]??k).join('').replace(/^./,c=>c.toUpperCase());
    });
  }
  function person(row,key,ar=document.documentElement.lang==='ar'){
    const source=row?.[key]||'';
    if(!source||ar===arabicName(source))return source;
    return row[key+'Alt']||spellName(source,ar);
  }
  function nameFields(key,label,row){
    const source=row[key]||'',alt=row[key+'Alt']||'';
    return `<label>${label}<input name="${key}" maxlength="150" dir="auto" value="${esc(source)}"></label>
      <label><span id="ws-${key}-label"></span><input name="${key}Alt" maxlength="150" dir="auto" value="${esc(alt)}"></label>`;
  }
  function bindName(el,key){
    const source=el(key),alt=el(key+'Alt');
    if(!source)return;
    function update(){
      const name=source.value.trim();
      const toArabic=name?!arabicName(name):document.documentElement.lang!=='ar';
      $('ws-'+key+'-label').textContent=toArabic?t('Arabic spelling (optional)','الاسم بالعربية (اختياري)'):t('English spelling (optional)','الاسم بالإنجليزية (اختياري)');
      alt.placeholder=spellName(name,toArabic);
      alt.disabled=!name;
    }
    let original=source.value,correction=alt.value;
    source.oninput=()=>{alt.value=source.value===original?correction:'';update()};
    update();
    return row=>{source.value=original=row?.[key]||'';alt.value=correction=row?.[key+'Alt']||'';update()};
  }
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Riyadh'}).format(new Date());
  const money=n=>'SAR '+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const labels=()=>({vehicle:t('Vehicles','المركبات'),queue:t('Vehicle Waiting List','قائمة انتظار الصيانة'),history:t('History','السجل'),due:t('Due & overdue','التنبيهات'),inspection:t('Inspections','الفحوصات'),document:t('Documents','الوثائق'),service:t('Work orders','أوامر الصيانة'),invoice:t('Invoices','الفواتير')});
  const statusText=s=>t(s,({Waiting:'بانتظار الصيانة','Waiting for parts':'بانتظار القطع',Delivered:'تم التسليم',Normal:'عادية',High:'عالية',Urgent:'عاجلة','Non-urgent':'غير عاجلة','Periodic maintenance':'صيانة دورية',Active:'نشطة','In workshop':'بالورشة',Retired:'خارج الخدمة',Scheduled:'مجدول',Passed:'ناجح',Failed:'راسب',Cancelled:'ملغى',Valid:'ساري',Replaced:'مستبدل','In progress':'قيد التنفيذ',Completed:'مكتمل',Paid:'مدفوع',Unpaid:'غير مدفوع'})[s]||s);
  const states={queue:['Waiting','In progress','Waiting for parts','Completed','Delivered','Cancelled'],vehicle:['Active','In workshop','Retired'],inspection:['Scheduled','Passed','Failed','Cancelled'],document:['Valid','Replaced','Cancelled'],service:['Scheduled','In progress','Completed','Cancelled'],invoice:['Unpaid','Paid','Cancelled']};
  let stateFilter='',records=[],vehicles=[],byId=new Map(),tab='vehicle',vehicle='',month='',search='',generation=0;
  const canWrite=()=>['admin','workshop_engineer'].includes(document.body?.dataset?.role);
  const allowed=()=>page==='Workshop CMMS'&&(canWrite()||document.body.dataset.role==='viewer');
  function clear(){
    entered=false;generation++;records=[];vehicles=[];byId.clear();vehicle=month=search=stateFilter='';tab='vehicle';
    root.innerHTML='';if(dialog.open)dialog.close();dialog.innerHTML='';
  }
  async function load(){
    if(!allowed())return;
    const id=++generation;
    if(!records.length)root.textContent=t('Loading workshop…','تحميل الورشة…');
    try{
      const result=await crmRequest('workshop');
      if(id!==generation||!allowed())return;
      records=result.rows.map(r=>({...r.data,id:r.id,kind:r.kind,version:r.version,ext:r.ext}));
      vehicles=records.filter(r=>r.kind==='vehicle').sort((a,b)=>a.plate.localeCompare(b.plate));
      byId=new Map(records.map(r=>[r.id,r]));
      if(!byId.has(vehicle))vehicle='';
      draw();
    }catch(e){if(id===generation&&allowed())root.innerHTML='<p>'+esc(e.message)+'</p>'+button('load',t('Retry','إعادة المحاولة'))}
  }
  const button=(act,text,arg='',cls='')=>{
    if(!canWrite()){
      if(act==='add')return '';
      if(act==='edit'){act='view';text=t('View','عرض')}
    }
    return `<button type="button" data-act="${act}" data-id="${esc(arg)}" class="${cls}">${esc(text)}</button>`;
  };
  const options=(arr,value)=>arr.map(([key,label])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`).join('');
  const vehicleDetails=v=>[[v.make,v.model,v.year].filter(Boolean).join(' '),v.color].filter(Boolean).join(' · ');
  const fleet=()=>vehicles.map(v=>[v.id,[v.plate,vehicleDetails(v)].filter(Boolean).join(' · ')]);
  const selected=r=>!vehicle||(r.kind==='vehicle'?r.id:r.vehicle)===vehicle;
  const inMonth=r=>!month||r.date?.startsWith(month);
  const odometer=km=>Number.isFinite(km)?km+' km':'—';
  const sum=rows=>money(rows.reduce((n,r)=>n+Math.round(r.total*100),0)/100);
  function alerts(rows,day){
    const result=[],latest=new Map();
    function add(r,d,km=false){
      const days=d?Math.round((Date.parse(d)-Date.parse(day))/86400000):Infinity;
      if(days<=30||km)result.push({...r,due:d,days,kmDue:km});
    }
    for(const r of rows){
      if(!selected(r)||byId.get(r.vehicle)?.status==='Retired'||['Cancelled','Replaced'].includes(r.status))continue;
      if(r.kind==='document'||['Scheduled','In progress'].includes(r.status)){add(r,r.date);continue}
      if(!['service','inspection'].includes(r.kind))continue;
      const key=JSON.stringify([r.vehicle,r.kind,r.title.trim().toLowerCase()]);
      const prev=latest.get(key);
      if(!prev||r.date+(r.time||'')>prev.date+(prev.time||''))latest.set(key,r);
    }
    for(const r of latest.values()){
      const reading=byId.get(r.vehicle)?.km;
      const km=!!r.nextKm&&Number.isFinite(reading)&&reading>=r.nextKm;
      add(r,r.status==='Failed'?r.date:r.next,km);
    }
    return result.sort((a,b)=>a.days-b.days);
  }
  const namesOfViews=()=>({dashboard:t('Workshop Dashboard','لوحة الورشة'),...labels(),reports:t('Workshop Reports','تقارير الورشة')});
  let entered=false;
  function navigate(){
    if(!allowed())return;
    if(!entered){entered=true;tab='dashboard'}
    const names=namesOfViews(),nav=$('nav');
    const icons={queue:'clock',dashboard:'dashboard',vehicle:'inventory',history:'clock',due:'low',inspection:'reports',document:'reports',service:'out',invoice:'in',reports:'reports'};
    nav.innerHTML=Object.entries(names).map(([id,name])=>
      `<button type="button" data-view="${id}" class="${id===tab?'active':''}" ${id===tab?'aria-current="page"':''}><i>${uiIcons[icons[id]]}</i>${name}</button>`).join('')+
      (['admin','viewer'].includes(document.body.dataset.role)?`<button class="workspace-switch" type="button" data-view="crm"><i>⇄</i>${t('Switch to CRM','الانتقال إلى المستودع')}</button>`:'');
    nav.onclick=e=>{
      const view=e.target.closest('[data-view]')?.dataset.view;
      if(!view||!allowed())return;
      closeMobileNavigation();
      if(view==='crm'){window.selectWorkspace('CRM');return}
      if(!Object.hasOwn(names,view))return;
      if(tab!==view)window.mobileBack?.remember();
      if(view==='vehicle')vehicle='';
      tab=view;month=stateFilter=search='';draw();
    };
    const title=tab==='dashboard'&&vehicle?t('Vehicle dashboard','لوحة المركبة'):names[tab];
    $('headerpage').textContent='CMMS · '+title;
    $('title').textContent=title;
  }
  const priorities=['Urgent','Non-urgent','Periodic maintenance'];
  const priorityRank=['Urgent','High','Normal','Non-urgent','Periodic maintenance'];
  function priorityField(value='Non-urgent'){
    const legacy=priorities.includes(value)?'':`<option hidden selected value="${esc(value)}">${esc(statusText(value))}</option>`;
    return `<label>${t('Priority','الأولوية')}<select name="priority">${legacy}${options(priorities.map(k=>[k,statusText(k)]),value)}</select></label>`;
  }
  const inQueue=r=>r.kind==='queue'&&!['Delivered','Cancelled'].includes(r.status);
  function elapsed(r,now=Date.now()){
    const running=['Waiting','Waiting for parts'].includes(r.status);
    const mins=Math.floor((r.waitMs+(running?Math.max(0,now-r.changed):0))/60000);
    if(mins<1440)return Math.floor(mins/60)+t('h ',' س ')+(mins%60)+t('m',' د');
    // Wait can span several separate intervals. Use a consistent 30-day month.
    const days=Math.floor(mins/1440),months=Math.floor(days/30);
    const unit=(n,key)=>new Intl.NumberFormat(t('en','ar-SA-u-nu-latn'),{style:'unit',unit:key,unitDisplay:'long'}).format(n);
    return [months&&unit(months,'month'),days%30&&unit(days%30,'day')].filter(Boolean).join(t(' ',' و'));

  }
  window.setInterval?.(()=>{
    if(!allowed()||document.hidden||tab!=='queue')return;
    for(const node of root.querySelectorAll('[data-wait]')){
      const r=byId.get(node.dataset.wait);
      if(r)node.textContent=elapsed(r);
    }
  },15000);
  function queueList(rows){
    rows.sort((a,b)=>Number(inQueue(b))-Number(inQueue(a))||
      priorityRank.indexOf(a.priority)-priorityRank.indexOf(b.priority)||a.arrived-b.arrived);
    const details=(label,value)=>`<div><small>${label}</small><b>${value}</b></div>`;
    const cards=rows.map((r,i)=>{
      const car=byId.get(r.vehicle);
      return `<article class="ws-ticket" data-stage="${states.queue.indexOf(r.status)}">
        <div class="ws-ticket-head"><span>#${i+1}</span>${plateButton(car)}<strong>${esc(vehicleDetails(car))}</strong>
        <span class="ws-tag ${r.priority==='Urgent'?'late':r.priority==='High'?'soon':''}">${statusText(r.priority)}</span>
        <span class="ws-tag ws-stage">${statusText(r.status)}</span></div>
        <p>${esc(r.title)}</p>
        <div class="ws-ticket-info">
          ${details(t('Arrival · Riyadh','الوصول · الرياض'),'<bdi dir="ltr">'+esc(r.date+' '+r.time)+'</bdi>')}
          ${details(t('Driver','السائق'),esc(person(r,'driver')||'—'))}
          ${details(t('Engineer / mechanic','المهندس / الميكانيكي'),esc(person(r,'technician')||t('Unassigned','غير معين')))}
          ${details(t('Total wait','إجمالي الانتظار'),'<span data-wait="'+r.id+'">'+elapsed(r)+'</span>')}
          ${button('edit',t('Edit / Update status','تعديل / تحديث الحالة'),r.id)}
        </div>
        ${r.notes?'<p>'+esc(r.notes)+'</p>':''}
        ${r.ext?`<a href="/api/crm?action=workshop&amp;file=${r.id}" download>${t('File','ملف')} ↓</a>`:''}
      </article>`;
    });
    return `<p>${rows.length} · ${t('Urgent first, then earliest arrival within each priority. Wait includes parts delays.','العاجل أولاً ثم الأسبق وصولاً ضمن كل أولوية. يشمل الانتظار تأخير القطع.')}</p>`+
      (cards.join('')||`<p>${vehicles.length?t('No matching vehicles.','لا توجد مركبات مطابقة.'):t('Add a vehicle first.','أضف مركبة أولاً.')}</p>`);
  }
  function vehicleOverview(car){
    const photo=['jpg','png'].includes(car.ext);
    const file='/api/crm?action=workshop&amp;file='+encodeURIComponent(car.id);
    const info=(label,value)=>`<div><dt>${label}</dt><dd dir="auto">${esc(value||'—')}</dd></div>`;
    const recent=records.filter(r=>r.vehicle===car.id&&r.status!=='Cancelled').sort((a,b)=>(b.date+(b.time||'')).localeCompare(a.date+(a.time||'')));
    const last=recent.find(r=>r.kind==='service'&&r.status==='Completed');
    const inspection=recent.find(r=>r.kind==='inspection'&&['Passed','Failed'].includes(r.status));
    const waiting=recent.find(inQueue);
    return `<section class="panel ws-vehicle-overview">
      ${photo?`<a class="ws-car-photo" href="${file}&amp;preview=1" target="_blank" rel="noopener"><img alt="${esc(car.plate)}" src="${file}&amp;preview=1"></a>`:''}
      <div class="ws-car-body">
        <div class="ws-car-heading">${plateButton(car,'history')}<div><h3>${esc(vehicleDetails(car)||t('Vehicle dashboard','لوحة المركبة'))}</h3>
          <span>${esc([statusText(car.status),categories()[car.plateCategory]].filter(Boolean).join(' · '))}</span></div></div>
        <dl>
          ${info(t('Driver','السائق'),person(car,'driver'))}
          ${info(t('Odometer','العداد'),odometer(car.km))}
          ${info(t('VIN / chassis','رقم الهيكل'),car.vin)}
          ${info(t('Last service','آخر صيانة'),last&&last.date+' · '+last.title)}
          ${info(t('Last inspection','آخر فحص'),inspection&&inspection.date+' · '+statusText(inspection.status))}
          ${info(t('Maintenance queue','قائمة انتظار الصيانة'),waiting&&statusText(waiting.status)+' · '+waiting.title)}
        </dl>
        ${car.notes?'<p>'+esc(car.notes)+'</p>':''}
        <div class="ws-car-actions">
          ${button('tab',t('View history','عرض السجل'),'history','primary')}
          ${button('edit',t('Edit vehicle','تعديل المركبة'),car.id)}
          ${button('tab',t('All vehicles','كل المركبات'),'vehicle')}
          ${car.ext?`<a href="${file}" download>${t('Download','تنزيل')} ${car.ext.toUpperCase()} ↓</a>`:''}
        </div>
      </div></section>`;
  }
  function showCar(id){
    if(byId.get(id)?.kind!=='vehicle')return;
    window.mobileBack?.remember();
    vehicle=id;tab='dashboard';month=stateFilter=search='';
    draw();
  }
  function dashboard(due,open){
    const list=(title,rows,view)=>`<section class="panel"><div class="ws-top"><h3>${title}</h3>${button('tab',t('View all','عرض الكل'),view)}</div>
      ${rows.slice(0,6).map(r=>`<button class="ws-job" data-act="${canWrite()?'edit':'view'}" data-id="${r.id}"><span><b>${esc(byId.get(r.vehicle)?.plate)}</b> · ${esc(r.title)}</span><small>${esc(r.kmDue?r.nextKm+' km':r.due||r.date)} ${r.time&&(!r.due||r.due===r.date)?esc(r.time):''}</small></button>`).join('')||`<p>${t('No pending records','لا توجد سجلات معلقة')}</p>`}</section>`;
    return `<div class="ws-top"><b>${vehicle?(canWrite()?t('Quick actions','إجراءات سريعة'):''):vehicles.length+' · '+labels().vehicle}</b>
      ${vehicles.length&&canWrite()?button('add',t('+ Inspection','+ فحص'),'inspection')+button('add',t('+ Work order','+ أمر صيانة'),'service')+button('add',t('+ Invoice','+ فاتورة'),'invoice'):''}</div>
      <button class="ws-queue-link" data-act="tab" data-id="queue"><strong>${labels().queue}</strong><span>${records.filter(r=>inQueue(r)&&selected(r)).length} · ${t('Active','نشطة')} ›</span></button>
      <div class="ws-duo">${list(labels().due,due,'due')}${list(t('Open work orders','أوامر الصيانة المفتوحة'),open.sort((a,b)=>a.date.localeCompare(b.date)),'open')}</div>`;
  }
  function reports(invoices){
    const groups=new Map();
    for(const r of invoices){
      if(!groups.has(r.vehicle))groups.set(r.vehicle,{count:0,parts:0,labor:0,other:0,tax:0,total:0,unpaid:0});
      const g=groups.get(r.vehicle);
      g.count++;
      for(const k of ['parts','labor','other','tax','total'])g[k]+=Math.round((r[k]||0)*100);
      if(r.status==='Unpaid')g.unpaid+=Math.round(r.total*100);
    }
    const columns=[t('Vehicle','المركبة'),labels().invoice,t('Parts','القطع'),t('Labour','العمالة'),t('Other','أخرى'),t('Tax','الضريبة'),t('Total','الإجمالي'),t('Unpaid','غير مدفوع')];
    return `<section class="panel"><div class="ws-top"><label>${t('Invoice month','شهر الفاتورة')} <input type="month" id="ws-period" value="${month}"></label>
      ${button('reset',t('Reset filters','مسح الفلاتر'))}</div>
      <div class="ws-scroll"><table><thead><tr>${columns.map(n=>'<th>'+n+'</th>').join('')}</tr></thead><tbody>
        ${[...groups].sort((a,b)=>b[1].total-a[1].total).map(([id,g])=>`<tr><td>${plateButton(byId.get(id),'cost')}</td><td>${g.count}</td>${['parts','labor','other','tax','total','unpaid'].map(k=>'<td>'+money(g[k]/100)+'</td>').join('')}</tr>`).join('')}
      </tbody></table></div>${groups.size?'':t('No matching invoices.','لا توجد فواتير مطابقة.')}</section>`;
  }
  function draw(){
    if(entered)navigate();
    if(allowed()&&document.body.dataset.role==='workshop_engineer'&&typeof crmUser!=='undefined'&&crmUser){
      $('clouduser').textContent=person(crmUser,'name')+' · '+t('Workshop Engineer','مهندس الورشة');
    }
    if(!allowed())return;
    const names=labels(),day=today(),due=alerts(records,day);
    const invoices=records.filter(r=>r.kind==='invoice'&&r.status!=='Cancelled'&&selected(r)&&(!['invoice','history','reports'].includes(tab)||inMonth(r)));
    const costs=new Map();
    for(const row of invoices)costs.set(row.vehicle,(costs.get(row.vehicle)||0)+Math.round(row.total*100));
    const open=records.filter(r=>r.kind==='service'&&selected(r)&&['Scheduled','In progress'].includes(r.status));
    const cards=[['due',t('Overdue / due in 30 days','متأخر أو خلال ٣٠ يوماً'),due.length],['open',t('Open work orders','أوامر الصيانة المفتوحة'),open.length],['invoice',t('Invoiced','إجمالي الفواتير'),sum(invoices)],['unpaid',t('Unpaid','غير مدفوع'),sum(invoices.filter(i=>i.status==='Unpaid'))]];
    const name=vehicle?byId.get(vehicle):null;
    root.innerHTML=`<div class="ws-top"><select id="ws-car" aria-label="${names.vehicle}">${options([['',t('All vehicles','كل المركبات')],...fleet()],vehicle)}</select>
      ${canWrite()?'':'<span class="ws-tag">'+t('Read only','للقراءة فقط')+'</span>'}${button('load',t('Refresh','تحديث'))}${button('add',t('+ Add vehicle','+ إضافة مركبة'),'vehicle','primary')}</div>
      ${name&&tab==='dashboard'?vehicleOverview(name):name?`<div class="ws-profile"><strong>${esc([name.plate,vehicleDetails(name)].filter(Boolean).join(' · '))}</strong><span>${odometer(name.km)} · ${esc(person(name,'driver')||'—')} · ${statusText(name.status)}</span>${button('edit',t('Edit vehicle','تعديل المركبة'),name.id)}</div>`:''}
      <div class="ws-metrics">${cards.map(([key,title,n])=>`<button data-act="tab" data-id="${key}"><span>${title}</span><strong>${n}</strong></button>`).join('')}</div>
      ${tab==='dashboard'?dashboard(due,open):tab==='reports'?reports(invoices):`<section class="panel">
      <div class="ws-top"><input id="ws-search" type="search" placeholder="${t('Search this list…','بحث في القائمة…')}" value="${esc(search)}">
      ${!['due','vehicle'].includes(tab)?`<input aria-label="${t('Month','الشهر')}" type="month" id="ws-month" value="${month}">`:''}
      ${states[tab]?`<select id="ws-status" aria-label="${t('Status','الحالة')}">${options([...(tab==='queue'?[['',t('Active queue','القائمة النشطة')],['all',t('All statuses','كل الحالات')]]:[['',t('All statuses','كل الحالات')]]),...(tab==='service'?[['open',t('Open work orders','أوامر الصيانة المفتوحة')]]:[]),...states[tab].map(v=>[v,statusText(v)])],stateFilter)}</select>`:''}
      ${button('reset',t('Reset filters','مسح الفلاتر'))}
      ${vehicles.length&&!['due','vehicle','history'].includes(tab)?button('add',({queue:t('+ Add to waiting list','+ إضافة إلى قائمة الانتظار'),inspection:t('+ Inspection','+ فحص'),document:t('+ Document','+ وثيقة'),service:t('+ Work order','+ أمر صيانة'),invoice:t('+ Invoice','+ فاتورة')})[tab],tab,'primary'):''}</div>
      <div id="ws-list"></div></section>`}`;
    $('ws-car').onchange=e=>{
      const id=e.target.value;
      if(id&&['vehicle','dashboard'].includes(tab))return showCar(id);
      if(tab==='dashboard'&&vehicle)window.mobileBack?.remember();
      vehicle=id;search='';draw();
    };
    if(tab==='dashboard')return;
    if(tab==='reports'){$('ws-period').onchange=e=>{month=e.target.value;draw()};return}
    $('ws-search').oninput=e=>{search=e.target.value;list()};
    if($('ws-status'))$('ws-status').onchange=e=>{stateFilter=e.target.value;list()};
    if($('ws-month'))$('ws-month').onchange=e=>{month=e.target.value;draw()};
    function list(){
      const q=search.trim().toLowerCase();
      let rows=tab==='due'?due:tab==='vehicle'?vehicles.filter(selected):records.filter(r=>(tab==='history'?r.kind!=='vehicle':r.kind===tab)&&selected(r)&&inMonth(r)).sort((a,b)=>(b.date+(b.time||'')).localeCompare(a.date+(a.time||'')));
      if(tab==='queue'&&!stateFilter)rows=rows.filter(inQueue);
      if(stateFilter&&stateFilter!=='all')rows=rows.filter(r=>stateFilter==='open'?['Scheduled','In progress'].includes(r.status):r.status===stateFilter);
      rows=rows.filter(r=>!q||plateSearch(byId.get(r.vehicle)||r,q)||[r.plate,vehicleDetails(byId.get(r.vehicle)||r),r.vin,person(r,'driver',true),person(r,'driver',false),r.title,r.vendor,r.invoice,r.reference,r.notes,person(r,'technician',true),person(r,'technician',false),r.priority,r.priority&&statusText(r.priority),statusText(r.status),byId.get(r.vehicle)?.plate].join(' ').toLowerCase().includes(q));
      if(tab==='queue'){$('ws-list').innerHTML=queueList(rows);return}
      const cols=tab==='vehicle'?[t('Plate / vehicle details','اللوحة وبيانات المركبة'),t('Driver / VIN','السائق ورقم الهيكل'),t('Odometer','العداد'),t('Status','الحالة'),t('Invoiced','الفواتير')]:
        [t('Vehicle','المركبة'),names[tab],tab==='document'?t('Expiry','الانتهاء'):t('Date / time','التاريخ والوقت'),t('Status','الحالة'),tab==='invoice'?t('Total','الإجمالي'):t('Details','التفاصيل')];
      const lines=rows.map(r=>{
        const car=byId.get(r.vehicle)||r;
        const link=plateButton(car);
        let state=statusText(r.status),tone='';
        if(tab==='due'){
          tone=r.days<0||r.kmDue||r.status==='Failed'?'late':'soon';
          state=r.kmDue?t('Mileage due','استحقاق العداد'):r.status==='Failed'?statusText('Failed'):r.days<0?t('Overdue','متأخر'):r.days===0?t('Today','اليوم'):t('In '+r.days+' days','خلال '+r.days+' يوم');
        }else if(r.kind==='document'&&r.status==='Valid'&&r.date<day){state=t('Expired','منتهي');tone='late'}
        const badge=`<span class="ws-tag ${tone}">${esc(state)}</span>`;
        const detail=r.kind==='invoice'?money(r.total)+(r.work&&byId.has(r.work)?' · '+esc(byId.get(r.work).title):''):esc([r.reference,person(r,'driver'),person(r,'technician'),r.next&&tab!=='due'?t('Next ','التالي ')+r.next:'',r.nextKm?r.nextKm+' km':'',r.notes].filter(Boolean).join(' · ')||'—');
        const cells=tab==='vehicle'?[link+' '+esc(vehicleDetails(r))+(r.plateCategory?'<br><small>'+esc(categories()[r.plateCategory])+'</small>':''),esc([person(r,'driver'),r.vin].filter(Boolean).join(' · ')||'—'),odometer(r.km),badge,money((costs.get(r.id)||0)/100)]:
          [link,esc((['due','history'].includes(tab)?names[r.kind]+' · ':'')+(r.title||r.vendor+' · '+r.invoice)),esc((tab==='due'?r.due||'—':r.date)+(r.time&&(!r.due||r.due===r.date)?' '+r.time:'')),badge,detail];
        const rowAction=tab==='vehicle'?` class="ws-vehicle-row" data-act="car" data-id="${esc(r.id)}"`:'';
        return `<tr${rowAction}>${cells.map(v=>'<td>'+v+'</td>').join('')}<td>${button('edit',t('Edit','تعديل'),r.id)} ${r.ext?`<a href="/api/crm?action=workshop&amp;file=${r.id}" download>${t('File','ملف')} ↓</a>`:''}</td></tr>`;
      });
      const hint=tab==='invoice'?t('Total ','الإجمالي ')+sum(rows.filter(r=>r.status!=='Cancelled'))+t(' · Paid ',' · مدفوع ')+sum(rows.filter(r=>r.status==='Paid'))+t(' · Unpaid ',' · غير مدفوع ')+sum(rows.filter(r=>r.status==='Unpaid')):tab==='due'?t('Includes mileage due and failed inspections','يشمل استحقاق العداد والفحص الراسب'):t('Riyadh time','توقيت الرياض');
      $('ws-list').innerHTML=`<p>${rows.length} · ${hint}</p>`+(lines.length?`<div class="ws-scroll"><table><thead><tr>${cols.map(c=>'<th>'+c+'</th>').join('')}<th></th></tr></thead><tbody>${lines.join('')}</tbody></table></div>`: `<p>${!vehicles.length?t('Add a vehicle to start its workshop history.','أضف مركبة لبدء سجل الصيانة.'):t('No matching records.','لا توجد سجلات مطابقة.')}</p>`);
    }
    list();
  }
  const letters={A:'ا',B:'ب',J:'ح',D:'د',R:'ر',S:'س',X:'ص',T:'ط',E:'ع',G:'ق',K:'ك',L:'ل',Z:'م',N:'ن',H:'ه',U:'و',V:'ى'};
  const categories=()=>({private:t('Private (White)','خصوصي (أبيض)'),commercial:t('Commercial (Blue)','تجاري (أزرق)'),public:t('Public (Yellow)','عام (أصفر)')});
  const digits=s=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
  const arabicNumber=s=>s.replace(/[0-9]/g,c=>'٠١٢٣٤٥٦٧٨٩'[c]);
  function plateSearch(car,q){
    if(!car?.plateCategory)return false;
    const [n,l]=car.plate.split(' ');
    const query=digits(q).replace(/[\sـ-]/g,'').toUpperCase().replaceAll('ي','ى');
    const ar=[...l].map(k=>letters[k]).join('');
    return !!query&&[l,ar,[...ar].reverse().join('')].some(s=>(n+s).includes(query)||(s+n).includes(query));
  }
  const plateEmblem='<path d="M20 21V7M7 12Q12 2 20 9Q28 2 33 12M9 6Q14 1 20 8Q26 1 31 6M12 15Q15 8 20 9Q25 8 28 15M20 9V1M3 18Q12 18 31 32M37 18Q28 18 9 32M25 31L30 25M15 31L10 25"/>';
  function plateButton(car,act='car'){
    if(!car)return '—';
    const normalized=digits(car.plate).trim().toUpperCase().replace(/[\s-]/g,'');
    const match=normalized.replace(/^([A-Z]{3})(\d{1,4})$/,'$2$1').match(/^(\d{1,4})([A-Z]{3})$/);
    if(!match||![...match[2]].every(k=>letters[k]))return button(act,car.plate,car.id,'ws-plate');
    const [,num,code]=match;
    const strip=car.plateCategory==='commercial'?'#3084ff':car.plateCategory==='public'?'#ffca0a':'#fff';
    const label=act==='cost'?t('Invoices','الفواتير'):act==='history'?t('Vehicle history','سجل المركبة'):t('Vehicle dashboard','لوحة المركبة');
    // Separate text positions keep both alphabets in physical plate order in RTL.
    const line=(y,ar)=>[...code].map((k,i)=>`<text x="${198+39*i}" y="${y}">${ar?letters[k]:k}</text>`).join('');
    return `<button type="button" class="ws-mini-plate" data-act="${act}" data-id="${esc(car.id)}" aria-label="${label} · ${esc(car.plate)}" title="${label} · ${esc(car.plate)}">
      <svg viewBox="0 0 380 164" dir="ltr" direction="ltr" aria-hidden="true" focusable="false" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#101623">
        <rect width="380" height="164" fill="#fff"/>
        <rect x="316" width="64" height="164" fill="${strip}"/>
        <path d="M156 0V164M316 0V164M0 82H316" stroke="#191919" stroke-width="2"/>
        <g font-size="45"><text x="78" y="55">${arabicNumber(num)}</text>${line(54,true)}</g>
        <g font-size="42"><text x="78" y="138">${num}</text>${line(137,false)}</g>
        <g transform="translate(332 10) scale(.8)" stroke="#111" fill="none" stroke-width="3">${plateEmblem}</g>
        <text x="348" y="55" font-size="11">السعودية</text>
        <g font-size="19"><text x="348" y="83">K</text><text x="348" y="101">S</text><text x="348" y="119">A</text></g>
        <circle cx="348" cy="141" r="9"/>
      </svg></button>`;
  }
  function plateEditor(r){
    const legacy=r.id&&!r.plateCategory;
    const [,num='',code='']=digits(r.plate||'').toUpperCase().match(/^(\d{1,4})\s*([A-Z]{3})$/)||[];
    const title=t('Arabic letters (3)','الحروف العربية (٣)');
    const choices=[['','—'],...Object.entries(letters).map(([en,ar])=>[en,ar+' · '+en])];
    return `${legacy?`<label class="ws-convert"><input type="checkbox" id="ws-convert"> ${t('Use Saudi plate format','استخدام صيغة اللوحة السعودية')}</label>
      <label id="ws-old">${t('Plate number','رقم اللوحة')}<input name="plate" required maxlength="32" value="${esc(r.plate)}"></label>`:''}
      <fieldset class="ws-registration" aria-label="${t('Plate number','رقم اللوحة')}">
        <div class="ws-preview" dir="ltr" aria-live="polite">
          <span class="ws-digits"></span><span class="ws-letters"></span>
          <span class="ws-digits"></span><span class="ws-letters"></span>
          <div class="ws-strip"><svg viewBox="0 0 40 34" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4">
            ${plateEmblem}</svg>
            <small>السعودية</small><b>K<br>S<br>A</b><i></i></div>
        </div>
        <div class="ws-plate-entry" dir="ltr">
          <label>${t('Numbers (max 4)','الأرقام (٤ كحد أقصى)')}<input id="ws-num" dir="ltr" inputmode="numeric" maxlength="4" pattern="[0-9]{1,4}" required placeholder="2016" value="${num}"></label>
          <div>${title}<div class="ws-trio">${[0,1,2].map(i=>`<select required aria-label="${title} · ${i+1}">${options(choices,code[i]||'')}</select>`).join('')}</div></div>
        </div>
        <div class="ws-category-title">${t('Vehicle category','فئة المركبة')}</div>
        <div class="ws-trio">${Object.entries(categories()).map(([k,label])=>`<label class="ws-choice" data-kind="${k}"><input type="radio" name="plateCategory" value="${k}" ${k===(r.plateCategory||'private')?'checked':''}><span>${label}</span></label>`).join('')}</div>
      </fieldset>`;
  }
  function bindPlate(form){
    const box=form.querySelector('.ws-registration'),num=box.querySelector('#ws-num');
    const selectors=[...box.querySelectorAll('select')],preview=box.querySelector('.ws-preview');
    const toggle=form.querySelector('#ws-convert'),old=form.querySelector('#ws-old');
    function update(){
      if(toggle){
        box.hidden=box.disabled=!toggle.checked;
        old.hidden=old.querySelector('input').disabled=toggle.checked;
      }
      const n=digits(num.value);
      if(n!==num.value)num.value=n;
      const valid=/^[0-9]{1,4}$/.test(n)?n:'—';
      const chars=selectors.map(s=>s.value);
      preview.dataset.kind=box.querySelector(':checked[type=radio]').value;
      const [top,ar,bottom,en]=preview.children;
      top.textContent=arabicNumber(valid);
      bottom.textContent=valid;
      ar.textContent=chars.map(k=>letters[k]||'·').join(' ');
      en.textContent=chars.map(k=>k||'·').join(' ');
    }
    form.oninput=form.onchange=update;
    update();
    return ()=>box.disabled?old.querySelector('input').value:num.value+' '+selectors.map(s=>s.value).join('');
  }
  function edit(kind,r={}){
    if(!canWrite()&&!r.id)return;
    const initial=r.vehicle||vehicle||vehicles[0]?.id;
    const field=(key,title,type='text',required=false,def='',extra='')=>`<label>${title}${required?' *':''}<input name="${key}" type="${type}" value="${esc(r[key]??def)}" ${required?'required':''} ${extra}></label>`;
    const select=(key,title,arr,v)=>`<label>${title}<select name="${key}">${options(arr,v)}</select></label>`;
    const input=[];
    if(kind==='vehicle'){
      if(r.id&&r.make===undefined&&r.model)input.push(`<small style="grid-column:1/-1">${t('Previous make / model / year','الماركة والموديل والسنة سابقاً')} · ${esc(r.model)}</small>`);
      input.push(
        field('make',t('Vehicle Make','ماركة المركبة'),'text',false,'','maxlength="150" placeholder="Toyota"'),
        field('model',t('Vehicle Model','طراز المركبة'),'text',false,'','maxlength="150" placeholder="Hilux"'),
        field('color',t('Color','اللون'),'text',false,'','maxlength="80"'),
        field('year',t('Model year','سنة الصنع'),'text',false,'','inputmode="numeric" maxlength="4" placeholder="2026"'),
        field('vin',t('VIN / chassis','رقم الهيكل')),nameFields('driver',t('Driver','السائق'),r),field('km',t('Current odometer (km)','العداد الحالي (كم)'),'number',false,'','min="0"'));
    }else if(kind==='queue'){
      const available=fleet().filter(([id])=>r.id?id===r.vehicle:!records.some(j=>inQueue(j)&&j.vehicle===id));
      if(!available.length){toast(t('All vehicles are already in the queue.','جميع المركبات في القائمة بالفعل.'));return}
      const car=available.some(([id])=>id===initial)?initial:available[0][0];
      input.push(field('date',t('Arrival date','تاريخ الوصول'),'date',true,today()),
        select('vehicle',labels().vehicle,available,car),
        nameFields('driver',t('Driver','السائق'),r.id?r:byId.get(car)),
        field('title',t('Complaint','الشكوى'),'text',true,'','maxlength="500"'),
        priorityField(r.priority),
        nameFields('technician',t('Engineer / mechanic','المهندس / الميكانيكي'),r));
    }else{
      input.push(select('vehicle',labels().vehicle,fleet(),initial));
      if(kind!=='invoice')input.push(field('title',kind==='document'?t('Document type (insurance, registration…)','نوع الوثيقة (تأمين، استمارة…)'):kind==='inspection'?t('Inspection type','نوع الفحص'):t('Maintenance task','مهمة الصيانة'),'text',true));
      input.push(field('date',kind==='document'?t('Expiry date','تاريخ الانتهاء'):kind==='invoice'?t('Invoice date','تاريخ الفاتورة'):t('Date','التاريخ'),'date',true,kind==='document'?'':today()));
      if(kind==='invoice'){
        input.push(field('vendor',t('Supplier / workshop','المورد أو الورشة'),'text',true),field('invoice',t('Invoice number','رقم الفاتورة'),'text',true),select('work',t('Work order','أمر الصيانة'),[]));
        for(const [k,label] of [['parts',t('Parts','القطع')],['labor',t('Labour','العمالة')],['other',t('Other charges','مصاريف أخرى')],['tax',t('Tax amount','قيمة الضريبة')]])input.push(field(k,label+' (SAR)','number',true,0,'min="0" step="0.01"'));
        input.push('<strong id="ws-total"></strong>');
      }else if(kind==='document')input.push(field('reference',t('Document number','رقم الوثيقة')));
      else{
        input.push(field('time',t('Time (Riyadh)','الوقت (الرياض)'),'time',kind==='inspection'),nameFields('technician',t('Engineer / technician / centre','المهندس / الفني أو المركز'),r),field('next',t('Next due date','موعد الاستحقاق القادم'),'date'));
        if(kind==='service')input.push(field('km',t('Service odometer (km)','العداد عند الصيانة'),'number',false,'','min="0"'),field('nextKm',t('Next service at (km)','العداد للصيانة القادمة'),'number',false,'','min="1"'));
      }
    }
    input.push(select('status',t('Status','الحالة'),(kind==='queue'&&!r.id?['Waiting']:states[kind]).map(s=>[s,statusText(s)]),r.status||states[kind][0]));
    dialog.innerHTML=`<form><h2>${labels()[kind]}</h2>${kind==='vehicle'?plateEditor(r):''}<div class="ws-fields">${input.join('')}</div>
      <label>${t('Notes','ملاحظات')}<textarea name="notes" maxlength="1200">${esc(r.notes||'')}</textarea></label>
      <label>${r.ext?t('Replace file','استبدال الملف'):kind==='vehicle'?t('Vehicle photo or file','صورة المركبة أو ملف'):t('Attach file','إرفاق ملف')} · PDF / JPG / PNG · 2 MB<input type="file" accept="application/pdf,image/jpeg,image/png"></label>
      <p role="alert"></p><div class="actions"><button type="button">${t('Cancel','إلغاء')}</button><button class="primary" type="submit">${t('Save','حفظ')}</button></div></form>`;
    const form=dialog.querySelector('form'),el=k=>form.elements.namedItem(k);
    const setDriver=bindName(el,'driver');
    bindName(el,'technician');
    if(kind==='queue'&&!r.id)el('vehicle').onchange=()=>setDriver(byId.get(el('vehicle').value));
    const readPlate=kind==='vehicle'?bindPlate(form):null;
    if(r.id&&el('vehicle'))el('vehicle').disabled=true;
    if(kind==='invoice'){
      const jobs=()=>{el('work').innerHTML=options([['','—'],...records.filter(j=>j.kind==='service'&&j.vehicle===el('vehicle').value).map(j=>[j.id,j.date+' · '+j.title])],r.work||'')};
      jobs();el('vehicle').onchange=jobs;
      form.oninput=()=>{$('ws-total').textContent=money(['parts','labor','tax','other'].reduce((n,k)=>n+Number(el(k).value),0))};
      form.oninput();
    }
    const save=form.querySelector('[type=submit]'),cancel=form.querySelector('button');
    cancel.onclick=()=>dialog.close();
    if(!canWrite()){
      form.querySelector('[type=file]').closest('label').remove();
      save.remove();
      cancel.textContent=t('Close','إغلاق');
      form.querySelectorAll('input,select,textarea').forEach(control=>control.disabled=true);
      form.onsubmit=e=>e.preventDefault();
      dialog.oncancel=null;
      dialog.showModal();
      return;
    }
    dialog.oncancel=e=>{if(save.disabled)e.preventDefault()};
    form.onsubmit=async e=>{
      e.preventDefault();if(save.disabled||!allowed()||!canWrite())return;
      save.disabled=cancel.disabled=true;
      try{
        const data=Object.fromEntries(new FormData(form));
        if(readPlate){
          data.plate=readPlate();
          data.year=digits(data.year.trim());
          if(data.year&&!/^[0-9]{4}$/.test(data.year))throw Error(t('Enter a four-digit model year.','أدخل سنة الصنع من أربعة أرقام.'));
        }
        if(r.vehicle)data.vehicle=r.vehicle;
        const attachment=form.querySelector('[type=file]').files[0];
        let file;
        if(attachment){
          if(attachment.size>2097152)throw Error(t('Maximum file size is 2 MB.','الحد الأقصى للملف ٢ ميجابايت.'));
          file=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(attachment)});
        }
        await crmRequest('workshop',{method:'POST',body:JSON.stringify({kind,data,id:r.id,version:r.version,file})});
        dialog.close();search=month=stateFilter='';
        if(vehicle&&data.vehicle)vehicle=data.vehicle;
        if(kind==='queue'&&tab==='queue'&&!inQueue({...data,kind}))toast(t('Removed from active queue. Saved in History.','تم الحفظ في السجل وإزالة المركبة من القائمة النشطة.'));
        records=[];await load();
      }catch(err){form.querySelector('[role=alert]').textContent=err.message}
      finally{save.disabled=cancel.disabled=false}
    };
    dialog.showModal();
  }
  root.onclick=e=>{
    const b=e.target.closest('[data-act]');if(!b||!allowed())return;
    const {act,id}=b.dataset;
    if(act==='load')return load();
    if(!canWrite()&&(act==='edit'||act==='add'))return;
    if(act==='view'&&!canWrite()&&byId.has(id))return edit(byId.get(id).kind,byId.get(id));
    if(act==='add')return edit(id);
    if(act==='car'){
      if(b.tagName==='TR'&&e.target.closest('a'))return;
      return showCar(id);
    }
    if(act==='cost'||act==='history'||act==='tab')window.mobileBack?.remember();
    if(act==='cost'){vehicle=id;tab='invoice';search=stateFilter='';draw();return}
    if(act==='edit')return edit(byId.get(id).kind,byId.get(id));
    search=stateFilter='';
    if(!(['history','invoice','reports'].includes(tab)&&['unpaid','invoice'].includes(id)))month='';
    if(act==='history'){vehicle=id;tab='history'}
    if(act==='tab'){
      if(id==='vehicle')vehicle='';
      tab=id==='open'?'service':id==='unpaid'?'invoice':id;
      stateFilter=id==='open'?'open':id==='unpaid'?'Unpaid':'';
    }
    if(act==='reset')vehicle='';
    draw();
  };
  new MutationObserver(()=>{if(allowed())draw()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  function snapshot(){return {tab,vehicle,month,search,stateFilter}}
  function restore(saved){
    if(!allowed())return;
    ({tab,vehicle,month,search,stateFilter}=saved);
    if(records.length)draw();else navigate();
  }
  return {load,clear,navigate,snapshot,restore};
})();
