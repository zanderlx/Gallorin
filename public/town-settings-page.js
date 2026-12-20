import { html, raw } from './ui.js';
import { section, actions } from './economy-settings.js';
import { townSections } from './town-settings.js';
import { itemSalePrices } from './item-sales.js';

export function townSettingsPage(state) {
  const common = itemSalePrices(state.settings).common;
  const row = ({ key, label, hint, min = 0, max = 1000000, step = 1, value }) => html`<label class="setting-row">
 <span><strong>${label}</strong>${hint ? html`<small>${hint}</small>` : ''}</span>
 <input type="number" name="${key}" min="${min}" max="${max}" step="${step}" value="${state.settings.town?.[key] ?? value}" ${value === '' ? html`data-inherit-price placeholder="${common}"` : raw('required')}></label>`;
  return String(html`<div class="settings-section-heading"><h1>Garden &amp; General Store</h1></div>
 <form id="town-settings-form" class="economy-sections" novalidate>
 ${townSections.map(([title, rows]) =>
   section(
     title,
     html`
 ${title === 'Produce Sale Prices' ? html`<p>Leave blank to use the common food price from Economy Settings (${common}g). Prices also apply to matching foraged items.</p>` : ''}
 ${title === 'Growth Time' ? html`<p>Time starts at planting or the last harvest. Changes apply to existing plants.</p>` : ''}
 ${rows.map(row)}`,
     false
   )
 )}
 ${actions()}</form>`);
}
