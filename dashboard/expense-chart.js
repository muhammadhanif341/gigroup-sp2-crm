import { h, render } from 'preact';
import {MovementValueChart} from './movement-value.js';
import { openIssues, closeIssues } from './department-issues.js';
import Donut from './colorful-interactive-donut.js';
import { departmentExpenses } from './expense-data.js';

const panel = document.getElementById('department-expense');
const movement = document.getElementById('chart').closest('.panel');
const topRow = movement.parentElement;
const valueChart = document.createElement('div');
movement.append(valueChart);
const lowStock = document.getElementById('lowstocknotice');
function refresh() {
  panel.hidden = page !== 'Dashboard' || !canSeePrices();
  const upperChart = panel.hidden ? movement : panel;
  if (topRow.firstElementChild !== upperChart) {
    topRow.prepend(upperChart);
    lowStock.after(panel.hidden ? panel : movement);
  }
  movement.classList.toggle('show-movement-value', !panel.hidden);
  const ar = document.documentElement.lang === 'ar';
  render(panel.hidden ? null : h(MovementValueChart,{transactions:db.tx,ar}),valueChart);
  if (panel.hidden) { closeIssues(); render(null, panel); return; }
  const { entries, missing, total } = departmentExpenses(db.tx, db.departments || departmentMaster,
    ar ? 'قسم غير محدد' : 'Unassigned department');
  const currency = new Intl.NumberFormat(ar ? 'ar-SA' : 'en-SA', { style:'currency', currency:'SAR' });
  render(h('div', {}, [
    h('div', { class:'panelhead' }, [
      h('h2', {}, ar ? 'تكلفة الصرف حسب القسم' : 'Stock Out cost by department'),
      h('span', {class:'muted'}, ar ? 'كل الفترات' : 'All time')
    ]),
    h('div', {class:'expense-content'}, [
      entries.length ? h(Donut, {
        onSelect:index=>{if(page==='Dashboard'&&canSeePrices())openIssues(entries[index],db.items,ar)},
        values:entries.map(g => g.value), labels:entries.map(g => g.name),
        centerTitle:new Intl.NumberFormat(ar ? 'ar-SA' : 'en-SA', {notation:'compact', maximumFractionDigits:1}).format(total),
        centerSubtitle:ar ? 'الإجمالي · ر.س' : 'Total · SAR',
        textColor:'var(--text, currentColor)', mutedColor:'var(--muted, currentColor)',
        fontFamily:'inherit', roundCaps:false, gap:1.6, hoverGrow:11, thickness:31, glow:document.documentElement.dataset.theme === 'dark', legend:'right', legendValue:'both',
        valuePrefix:'SAR ', titleSize:29, chartSize:210, legendSize:13,
        animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches
      }) : h('p', {}, ar ? 'لا توجد تكلفة صرف مسجلة لعرضها.' : 'No Stock Out expense to display.'),
      entries.length ? h('p', {class:'expense-total'}, (ar ? 'إجمالي الصرف المسعّر · ' : 'Total priced issues · ')+currency.format(total)) : null,
      missing ? h('p', {class:'muted'}, ar ? `حركات صرف بدون سعر مستبعدة من الإجمالي: ${missing}` :
        `${missing} Stock Out ${missing === 1 ? 'entry has' : 'entries have'} no recorded issue cost and are excluded from the total.`) : null
    ])
  ]), panel);
}
window.renderDepartmentExpense = refresh;
new MutationObserver(refresh).observe(document.documentElement, {attributes:true, attributeFilter:['lang','data-theme']});
refresh();
