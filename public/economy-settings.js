import { html, raw, number } from './ui.js';
import { saleHistory } from './economy.js';
export function economyHistory(state, page = 1) {
  const rows = saleHistory(state),
    total = Math.max(1, Math.ceil(rows.length / 10));
  page = Math.max(1, Math.min(total, page));
  return html`<div class="sale-history-scroll"><table aria-label="Sale History"><thead><tr><th>Date</th><th>Item / Horse</th><th>Type / Species</th><th>Gold Earned</th></tr></thead><tbody>${rows.length ? rows.slice((page - 1) * 10, page * 10).map(row => html`<tr><td>${new Date(row.at).toLocaleString()}</td><td>${row.name}</td><td>${row.species}</td><td>${number(row.amount)}</td></tr>`) : html`<tr><td colspan="4">No sales yet.</td></tr>`}</tbody></table></div><div class="economy-pagination"><button type="button" class="button secondary" data-history-page="${page - 1}" ${page === 1 ? raw('disabled') : ''}>Previous</button><span role="status">Page ${page} of ${total}</span><button type="button" class="button secondary" data-history-page="${page + 1}" ${page === total ? raw('disabled') : ''}>Next</button></div>`;
}
