import { html } from './ui.js';

export function compendiumSort(kind, choices, sort, direction) {
  const id = kind + '-sort';
  const label = kind === 'species' ? 'Sort species' : 'Sort palettes';
  return html`<button type="button" class="icon-button compendium-tool" popovertarget="${id}-options" title="${label}" aria-label="${label}"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/></svg></button>
 <div id="${id}-options" popover class="panel compendium-sort">
 <label class="zone-field">Sort by<select id="${id}">${choices.map(([value, name]) => html`<option value="${value}" ${value === sort ? html`selected` : ''}>${name}</option>`)}</select></label>
 <label class="zone-field">Order<select data-action="${id}-direction"><option value="asc" ${direction === 'asc' ? html`selected` : ''}>Ascending</option><option value="desc" ${direction === 'desc' ? html`selected` : ''}>Descending</option></select></label>
 </div>`;
}
