import {h,render} from 'preact';
import {useState,useMemo} from 'preact/hooks';
import {issueRows,filterIssues} from './expense-data.js';

let dialog;
export function closeIssues(){if(dialog?.open)dialog.close()}
export function openIssues(group,items,ar){
  if(!dialog){
    dialog=document.createElement('dialog');
    dialog.id='dept-issues';
    dialog.setAttribute('aria-labelledby','dept-issues-title');
    document.body.append(dialog);
    dialog.onclose=()=>{if(!dialog.open)render(null,dialog)};
  }
  render(h(Issues,{key:group.key,group,rows:issueRows(group.issues,items),ar}),dialog);
  dialog.showModal();
}

function Issues({group,rows,ar}){
  const t=(en,arabic)=>ar?arabic:en;
  const [filters,set]=useState({});
  const [pageIndex,jump]=useState(0);
  const change=(field,value)=>{jump(0);set({...filters,[field]:value})};
  const {filtered,counts,total,missing}=useMemo(()=>filterIssues(rows,filters),[rows,filters]);
  const size=50,start=pageIndex*size;
  const choices=useMemo(()=>{
    const values=fn=>[...new Set(rows.map(fn).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).map(v=>[v,v]);
    const formatter=new Intl.DateTimeFormat(ar?'ar-EG':'en',{month:'long',timeZone:'UTC'});
    return {years:values(r=>r.date?.slice(0,4)).reverse(),machines:values(r=>r.machine),categories:values(r=>r.category),
      months:Array.from({length:12},(_,i)=>[String(i+1).padStart(2,'0'),formatter.format(Date.UTC(2020,i,1))])};
  },[rows,ar]);
  const selector=(key,label,options)=>h('label',{},label,h('select',{value:filters[key]||'',onChange:e=>change(key,e.target.value)},
    ...options.map(([value,name])=>h('option',{key:value,value},name))));
  const all=['',t('All','الكل')];
  const number=new Intl.NumberFormat(ar?'ar-EG':'en',{minimumFractionDigits:2,maximumFractionDigits:2});
  const price=new Intl.NumberFormat(ar?'ar-EG':'en',{minimumFractionDigits:2,maximumFractionDigits:6});
  const headings=['#',t('Date','التاريخ'),t('Item code','رمز الصنف'),t('Description','الوصف'),t('Quantity','الكمية'),t('Unit cost','تكلفة الوحدة'),t('Value','القيمة'),t('Issues per item','عدد مرات الصرف'),t('Machine / line','الماكينة / الخط'),t('Receiver','المستلم'),t('Applicant','مقدم الطلب'),t('Status','الحالة'),t('Notes','ملاحظات')];
  return h('div',{dir:ar?'rtl':'ltr'},[
    h('div',{class:'di-head'},h('h2',{id:'dept-issues-title'},t('Stock Out','صرف المخزون')+' · '+group.name),h('button',{onClick:closeIssues},t('Close','إغلاق'))),
    h('div',{class:'di-filters'},[
      h('label',{},t('Search','بحث'),h('input',{type:'search',placeholder:t('Item, person or notes','الصنف أو الاسم أو الملاحظات'),value:filters.query||'',onInput:e=>change('query',e.target.value)})),
      selector('order',t('Sort by','ترتيب حسب'),[
        ['',t('Newest first','الأحدث أولاً')],['price',t('Highest unit price','أعلى سعر للوحدة')],['frequency',t('High movement · issue count','الأكثر صرفًا حسب عدد الحركات')],
        ['value',t('Highest issue value','أعلى قيمة صرف')],['qty',t('Highest issue quantity','أعلى كمية صرف')]]),
      selector('year',t('Year','السنة'),[all,...choices.years]),
      selector('month',t('Month','الشهر'),[all,...choices.months]),
      selector('machine',t('Machine / production line','الماكينة / خط الإنتاج'),[all,...choices.machines]),
      selector('category',t('Machine category','فئة الماكينة'),[all,...choices.categories]),
      h('button',{onClick:()=>{set({});jump(0)}},t('Reset','إعادة ضبط'))
    ]),
    issueSummary({filtered,counts,total,missing},ar),
    filtered.length?h('div',{class:'di-grid',key:JSON.stringify([filters,pageIndex])},h('table',{},[
      h('thead',{},h('tr',{},headings.map(label=>h('th',{scope:'col'},label)))),
      h('tbody',{},filtered.slice(start,start+size).map((r,i)=>h('tr',{key:r.id},[
        start+i+1,r.date,r.item,r.description,r.qty+' '+r.unit,r.price===null?t('Price missing','السعر غير متوفر'):price.format(r.price),
        r.value===null?'—':number.format(r.value),counts.get(r.item),r.machine,r.person,r.applicant_name,r.status,r.note
      ].map((v,n)=>h('td',{'data-item-description':n===3?'':undefined,dir:'auto'},v===''||v==null?'—':v)))))
    ])):h('p',{},t('No matching issues.','لا توجد حركات مطابقة.')),
    filtered.length>size?h('div',{class:'di-head'},[
      h('button',{disabled:!pageIndex,onClick:()=>jump(pageIndex-1)},t('Previous','السابق')),
      (start+1)+'–'+Math.min(start+size,filtered.length)+' / '+filtered.length,
      h('button',{disabled:start+size>=filtered.length,onClick:()=>jump(pageIndex+1)},t('Next','التالي'))
    ]):null
  ]);
}

export function issueSummary({filtered,counts,total,missing},ar){
  const t=(en,arabic)=>ar?arabic:en;
  const amount=total.toLocaleString(ar?'ar-EG':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  return h('div',{class:'di-summary',role:'status','aria-atomic':'true'},[
    h('div',{class:'di-total'},[
      h('span',{},t('Total Value','القيمة الإجمالية')),
      h('strong',{},t('SAR','ر.س')+' ',h('bdi',{dir:'ltr'},amount)),
      h('small',{},t('All matching pages','جميع الصفحات المطابقة'))
    ]),
    h('div',{class:'di-counts'},[
      h('span',{},t('Issues','حركات الصرف'),h('b',{},filtered.length)),
      h('span',{},t('Items','الأصناف'),h('b',{},counts.size))
    ]),
    missing?h('div',{class:'di-excluded'},t('Excluded from total due to missing prices','حركات مستبعدة لعدم توفر السعر')+' · '+missing):null
  ]);
}
