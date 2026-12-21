import { bindSpeciesTraits } from './species-traits.js';
import { html, raw, icon } from './ui.js';

const defaults = { query: '', tier: '', group: '', zone: '', missing: '', groupBy: '' };
const view = { ...defaults, scroll: 0, closed: new Set() };
export function speciesFilters(catalog, zones, rarities) {
  const groups = [...new Set(catalog.species.map(s => s.event).filter(Boolean))].sort();
  return html`<button type="button" class="icon-button compendium-tool species-filter-toggle" popovertarget="species-filters" title="Filter species" aria-label="Filter species">${raw(icon('filter'))}</button>
<div class="panel" id="species-filters" popover>
<label class="zone-field">Group by<select data-filter="groupBy"><option value="">None</option><option value="tier">Rarity</option><option value="group">Group</option></select></label>
<label class="zone-field">Rarity<select data-filter="tier"><option value="">All rarities</option>${rarities.map(([tier, name]) => html`<option value="${tier}">${name}</option>`)}</select></label>
<label class="zone-field">Group<select data-filter="group"><option value="">All groups</option><option value="-">Ungrouped</option>${groups.map(g => html`<option value="+${g}">${g}</option>`)}</select></label>
<label class="zone-field">Zone<select data-filter="zone"><option value="">All zones</option><option value="-">Unassigned</option>${zones.map(z => html`<option value="+${z.id}">${z.name}</option>`)}</select></label>
<label class="zone-field">Missing<select data-filter="missing"><option value="">Any</option><option value="count">Traits</option><option value="palettes">Palettes</option></select></label>
<button type="button" class="button secondary compact-action" popovertarget="species-filters" popovertargetaction="hide">Done</button></div>`;
}

export function matchesSpecies(data, filters) {
  const zones = JSON.parse(data.zones);
  return (
    data.search.includes(filters.query.trim().toLowerCase()) &&
    (!filters.tier || filters.tier === data.rarityTier) &&
    (!filters.group || filters.group === (data.group ? '+' + data.group : '-')) &&
    (!filters.zone || (filters.zone === '-' ? !zones.length : zones.includes(filters.zone.slice(1)))) &&
    (!filters.missing || data[filters.missing] === '0')
  );
}

export function filterSpecies(root) {
  const list = root.querySelector('.definition-list');
  const rows = [...list.querySelectorAll('.definition-list-item')];
  const groups = new Map();
  let matches = 0;
  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    row.hidden = !matchesSpecies(row.dataset, view);
    if (!row.hidden) matches++;
    if (!view.groupBy || row.hidden) {
      fragment.append(row);
      continue;
    }
    const name =
      view.groupBy === 'tier' ? row.querySelector('.species-rarity').textContent : row.dataset.group || 'Ungrouped';
    if (!groups.has(name)) {
      const group = document.createElement('details');
      const key = view.groupBy + ':' + name;
      group.open = !!view.query || !view.closed.has(key);
      group.append(document.createElement('summary'));
      group.ontoggle = () => {
        if (group.isConnected && !view.query) {
          if (group.open) view.closed.delete(key);
          else view.closed.add(key);
        }
      };
      groups.set(name, group);
      fragment.append(group);
    }
    groups.get(name).append(row);
  }
  for (const [name, group] of groups) group.firstChild.textContent = name + ' · ' + (group.childElementCount - 1);
  list.replaceChildren(fragment);
  const info = root.querySelector('.species-match');
  info.hidden = !rows.length || !(view.query || view.tier || view.group || view.zone || view.missing);
  info.firstElementChild.textContent = matches + ' of ' + rows.length + ' species';
  root.querySelector('#definition-no-results').hidden = matches > 0;
  root
    .querySelector('.species-filter-toggle')
    .classList.toggle('active', !!(view.tier || view.group || view.zone || view.missing || view.groupBy));
}

const compact = () => matchMedia('(max-width: 1100px)');
function sizeBrowser(browser) {
  if (compact().matches) browser.popover = 'auto';
  else {
    browser.removeAttribute('popover');
    browser.querySelector('.definition-list').scrollTop = view.scroll;
  }
}
export function bindSpeciesBrowser(root) {
  const browser = root.querySelector('#species-browser');
  if (!browser) return;
  bindSpeciesTraits(root);
  const list = browser.querySelector('.definition-list');
  const query = browser.querySelector('#definition-search');
  const filters = browser.querySelectorAll('[data-filter]');
  const trigger = root.querySelector('.species-switch');
  const restore = () => {
    query.value = view.query;
    for (const field of filters) {
      field.value = view[field.dataset.filter];
      if (field.selectedIndex < 0) view[field.dataset.filter] = field.value = '';
    }
    filterSpecies(browser);
  };
  restore();
  sizeBrowser(browser);
  trigger.onclick = () => browser.togglePopover();
  browser.ontoggle = e => {
    if (e.target !== browser) return;
    const open = e.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (!open && compact().matches && document.activeElement === document.body) trigger.focus({ preventScroll: true });
    if (open) {
      list.scrollTop = view.scroll;
      query.focus();
    }
  };
  list.onscroll = () => {
    if (list.clientHeight) view.scroll = list.scrollTop;
  };
  query.oninput = () => {
    view.query = query.value;
    filterSpecies(browser);
  };
  for (const field of filters)
    field.onchange = () => {
      view[field.dataset.filter] = field.value;
      filterSpecies(browser);
    };
  browser.querySelector('.species-match button').onclick = () => {
    Object.assign(view, { ...defaults, groupBy: view.groupBy });
    restore();
    query.focus();
  };
  browser.onkeydown = event => {
    if (
      !['ArrowDown', 'ArrowUp'].includes(event.key) ||
      !event.target.matches('#definition-search,.definition-list-item')
    )
      return;
    const rows = [...list.querySelectorAll('button:enabled')].filter(row => row.getClientRects().length);
    event.preventDefault();
    const i = rows.indexOf(event.target);
    rows[
      i < 0
        ? event.key === 'ArrowDown'
          ? 0
          : rows.length - 1
        : Math.max(0, Math.min(rows.length - 1, i + (event.key === 'ArrowDown' ? 1 : -1)))
    ]?.focus();
  };
}
export function rememberSpeciesScroll(root) {
  const list = root.querySelector('#species-browser .definition-list');
  if (list?.clientHeight) view.scroll = list.scrollTop;
}
export function initSpeciesKeys(root) {
  compact().addEventListener('change', () => {
    const browser = root.querySelector('#species-browser');
    if (browser) sizeBrowser(browser);
  });
  document.addEventListener('keydown', event => {
    const browser = root.querySelector('#species-browser');
    if (!browser || document.querySelector('dialog[open]') || event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === 'f') {
      event.preventDefault();
      root.querySelector(':popover-open:not(#species-browser)')?.hidePopover();
      if (compact().matches) browser.showPopover();
      const query = browser.querySelector('#definition-search');
      query.focus();
      query.select();
    }
    if (key === 's') {
      event.preventDefault();
      root.querySelector('.species-detail button[type=submit]:enabled:not([hidden])')?.click();
    }
  });
}
