export function departmentExpenses(transactions, departments, unassigned) {
  const normalize = text => String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const byId = new Map(departments.map(d => [normalize(d.id), d]));
  const byName = new Map(departments.map(d => [normalize(d.description), d]));
  const groups = new Map();
  let missing = 0;
  for (const issue of transactions) {
    if (issue.type !== 'out' || issue.cancelledAt || issue.affectsStock === false) continue;

    const department = byId.get(normalize(issue.department_id)) || byName.get(normalize(issue.dept));
    const name = department?.description || issue.dept?.trim() || issue.department_id || unassigned;
    const key = normalize(department?.id || issue.department_id || name);
    const group = groups.get(key) || { key, name, value: 0, issues: [] };
    group.issues.push(issue);
    groups.set(key, group);
    if (!Number.isFinite(issue.issueUnitCost)) { missing++; continue; }
    group.value += issue.qty * issue.issueUnitCost;
  }
  const entries = [...groups.values()].filter(g => g.value > 0).sort((a,b) => b.value-a.value);
  return { entries, missing, total: entries.reduce((sum,g) => sum+g.value, 0) };
}

export function issueRows(issues,items){
  const inventory=new Map(items.map(i=>[i.id,i]));
  return issues.map(t=>{
    const item=inventory.get(t.item);
    const price=Number.isFinite(t.issueUnitCost)?t.issueUnitCost:null;
    return {...t,description:t.description||item?.name||'',unit:t.uom||item?.uom||'',
      machine:String(t.production_line||'').trim(),category:String(item?.machineCategory||'').trim(),
      price,value:price===null?null:price*t.qty};
  });
}

export function filterIssues(rows,{year,month,machine,category,query='',order}={}){
  const term=query.trim().toLowerCase();
  const filtered=rows.filter(r=>
    (!year||r.date?.slice(0,4)===year)&&(!month||r.date?.slice(5,7)===month)&&
    (!machine||r.machine===machine)&&(!category||r.category===category)&&
    (!term||[r.item,r.description,r.person,r.applicant_name,r.note].join(' ').toLowerCase().includes(term)));
  const counts=new Map();
  let total=0,missing=0;
  for(const r of filtered){
    counts.set(r.item,(counts.get(r.item)||0)+1);
    if(r.value===null)missing++;else total+=r.value;
  }
  filtered.sort((a,b)=>{
    const date=String(b.date||'').localeCompare(String(a.date||''));
    if(order==='frequency')return counts.get(b.item)-counts.get(a.item)||a.item.localeCompare(b.item)||date;
    if(order==='price'||order==='value'||order==='qty')return (b[order]??-1)-(a[order]??-1)||date;
    return date;
  });
  return {filtered,total,missing,counts};
}
