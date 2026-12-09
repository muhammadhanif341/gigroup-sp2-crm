import {h} from 'preact';
import {useState} from 'preact/hooks';

export function movementValues(transactions, period, now, locale) {
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const cursor = new Date(today+'T00:00:00Z');
  const weekly = period === 'week';
  // Saudi calendar weeks begin on Sunday.
  if (weekly) cursor.setUTCDate(cursor.getUTCDate()-cursor.getUTCDay()-7*5);
  else cursor.setUTCMonth(cursor.getUTCMonth()-5,1);
  const label = new Intl.DateTimeFormat(locale,weekly ? {month:'short',day:'numeric',timeZone:'UTC'} : {month:'short',year:'numeric',timeZone:'UTC'});
  const iso = date => date.toISOString().slice(0,10);
  const buckets = Array.from({length:6},()=>{
    const start=iso(cursor), name=label.format(cursor);
    if(weekly) cursor.setUTCDate(cursor.getUTCDate()+7);
    else cursor.setUTCMonth(cursor.getUTCMonth()+1);
    return {start,end:iso(cursor),name,in:0,out:0};
  });
  let missing=0;
  for(const tx of transactions){
    if(tx.cancelledAt || tx.affectsStock===false || !['in','out'].includes(tx.type) || tx.date>today)continue;
    const bucket=buckets.find(b=>tx.date>=b.start && tx.date<b.end);
    if(!bucket)continue;
    const rate=tx.type==='in'?tx.invoicePrice:tx.issueUnitCost;
    if(!Number.isFinite(rate)){missing++;continue;}
    bucket[tx.type]+=tx.qty*rate;
  }
  return {buckets,missing};
}

export function MovementValueChart({transactions,ar}){
  const [period,setPeriod]=useState('week');
  const locale=ar?'ar-SA-u-ca-gregory':'en-GB';
  const {buckets,missing}=movementValues(transactions,period,new Date(),locale);
  const max=Math.max(...buckets.flatMap(b=>[b.in,b.out]));
  const amount=new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
  return h('div',{},[
    h('div',{class:'panelhead'},[
      h('h2',{},ar?'قيمة حركة المخزون (ر.س)':'Stock movement value (SAR)'),
      h('select',{value:period,'aria-label':ar?'الفترة':'Group by',onChange:e=>setPeriod(e.currentTarget.value)},[
        h('option',{value:'week'},ar?'حسب الأسبوع':'By week'),h('option',{value:'month'},ar?'حسب الشهر':'By month')
      ])
    ]),
    h('div',{class:'movement-values'},[
      h('div',{class:'value-labels'},[h('span',{},period==='week'?(ar?'بداية الأسبوع':'Week starting'):(ar?'الشهر':'Month')),h('span',{},ar?'وارد المخزون':'Stock In'),h('span',{},ar?'صرف المخزون':'Stock Out')]),
      ...buckets.map(b=>h('div',{class:'value-period',key:b.start},[h('span',{},b.name),
        ...['in','out'].map(type=>h('div',{},[amount.format(b[type]),h('div',{class:'value-track'},h('div',{class:'value-bar '+type,style:{width:(max?100*b[type]/max:0)+'%'}}))]))
      ])),
      missing?h('p',{class:'muted'},ar?`حركات بدون سعر مستبعدة: ${missing}`:`Movements excluded due to missing price: ${missing}`):null
    ])
  ]);
}
