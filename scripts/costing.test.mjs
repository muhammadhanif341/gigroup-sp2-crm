import test from 'node:test';
import assert from 'node:assert/strict';
import {applyCosting, visibleState, restorePrivateCosts} from '../lib/costing.mjs';
const apply=(s,edit,role='admin')=>{const n=structuredClone(s);edit(n);applyCosting(s,n,role);return n;};
const initial=(qty,avgCost)=>({items:[{id:'A',qty,avgCost}],tx:[]});
function post(s,type,qty,invoicePrice){
  return apply(s,n=>{
    n.items[0].qty+=type==='in'?qty:-qty;
    n.tx.unshift({id:String(n.tx.length+1),item:'A',type,qty,invoicePrice});
  },'storekeeper');
}
test('weighted receipts, fixed issue price, later receipt, issue edit and cancellation',()=>{
  let s=post(initial(10,20),'in',10,30);
  assert.equal(s.items[0].avgCost,25);
  s=post(s,'out',2);
  s=post(s,'in',2,50);
  assert.equal(s.tx[1].issueUnitCost,25);
  assert.equal(s.items[0].avgCost,27.5);
  s=apply(s,n=>{n.tx[1].qty=4;n.items[0].qty-=2});
  assert.equal(s.tx[1].issueUnitCost,25);
  assert.equal(s.items[0].avgCost*18,500);
  s=apply(s,n=>{n.tx[1].cancelledAt='today';n.items[0].qty+=4});
  assert.equal(s.items[0].avgCost*22,600);
});
test('unknown opening price, explicit zero, empty balance and new purchase',()=>{
  let s=post(initial(2),'in',1,20);
  assert.equal(s.items[0].avgCost,undefined);
  s=post(s,'out',3);
  assert.equal(s.tx[0].issueUnitCost,undefined);
  s=post(s,'in',4,0);
  assert.equal(s.items[0].avgCost,0);
});
test('opening SAP cost fills unpriced issues and preserves their rate after later receipts',()=>{
  let s=post(initial(4),'out',1);
  assert.throws(()=>apply(s,n=>n.items[0].basisCost=35,'storekeeper'));
  s=apply(s,n=>n.items[0].basisCost=35);
  assert.equal(s.items[0].avgCost,35);
  assert.equal(s.tx[0].issueUnitCost,35);
  s=post(s,'in',3,50);assert.equal(s.tx[1].issueUnitCost,35);
  s=post(s,'out',1);assert.equal(s.tx[0].issueUnitCost,42.5);
});
test('receipt price correction and cancellation preserve later issue cost',()=>{
  let s=post(initial(10,20),'in',10,30);s=post(s,'out',2);
  s=apply(s,n=>n.tx[1].invoicePrice=40);assert.equal(s.items[0].avgCost*18,550);
  s=apply(s,n=>{n.tx[1].cancelledAt='today';n.items[0].qty-=10});
  assert.equal(s.items[0].avgCost*8,150);assert.equal(s.tx[0].issueUnitCost,25);
});
test('pricing a previously unpriced receipt recovers its remaining average',()=>{
  let s=post(initial(0),'in',5);s=post(s,'out',2);
  s=apply(s,n=>n.tx[1].invoicePrice=80);
  assert.equal(s.items[0].avgCost,80);
  assert.equal(s.tx[0].issueUnitCost,80);
});
test('editing one receipt cannot price an unknown opening balance',()=>{
  let s=post(initial(4),'in',2);s=apply(s,n=>n.tx[0].invoicePrice=50);
  assert.equal(s.items[0].avgCost,undefined);
});

test('only admins and read-only viewers see prices in state and audit records', () => {
  const data = {items:[{id:'A',qty:2,avgCost:0}],tx:[{id:'T',invoicePrice:17,audit:[{before:{invoicePrice:9},after:{invoicePrice:17}}]}]};
  assert.deepEqual(visibleState(data,'admin'),data);
  assert.deepEqual(visibleState(data,'viewer'),data);
  assert.throws(()=>restorePrivateCosts(data,structuredClone(data),'viewer'),{status:403});
  for (const role of ['manager','storekeeper','applicant','purchaser']) {
    const next = visibleState(data,role);
    assert.deepEqual(next,{items:[{id:'A',qty:2}],tx:[{id:'T',audit:[{before:{},after:{}}]}]});
    restorePrivateCosts(data,next,role);
    assert.deepEqual(next,data);
    assert.throws(()=>restorePrivateCosts(data,next,role),{status:403});
  }
});
