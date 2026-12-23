import test from 'node:test';
import assert from 'node:assert/strict';
import {purchaserCopy,recordPrIssue} from '../lib/pr-fulfillment.mjs';

test('only confirmed handovers reduce the purchasing remainder',async()=>{
 const row={id:'pr',number:3,requester:'Applicant',store_stage:'store',store_issued:[],edit_revision:3,
   lines:[{item:'A',qty:10,uom:'Pcs'},{item:'B',qty:2,uom:'Pcs'}]};
 const client={async query(sql,args){
   if(sql.startsWith('SELECT'))return {rows:[row]};
   row.store_stage=args[1];row.store_issued=JSON.parse(args[2]);row.edit_revision++;
 }};
 const post=(index,qty,revision=row.edit_revision,role='storekeeper')=>recordPrIssue(client,{id:'keeper',role},
   {id:row.id,index,revision},{item:row.lines[index].item,qty,person:'Receiver'},{uom:'Pcs'});
 await assert.rejects(post(0,4,3,'admin'));await post(0,4);await assert.rejects(post(0,4,3));
 await post(1,3);assert.deepEqual(row.store_issued,[4,3]);await assert.rejects(post(1,1));
 assert.deepEqual(purchaserCopy(row).lines,[{item:'A',qty:6,uom:'Pcs'}]);
 await post(0,7);assert.deepEqual(row.store_issued,[11,3]);assert.equal(row.store_stage,'fulfilled');assert.equal(purchaserCopy(row),null);
});

test('link a past issue once while preserving quantities and historical details',async()=>{
 const {linkExistingPrIssue}=await import('../lib/pr-fulfillment.mjs');
 const row={id:'pr',number:7,requester:'Applicant',store_stage:'store',store_issued:[],edit_revision:0,lines:[{item:'A',qty:10,uom:'Pcs'}]};
 const issue={id:'tx',type:'out',item:'A',qty:12,uom:'Pcs',person:'Receiver',note:'Original',applicant_name:'Original applicant'};
 const original={...issue},item={qty:0,uom:'Pcs'};
 const client={async query(sql,args){if(sql.startsWith('SELECT'))return {rows:[row]};row.store_issued=JSON.parse(args[2]);row.edit_revision++}};
 const link=()=>linkExistingPrIssue(client,{role:'storekeeper',id:'k'},{id:'pr',index:0,revision:row.edit_revision},issue,item);
 await link();await assert.rejects(link);
 assert.equal(item.qty,0);assert.deepEqual(row.store_issued,[12]);assert.equal(purchaserCopy(row),null);
 const {prLine,...after}=issue;assert.deepEqual(after,original);assert.equal(prLine.number,7);
});

test('partial purchases use remaining demand and keep filtered purchaser indices aligned',async()=>{
  const {purchaseRequests}=await import('../lib/purchase-requests.mjs');
  const id='11111111-1111-1111-1111-111111111111';
  const row={id,store_stage:'purchaser',store_issued:[5,2],edit_revision:1,
    lines:[{item:'A',qty:5,uom:'PCS'},{item:'B',qty:7,uom:'PCS'},{item:'C',qty:1,uom:'PCS'}]};
  const pool={async query(sql,args){
    if(sql.startsWith('SELECT'))return {rows:[structuredClone(row)]};
    assert.match(sql,/UPDATE crm_purchase_requests SET lines/);
    if(args[1]!==row.edit_revision)return {rowCount:0};
    row.lines=JSON.parse(args[2]);
    row.store_stage=args[3];
    row.edit_revision++;
    return {rowCount:1};
  }};
  const buy=(role,index,qty,revision=row.edit_revision)=>purchaseRequests(pool,{role},'PATCH',
    {id,action:'purchase-line',index,qty,revision});
  await assert.rejects(buy('applicant',0,2),{status:403});
  await assert.rejects(buy('admin',0,6),{status:422});
  await buy('purchaser',0,2);
  assert.equal(row.lines[1].purchasedQty,2);
  assert.equal(row.store_stage,'purchaser');
  await assert.rejects(buy('admin',1,4,1),{status:409});
  await buy('admin',1,8);
  assert.equal(row.lines[1].purchasedQty,8);
  assert.equal(row.store_stage,'purchaser');
  await buy('purchaser',1,3);
  assert.equal(purchaserCopy(row).lines[1].purchasedQty,3);
  assert.equal(row.store_stage,'purchased');
  assert.deepEqual(row.store_issued,[5,2]);
});

test('admin selects an active applicant for new and edited requests, with ownership enforced',async()=>{
  const {purchaseRequests}=await import('../lib/purchase-requests.mjs');
  const admin={id:'owner',name:'Owner',role:'admin'};
  const applicant={id:'staff',name:'Employee',role:'applicant'};
  const body={id:'11111111-1111-1111-1111-111111111111',requesterId:applicant.id,lines:[{item:'A',qty:1,uom:'PCS'}]};
  let record;
  const pool={async query(sql,args){
    if(sql.includes('JOIN crm_members')){
      assert.match(sql,/m.active AND m.role='applicant'/);
      return {rows:args[0]===applicant.id?[applicant]:[]};
    }
    if(sql.startsWith('INSERT')){
      record={requester_id:args[5],requester:args[6],lines:body.lines,store_issued:[]};
      return {rowCount:1};
    }
    if(sql.startsWith('UPDATE')){
      assert.match(sql,/requester_id=COALESCE/);
      record.requester_id=args[12]??record.requester_id;
      record.requester=args[13]??record.requester;
      return {rowCount:1};
    }
    if(sql.includes('edit_revision='))return {rows:[record]};
    assert.match(sql,/AND requester_id=/);
    return {rows:record.requester_id===args[0]?[record]:[]};
  }};
  await assert.rejects(purchaseRequests(pool,applicant,'POST',body),{status:403});
  await assert.rejects(purchaseRequests(pool,admin,'POST',{...body,requesterId:'disabled'}),{status:422});
  await purchaseRequests(pool,admin,'POST',body);
  assert.equal(record.requester,applicant.name);
  const own=async()=> (await purchaseRequests(pool,applicant,'GET',{})).requests.length;
  assert.equal(await own(),1);
  await purchaseRequests(pool,admin,'PUT',{...body,revision:0,requesterId:admin.id});
  assert.equal(await own(),0);
  await purchaseRequests(pool,admin,'PUT',{...body,revision:1});
  assert.equal(await own(),1);
});
