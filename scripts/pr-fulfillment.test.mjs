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
 await assert.rejects(post(0,7));await post(1,2);
 assert.deepEqual(purchaserCopy(row).lines,[{item:'A',qty:6,uom:'Pcs'}]);
 await post(0,6);assert.equal(row.store_stage,'fulfilled');assert.equal(purchaserCopy(row),null);
});
