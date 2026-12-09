const key = value => String(value ?? '').trim().toUpperCase();
const reject = message => { throw Object.assign(Error(message), {status:422}); };

export function correctGoodsIssue(data, input, actor, at = new Date().toISOString()) {
  const original = key(input.original);
  const document = typeof input.document === 'string' ? input.document.trim() : '';
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  const date = input.postingDate;
  if (!document || document.length > 100 || !reason || reason.length > 500)
    reject('Enter a document number and a reason for the correction.');
  if (date !== '' && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date))
    reject('Enter a valid SAP posting date.');
  const batches = data.sapCompletionBatches || [];
  const issues = data.tx.filter(tx => tx.type === 'out' && tx.sapPostings?.length);
  const all = issues.flatMap(tx => tx.sapPostings);
  const target = key(document);
  if (target !== original && (all.some(p => key(p.document) === target) ||
      batches.some(b => key(b.document) === target || b.key === 'GI:'+target)))
    reject('This SAP document number already belongs to another posting.');
  const batchKey = input.batchKey;
  const manual = input.manual;
  let matches;
  let selectedBatches;
  if (original) {
    matches = all.filter(p => key(p.document) === original);
    selectedBatches = batches.filter(b => key(b.document) === original);
  } else if (typeof batchKey === 'string' && batchKey.startsWith('CONTENTS:')) {
    selectedBatches = batches.filter(b => !key(b.document) && b.key === batchKey);
    if (selectedBatches.length !== 1) reject('Select a saved unnumbered import.');
    matches = all.filter(p => !key(p.document) && p.batchKey === batchKey);
  } else {
    const tx = issues.find(t => t.id === manual?.entryId);
    const posting = Number.isInteger(manual?.index) && tx?.sapPostings[manual.index];
    if (!posting || posting.source !== 'manual' || key(posting.document))
      reject('Select an unnumbered posting.');
    selectedBatches = [];
    matches = [posting];
  }
  const selected = new Set(matches);
  if (!matches.length) reject('This Goods Issue was not found. Reload the report.');
  if (matches.every(p => p.document === document && (!date || p.postingDate === date)))
    reject('Change the document number or posting date before saving.');
  for (const tx of issues) {
    for (const p of tx.sapPostings.filter(p => selected.has(p))) {
      const before = {document:p.document || '', postingDate:p.postingDate || ''};
      p.document = document;
      if (date) p.postingDate = date;
      if (p.batchKey === 'GI:'+original) p.batchKey = 'GI:'+target;
      (tx.audit ||= []).push({action:'sap-correction', at, by:actor, reason, before,
        after:{document, postingDate:p.postingDate || ''}});
    }
  }
  for (const batch of selectedBatches) {
    if (batch.key === 'GI:'+original) batch.key = 'GI:'+target;
    batch.document = document;
    if (date) batch.postingDate = date;
  }
}
