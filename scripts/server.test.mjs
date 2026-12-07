import test from 'node:test';
import assert from 'node:assert/strict';
import { appendStockOut, validateState, validateTransition } from '../lib/state.mjs';
const base=()=>({items:[{id:'R-SP20001',name:'Bearing',qty:10,uom:'PCS',min:0}],tx:[]});
const tx=(id='a',extra={})=>({id,item:'R-SP20001',type:'out',qty:2,date:'2026-11-14',status:'Pending',dept:'EPS SECTION',department_id:'D004',production_line:'EPS CUTTING',...extra});
test('new physical receipt / issue changes quantity once',()=>{for(const type of ['in','out']){const old=base(),next=base();next.tx=[tx('a',{type})];next.items[0].qty+=type==='in'?2:-2;validateTransition(old,next,'storekeeper','save')}});
test('repeated item entries remain separate valid movements',()=>{const old=base(),next=base();next.tx=[tx('a'),tx('b')];next.items[0].qty=6;validateTransition(old,next,'manager','save')});
test('new history-only imports are rejected while old historical records stay unchanged',()=>{const old=base(),next=base();next.tx=[tx('a',{affectsStock:false})];assert.throws(()=>validateTransition(old,next,'manager','save'),/must update physical/);old.tx=[tx('old',{affectsStock:false})];validateTransition(old,structuredClone(old),'manager','save')});
test('fractional quantity keeps 8 decimal precision',()=>{const old=base(),next=base();next.tx=[tx('a',{qty:0.0125})];next.items[0].qty=9.9875;validateTransition(old,next,'manager','save')});
test('SAP completion changes only status and never deducts physical again',()=>{const old=base();old.tx=[tx('a',{affectsStock:false})];const next=structuredClone(old);next.tx[0].status='Complete';next.tx[0].sapIssuedQty=2;validateTransition(old,next,'manager','save');next.items[0].qty=8;assert.throws(()=>validateTransition(old,next,'manager','save'),/Physical stock/)});
test('complete entry cannot edit, delete or cancel even for admin',()=>{for(const change of [n=>n.tx[0].qty=1,n=>n.tx.pop(),n=>n.tx[0].cancelledAt='now']){const old=base();old.tx=[tx('a',{status:'Complete'})];const next=structuredClone(old);change(next);assert.throws(()=>validateTransition(old,next,'admin','save'))}});
test('partial SAP posting cannot be reversed or moved to another department',()=>{const old=base();old.tx=[tx('a',{sapIssuedQty:1,department_id:'D004'})];for(const change of [n=>n.tx[0].sapIssuedQty=0,n=>n.tx[0].department_id='D005',n=>n.tx[0].cancelledAt='now']){const next=structuredClone(old);change(next);assert.throws(()=>validateTransition(old,next,'admin','save'))}});
test('history edit remains historical and physical stock unchanged',()=>{const old=base();old.tx=[tx('a',{affectsStock:false})];const next=structuredClone(old);next.tx[0].qty=8;validateTransition(old,next,'manager','save');next.tx[0].affectsStock=true;assert.throws(()=>validateTransition(old,next,'manager','save'))});
test('storekeeper cannot change existing entries, inventory details or opening',()=>{const old=base();old.tx=[tx()];for(const change of [n=>n.tx[0].note='changed',n=>n.items[0].name='other']){const next=structuredClone(old);change(next);assert.throws(()=>validateTransition(old,next,'storekeeper','save'))}assert.throws(()=>validateTransition(old,old,'manager','opening'))});
test('migration is admin only and only to empty company database',()=>{validateTransition({items:[],tx:[]},base(),'admin','migrate');assert.throws(()=>validateTransition(base(),base(),'admin','migrate'));assert.throws(()=>validateTransition({items:[],tx:[]},base(),'manager','migrate'))});
test('cancel reverses physical issue once and keeps record',()=>{const old=base();old.tx=[tx()];const next=structuredClone(old);next.tx[0].cancelledAt='now';next.items[0].qty=12;validateTransition(old,next,'manager','save');const again=structuredClone(next);again.items[0].qty=14;assert.throws(()=>validateTransition(next,again,'manager','save'))});
test('invalid, duplicate and negative records rejected',()=>{for(const change of [n=>n.items.push(n.items[0]),n=>n.items[0].qty=-1,n=>n.tx.push(tx('a',{qty:0})),n=>n.tx.push(tx('a',{item:'absent'}))]){const n=base();change(n);assert.throws(()=>validateState(n))}});

test('storekeeper creates pending Stock Out entries only',()=>{
  for(const fields of [{},{status:''},{status:'Complete'},{status:'Issued'},{sapIssuedQty:1},{sapPostings:[{}]},{cancelledAt:'today'}]){
    const old=base(),next=base();
    next.tx=[tx('a',fields)];
    next.items[0].qty=8;
    if (!Object.keys(fields).length || fields.status===''){
      validateTransition(old,next,'storekeeper','save');
      assert.equal(next.tx[0].status,'Pending');
    } else assert.throws(()=>validateTransition(old,next,'storekeeper','save'),/must be Pending/);
  }
});

test('single Stock Out deducts once, carries the rate and protects the pending workflow',()=>{
  const state=base();
  state.items[0].avgCost=7;
  const posted=appendStockOut(state,tx(),'storekeeper');
  assert.equal(posted.item.qty,8);
  assert.equal(posted.issue.issueUnitCost,7);
  assert.equal(posted.issue.status,'Pending');
  assert.throws(()=>appendStockOut(state,tx(),'storekeeper'),/already exists/);
  assert.throws(()=>appendStockOut(state,tx('b',{qty:9}),'storekeeper'),/Insufficient/);
  assert.throws(()=>appendStockOut(state,tx('c',{status:'Complete'}),'storekeeper'),/Pending/);
  assert.equal(state.items[0].qty,8);
  assert.equal(state.tx.length,1);
});
