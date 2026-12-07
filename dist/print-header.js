// Used by the main workspace, read-only view and standalone printable documents.
function companyPrintHeader(title) {
  const text=String(title).replace(/[&<>]/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[ch]));
  return `<div class="company-print-header"><img src="${location.origin}/gigroup-logo.webp" width="56" height="56" alt=""><div><strong>GHANDOURA INDUSTRIAL GROUP CO. LTD.</strong><span>${text}</span></div></div>`;
}

document.addEventListener('DOMContentLoaded',()=>{
  const main=document.querySelector('.content') || document.querySelector('main');
  if (!main) return;
  main.insertAdjacentHTML('afterbegin',companyPrintHeader(''));
  const title=main.querySelector('.company-print-header span');
  window.addEventListener('beforeprint',()=>{
    title.textContent=document.getElementById('headerpage')?.textContent ||
      document.querySelector('[data-tab].active')?.textContent || document.title;
  });
});
