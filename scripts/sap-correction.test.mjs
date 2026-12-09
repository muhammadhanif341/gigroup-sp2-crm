import test from 'node:test';
import assert from 'node:assert/strict';
import {correctGoodsIssue} from '../lib/sap-correction.mjs';

const posting = document => ({document,batchKey:'GI:'+document,qty:2,postingDate:''});
function fixture(){
  return {items:[{id:'A',qty:5}],tx:[
    {type:'out',status:'Complete',sapIssuedQty:2,sapPostings:[posting('123')]},
    {type:'out',status:'Partial',sapIssuedQty:4,sapPostings:[posting('123'),posting('789')]}],
    sapCompletionBatches:[{document:'123',key:'GI:123',signature:'file-hash'}]};
}
const input={original:'123',document:'00124',postingDate:'2026-12-01',reason:'Checked SAP export'};
test('correct a saved GI across linked postings without issuing more stock',()=>{
  const data=fixture();correctGoodsIssue(data,input,'admin-id');
  assert.deepEqual(data.items,[{id:'A',qty:5}]);
  assert.deepEqual(data.tx.map(t=>[t.status,t.sapIssuedQty]),[['Complete',2],['Partial',4]]);
  for(const t of data.tx){
    assert.deepEqual(t.sapPostings[0],{...posting('00124'),postingDate:input.postingDate});
    assert.equal(t.audit[0].by,'admin-id');assert.equal(t.audit[0].before.document,'123');
  }
  assert.deepEqual(data.tx[1].sapPostings[1],posting('789'));
  assert.equal(data.sapCompletionBatches[0].key,'GI:00124');
  assert.equal(data.sapCompletionBatches[0].signature,'file-hash');
});
test('reject duplicate reference and invalid date, allow date-only correction',()=>{
  for(const change of [{document:'789'},{postingDate:'2026-02-31'},{reason:' '}]){
    const data=fixture();assert.throws(()=>correctGoodsIssue(data,{...input,...change},'admin-id'));
    assert.deepEqual(data,fixture());
  }
  const data=fixture();correctGoodsIssue(data,{...input,document:'123'},'admin-id');
  assert.equal(data.tx[0].sapPostings[0].postingDate,input.postingDate);
});
test('assign a missing document only to the selected import or manual posting',()=>{
 const data=fixture();
 const batches=['a','b'].map(id=>({key:'CONTENTS:'+id,document:''}));
 data.sapCompletionBatches=batches;
 const posts=batches.map(b=>({...posting(''),batchKey:b.key}));
 const manual={source:'manual',qty:1};
 data.tx[0].id='tx1';data.tx[0].sapPostings=[...posts,manual];
 correctGoodsIssue(data,{...input,original:'',batchKey:batches[0].key},'admin');
 assert.deepEqual(posts.map(p=>p.document),['00124','']);
 assert.deepEqual(batches.map(b=>b.document),['00124','']);
 assert.equal(batches[0].key,'CONTENTS:a');
 assert.throws(()=>correctGoodsIssue(data,{...input,original:'',batchKey:batches[0].key},'admin'));
 correctGoodsIssue(data,{...input,original:'',document:'890',manual:{entryId:'tx1',index:2}},'admin');
 assert.equal(manual.document,'890');assert.equal(posts[1].document,'');
});
