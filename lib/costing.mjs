// Costs are in SAR per inventory unit. A missing rate is distinct from a free item.
const fail = message => { throw Object.assign(Error(message), {status:422}); };
function validRate(rate) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 1e12) fail('Enter a valid non-negative SAR unit cost.');
}
const physical = t => t && !t.cancelledAt && t.affectsStock !== false;
const rateOf = t => t.type === 'in' ? t.invoicePrice : t.issueUnitCost;

// Rebuild only missing averages from the physical ledger in posting order.
// An unpriced opening balance stays unknown until it has been fully issued.
export function recoverMissingCosts(data) {
  const ledgers=new Map(data.items.filter(i=>i.qty>0 && i.avgCost==null).map(i=>[i.id,{item:i,net:0,entries:[]}]));
  for (const t of data.tx) {
    const ledger=ledgers.get(t.item);
    if (!ledger || !physical(t)) continue;
    ledger.net+=t.type==='in'?t.qty:-t.qty;
    ledger.entries.push(t);
  }
  for (const {item,net,entries} of ledgers.values()) {
    let qty=item.qty-net, value=Math.abs(qty)<1e-8?0:null;
    if (qty < -1e-8) continue;
    for (const t of entries.reverse()) {
      const sign=t.type==='in'?1:-1;
      const rate=t.type==='in'?t.invoicePrice:(t.issueUnitCost ?? (qty>0 && value!=null?value/qty:null));
      qty+=sign*t.qty;
      value=value!=null && rate!=null?value+sign*t.qty*rate:null;
      if (qty < -1e-8) {value=null;break;}
      if (Math.abs(qty)<1e-8) {qty=0;value=0;}
    }
    if (value!=null && value>=0 && Number.isFinite(value/item.qty)) item.avgCost=value/item.qty;
  }
  // Fill unpriced physical issues at the first available inventory average.
  // A recorded zero is a valid price and must remain fixed on later saves.
  const rates = new Map(data.items.filter(i => Number.isFinite(i.avgCost)).map(i => [i.id, i.avgCost]));
  for (const movement of data.tx) {
    if (movement.type === 'out' && physical(movement) && movement.issueUnitCost == null && rates.has(movement.item)) {
      movement.issueUnitCost = rates.get(movement.item);
    }
  }
}

export function applyCosting(previous, next, role, kind='save') {
  const items = new Map(previous.items.map(i=>[i.id,i]));
  const movements = new Map(previous.tx.map(t=>[t.id,t]));
  const balances = new Map();
  // New items can arrive with movements in a single save (including initial migration).
  const newMovementQty=new Map();
  for (const t of next.tx) {
    if (!items.has(t.item) && physical(t))
      newMovementQty.set(t.item,(newMovementQty.get(t.item)||0)+(t.type==='in'?t.qty:-t.qty));
  }
  for (const i of next.items) {
    const old=items.get(i.id);
    let rate=old?.avgCost;
    if (i.basisCost != null) {
      if (!['admin','manager'].includes(role) || rate != null) fail('Opening cost can only be set by management for an unpriced item.');
      validRate(i.basisCost);
      rate=i.basisCost;
    }
    delete i.basisCost;
    const qty=old?.qty ?? (kind==='migrate'?i.qty:i.qty-(newMovementQty.get(i.id)||0));
    balances.set(i.id,{qty, value:qty===0 ? 0 : rate==null ? null : qty*rate, lastRate:rate});
  }
  function move(id,qty,rate) {
    const b=balances.get(id);
    if (qty===0) return;
    b.value=b.value==null || rate==null ? null : b.value+qty*rate;
    b.qty+=qty;
    if (Math.abs(b.qty)<1e-8) {b.qty=0;b.value=0;}
    if (rate!=null) b.lastRate=rate;
  }
  for (const t of [...next.tx].reverse()) {
    const old=movements.get(t.id);
    if (t.invoicePrice!=null) {
      if (t.type!=='in') fail('Invoice price belongs on Stock In.');
      validRate(t.invoicePrice);
    }
    // Only the server assigns issue snapshots. Historical entries retain their original rate.
    delete t.issueUnitCost;
    if (old?.issueUnitCost!=null) t.issueUnitCost=old.issueUnitCost;
    if (kind==='migrate') continue;
    const was=physical(old), now=physical(t);
    if (!was && !now) continue;
    const same=was && now && old.item===t.item;
    if (same && old.qty===t.qty && old.invoicePrice===t.invoicePrice) continue;
    if (t.type==='out' && now && !same) {
      const b=balances.get(t.item);
      const rate=b.qty>0 && b.value!=null ? b.value/b.qty : b.lastRate;
      delete t.issueUnitCost;
      if (rate!=null && (b.qty===0 || b.value!=null)) t.issueUnitCost=rate;
    }
    const sign=t.type==='in'?1:-1;
    if (same && rateOf(old)===rateOf(t)) {
      move(t.item,sign*(t.qty-old.qty),rateOf(t));
    } else if (same && t.type==='in') {
      const b=balances.get(t.item);
      b.value=b.value==null || old.invoicePrice==null || t.invoicePrice==null ? null :
        b.value-old.qty*old.invoicePrice+t.qty*t.invoicePrice;
      b.qty+=t.qty-old.qty;
    } else {
      if (was) move(old.item,-sign*old.qty,rateOf(old));
      if (now) move(t.item,sign*t.qty,rateOf(t));
    }
  }
  for (const i of next.items) {
    const b=balances.get(i.id);
    const rate=b.qty>0 && b.value!=null ? b.value/b.qty : b.qty===0 ? b.lastRate : null;
    delete i.avgCost;
    if (rate!=null) {
      if (!Number.isFinite(rate) || rate < -1e-7) fail('This correction would produce an invalid stock value. Review the receipt and issued quantities.');
      i.avgCost=Math.max(0,rate);
    }
  }
  recoverMissingCosts(next);
}

const priceFields = new Set(['avgCost', 'basisCost', 'invoicePrice', 'issueUnitCost']);
export function visibleState(data, role) {
  if (role === 'admin' || role === 'viewer') return data;
  return JSON.parse(JSON.stringify(data, (key, value) => priceFields.has(key) ? undefined : value));
}

// Non-admin writers submit the same price-free state they received. Keep the
// server's rates and historical snapshots when applying their operational edits.
export function restorePrivateCosts(previous, next, role) {
  if (role === 'admin') return;
  validatePublicWrite(next);
  const copyRates = (source, target) => {
    for (const field of priceFields) if (Object.hasOwn(source, field)) target[field] = source[field];
  };
  for (const collection of ['items', 'tx']) {
    const records = new Map(previous[collection].map(row => [row.id, row]));
    for (const row of next[collection]) {
      const old = records.get(row.id);
      if (!old) continue;
      copyRates(old, row);
      if (!Array.isArray(old.audit) && !Array.isArray(row.audit)) continue;
      const history = old.audit || [];
      if (!Array.isArray(row.audit) || row.audit.length < history.length) fail('Entry history must be preserved.');
      for (let n = 0; n < history.length; n++) row.audit[n] = history[n];
      for (const event of row.audit.slice(history.length)) {
        if (event.before) copyRates(old, event.before);
        if (event.after) copyRates(row, event.after);
      }
    }
  }
}

function validatePublicWrite(value) {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (priceFields.has(key)) throw Object.assign(Error('Only the administrator can set prices.'), {status:403});
    validatePublicWrite(child);
  }
}
