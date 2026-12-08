export function departmentExpenses(transactions, departments, unassigned) {
  const normalize = text => String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const byId = new Map(departments.map(d => [normalize(d.id), d]));
  const byName = new Map(departments.map(d => [normalize(d.description), d]));
  const groups = new Map();
  let missing = 0;
  for (const issue of transactions) {
    if (issue.type !== 'out' || issue.cancelledAt || issue.affectsStock === false) continue;
    if (!Number.isFinite(issue.issueUnitCost)) { missing++; continue; }
    const department = byId.get(normalize(issue.department_id)) || byName.get(normalize(issue.dept));
    const name = department?.description || issue.dept?.trim() || issue.department_id || unassigned;
    const key = normalize(department?.id || issue.department_id || name);
    const group = groups.get(key) || { name, value: 0 };
    group.value += issue.qty * issue.issueUnitCost;
    groups.set(key, group);
  }
  const entries = [...groups.values()].filter(g => g.value > 0).sort((a,b) => b.value-a.value);
  return { entries, missing, total: entries.reduce((sum,g) => sum+g.value, 0) };
}
