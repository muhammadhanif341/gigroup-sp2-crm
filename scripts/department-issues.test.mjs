import test from 'node:test';
import assert from 'node:assert/strict';
import {departmentExpenses,issueRows,filterIssues} from '../dashboard/expense-data.js';

const base={type:'out',dept:'Print',department_id:'D01',date:'2026-12-05',item:'A',qty:3,issueUnitCost:2,production_line:'Press 1'};
const tx=[base,{...base,department_id:'',dept:' print ',date:'2025-12-02',issueUnitCost:null},
  {...base,qty:1,item:'B',issueUnitCost:5,production_line:'Press 2',date:'2026-01-01'},
  {...base,type:'in'},{...base,affectsStock:false},{...base,cancelledAt:'2026-12-06'},
  {...base,department_id:'D02',dept:'Foam'}];
const {entries,total,missing}=departmentExpenses(tx,[{id:'D01',description:'Print'}],'Unknown');
const rows=issueRows(entries[0].issues,[{id:'A',name:'Blade',machineCategory:'Rotary'}]);

test('department drilldown reconciles totals and shows unpriced stock out',()=>{
  assert.equal(entries.length,2);assert.equal(total,17);assert.equal(missing,1);
  assert.equal(entries[0].value,11);assert.equal(rows.length,3);
  assert.equal(filterIssues(rows).total,11);assert.equal(filterIssues(rows).missing,1);
  assert.equal(rows[0].description,'Blade');
});
test('price, total value and issue frequency rank independently',()=>{
  assert.deepEqual(filterIssues(rows,{order:'price'}).filtered.map(r=>r.price),[5,2,null]);
  assert.deepEqual(filterIssues(rows,{order:'value'}).filtered.map(r=>r.value),[6,5,null]);
  const result=filterIssues(rows,{order:'frequency'});
  assert.equal(result.counts.get('A'),2);assert.equal(result.filtered[0].item,'A');
});
test('year, month, machine, category and search combine before ranking',()=>{
  const view=filterIssues(rows,{year:'2026',month:'12',machine:'Press 1',category:'Rotary',query:'BLADE',order:'frequency'});
  assert.equal(view.filtered.length,1);assert.equal(view.counts.get('A'),1);assert.equal(view.total,6);
  assert.equal(filterIssues(rows,{month:'12'}).filtered.length,2);
  assert.equal(filterIssues(rows,{machine:'Press 2',year:'2025'}).filtered.length,0);
});

test('Total Value displays all matching pages, with missing prices counted separately',async()=>{
  const {issueSummary}=await import('../dashboard/department-issues.js');
  const text=v=>Array.isArray(v)?v.map(text).join(' '):v?.props?text(v.props.children):String(v??'');
  const data=issueRows([...Array(100).fill(base),{...base,qty:2,issueUnitCost:400.25},
    {...base,issueUnitCost:null},{...base,production_line:'Other',issueUnitCost:7}],[]);
  const view=filterIssues(data,{machine:'Press 1'});
  assert.equal(view.filtered.length,102);
  assert.equal(view.total,1400.5);
  assert.match(text(issueSummary(view,false)),/Total Value.*SAR\s+1,400.50.*missing prices · 1/);
  assert.match(text(issueSummary(view,true)),/القيمة الإجمالية.*١٬٤٠٠٫٥٠/);
  assert.equal(filterIssues(data).total,1421.5);
  assert.match(text(issueSummary(filterIssues(data,{year:'2000'}),false)),/SAR\s+0.00/);
});
