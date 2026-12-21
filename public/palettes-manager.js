import { compendiumSort } from './compendium-sort.js';
import { defaultSpawnSettings } from './spawn-config.js';
import { horseColorName, spectrum } from './horse-colors.js';
import { html, raw, icon, setHTML } from './ui.js';
import { regions } from './definitions.js';
import { bindPalettePreview } from './context-panel.js';
import { formSignature, formBaseline } from './form-state.js';

export const paletteGroups = entries =>
  [...new Set(entries.map(p => p.group || 'Custom'))].sort((a, b) => a.localeCompare(b));
export function filterPalettes(
  entries,
  query = '',
  group = '',
  sort = 'group',
  direction = 'asc',
  scope = '',
  species = [],
  linked = ''
) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const types = new Set(Array.isArray(group) ? group : group ? [group] : []);
  const speciesNames = new Map(species.map(s => [s.id, s.name]));
  return entries
    .filter(p => {
      if (types.size && !types.has(p.group || 'Custom')) return false;
      if (linked && !p.speciesIds?.includes(linked)) return false;
      if (scope === 'global' && p.global === false) return false;
      if (scope === 'linked' && p.global !== false) return false;
      if (!words.length) return true;
      const colors = Object.values(p.colors || {}).filter(c => /^#[0-9a-f]{6}$/i.test(c));
      const text = [
        p.name,
        p.group || 'Custom',
        p.description,
        ...(p.speciesIds || []).map(id => speciesNames.get(id)),
        ...colors,
        ...colors.map(horseColorName),
        ...(p.assetSkins || [])
      ]
        .join(' ')
        .toLowerCase();
      return words.every(word => text.includes(word));
    })
    .sort(
      (a, b) =>
        (direction === 'desc' ? -1 : 1) *
        ((sort === 'color' ? family(a) - family(b) : 0) ||
          (sort === 'group' ? (a.group || 'Custom').localeCompare(b.group || 'Custom') : 0) ||
          a.name.localeCompare(b.name))
    );
}

const families = new Map(spectrum.map(c => [c.hex.toLowerCase(), c.family]));
const family = p => families.get(p.colors?.['Coat Top']?.toLowerCase()) ?? 999;
const names = (p, species) => species.filter(s => p.speciesIds?.includes(s.id)).map(s => s.name);
export function paletteCards(entries, showType = true, species = []) {
  return String(
    html`${entries.map(p => {
      const linked = p.global === false ? 'Selected species: ' + (names(p, species).join(', ') || 'None') : '';
      return html`<button type="button" class="panel eye-definition-card mutation-definition-card palette-definition-card" data-action="edit-definition" data-kind="palettes" data-id="${p.id}" aria-label="Edit ${p.name}${linked ? ' · ' + linked : ''}">
<span class="eye-card-name">${p.name}${linked ? html`<span title="${linked}" aria-hidden="true"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg></span>` : ''}</span>
<span class="palette-card-swatches" aria-hidden="true">${regions.map(region => {
        const color = p.colors?.[region];
        const valid = /^#[0-9a-f]{6}$/i.test(color);
        return html`<span data-tooltip="${region} - ${valid ? horseColorName(color) : 'Not set'}" style="background:${valid ? color : 'transparent'}"></span>`;
      })}</span>${showType ? html`<span>${p.group || 'Custom'}</span>` : ''}</button>`;
    })}`
  );
}
export function paletteResults(entries, sort = 'group', direction = 'asc', view = {}, species = []) {
  if (sort !== 'group') return paletteCards(entries, true, species);
  const byType = new Map();
  for (const p of entries) {
    const type = p.group || 'Custom';
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(p);
  }
  const groups = [...byType.keys()].sort((a, b) => a.localeCompare(b));
  if (direction === 'desc') groups.reverse();
  return String(
    html`${groups.map(group => {
      const items = byType.get(group);
      return html`<details data-palette-type="${group}" ${!(view.query?.trim() ? view.searchClosed : view.closed)?.has(group) ? raw('open') : ''}><summary><h2>${group}</h2> <small>(${items.length})</small></summary><div class="eye-definition-grid mutation-definition-grid">${raw(paletteCards(items, false, species))}</div></details>`;
    })}`
  );
}
const view = {
  query: '',
  types: [],
  scope: '',
  linked: '',
  sort: 'group',
  direction: 'asc',
  closed: new Set(),
  searchClosed: new Set(),
  scroll: 0
};
const options = (items, current) =>
  items.map(
    ([value, label]) => html`<option value="${value}" ${value === current ? raw('selected') : ''}>${label}</option>`
  );
function matches(catalog) {
  return filterPalettes(
    catalog.palettes,
    view.query,
    view.types,
    view.sort,
    view.direction,
    view.scope,
    catalog.species,
    view.linked
  );
}
export function palettesManagerPage(catalog) {
  const species = catalog.species || [];
  const types = paletteGroups(catalog.palettes);
  view.types = view.types.filter(type => types.includes(type));
  if (!species.some(s => s.id === view.linked)) view.linked = '';
  const entries = matches(catalog);
  const compact = globalThis.localStorage?.getItem('gallorin-palette-density') === 'compact';
  return String(html`<div class="palette-library" data-density="${compact ? 'compact' : 'comfortable'}">
<div class="definitions-header eye-manager-header"><h1 class="manager-heading">Palettes</h1><button type="button" class="button secondary stable-import palette-import definition-import" data-action="import-palette" aria-label="Import Palette" title="Import Palette">${raw(icon('download'))}</button><button class="button primary" data-action="new-definition" data-kind="palettes">${raw(icon('spark'))} Create Palette</button></div>
<div class="eye-grid-controls">
<label class="zone-field">Search<input id="palette-search" type="search" placeholder="Search palettes…" value="${view.query}"></label>
<button class="icon-button compendium-tool" popovertarget="palette-filters" aria-label="Filter palettes" title="Filter palettes">${raw(icon('filter'))}<span data-count></span></button>
<div popover id="palette-filters" class="panel palette-pop">
<label class="zone-field">Availability<select id="palette-scope">${options(
    [
      ['', 'All'],
      ['global', 'Global'],
      ['linked', 'Selected species']
    ],
    view.scope
  )}</select></label>
<label class="zone-field">Linked species<select id="palette-linked">${options([['', 'Any'], ...species.map(s => [s.id, s.name]).sort((a, b) => a[1].localeCompare(b[1]))], view.linked)}</select></label>
<fieldset id="palette-group"><legend>Types</legend>${types.map(g => html`<label><input type="checkbox" value="${g}" ${view.types.includes(g) ? raw('checked') : ''}> ${g}</label>`)}</fieldset>
<button class="text-button" data-clear-palettes>Clear filters</button></div>
${compendiumSort(
  'palette',
  [
    ['group', 'Type'],
    ['name', 'Name'],
    ['color', 'Coat color']
  ],
  view.sort,
  view.direction
)}
<button class="icon-button compendium-tool" popovertarget="palette-view" title="Palette settings" aria-label="Palette settings">${raw(icon('settings'))}</button>
<div popover id="palette-view" class="panel palette-pop"><form id="palette-defaults"><label class="zone-field">Card density<select id="palette-density">${options(
    [
      ['comfortable', 'Comfortable'],
      ['compact', 'Compact']
    ],
    compact ? 'compact' : 'comfortable'
  )}</select></label>
<label class="zone-field">Default color variation (%)<input type="number" required min="0" max="100" step="any" name="variation" value="${catalog.spawning?.paletteVariationPercent ?? defaultSpawnSettings.paletteVariationPercent}"></label>
<small>Applies to new horses unless their palette has a custom value. Set to 0 to disable.</small>
<div><button type="button" class="text-button" data-restore-defaults>Restore Defaults</button><button type="submit" class="button primary compact-action">Save</button></div>
</form></div>
<button type="button" class="button secondary compact-action" id="palette-toggle-all" aria-controls="palette-grid" hidden><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 11 6-6 6 6m-12 8 6-6 6 6"/></svg><span></span></button>
</div>
<div id="palette-grid" class="${view.sort === 'group' ? '' : 'eye-definition-grid mutation-definition-grid'}">${raw(paletteResults(entries, view.sort, view.direction, view, species))}</div>
<div id="palette-empty" ${entries.length ? raw('hidden') : ''}>No palettes match your filters. <button class="text-button" data-clear-palettes>Clear filters</button></div></div>`);
}

export function bindPaletteLibrary(main, catalog, action, notify) {
  const root = main.querySelector('.palette-library');
  const get = s => root.querySelector(s);
  const grid = get('#palette-grid');
  const search = get('#palette-search');
  const direction = get('[data-action="palette-sort-direction"]');
  const toggle = get('#palette-toggle-all');
  const closedTypes = () => (view.query.trim() ? view.searchClosed : view.closed);
  function updateToggle() {
    const collapse = !!grid.querySelector('details[open]');
    toggle.hidden = !grid.querySelector('details');
    toggle.dataset.collapse = String(collapse);
    const label = collapse ? 'Collapse all types' : 'Expand all types';
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.querySelector('span').textContent = label;
  }
  toggle.onclick = () => {
    const open = toggle.dataset.collapse !== 'true';
    for (const group of grid.querySelectorAll('details')) {
      group.open = open;
      closedTypes()[open ? 'delete' : 'add'](group.dataset.paletteType);
    }
    updateToggle();
    window.scrollTo(0, 0);
  };
  const defaults = get('#palette-defaults');
  const variation = defaults.elements.variation;
  const density = get('#palette-density');
  get('#palette-view').addEventListener('beforetoggle', event => {
    if (event.newState === 'open') {
      variation.value = variation.defaultValue;
      density.value = root.dataset.density;
    }
  });
  get('[data-restore-defaults]').onclick = () => {
    density.value = 'comfortable';
    variation.value = defaultSpawnSettings.paletteVariationPercent;
  };
  defaults.onsubmit = async event => {
    event.preventDefault();
    const value = variation.valueAsNumber;
    defaults.inert = true;
    try {
      if (value !== Number(variation.defaultValue)) await action('spawn-settings', { paletteVariationPercent: value });
      localStorage.setItem('gallorin-palette-density', density.value);
      root.dataset.density = density.value;
      variation.defaultValue = String(value);
      get('#palette-view').hidePopover();
      notify('Palette settings saved.');
    } catch (error) {
      notify(error.message, true);
    } finally {
      defaults.inert = false;
    }
  };
  function labels() {
    const count = view.types.length + Number(!!view.scope) + Number(!!view.linked);
    get('[popovertarget="palette-filters"]').classList.toggle('active', count > 0);
    get('[data-count]').textContent = count || '';
    get('[popovertarget="palette-filters"]').setAttribute(
      'aria-label',
      count ? 'Filter palettes, ' + count + ' active' : 'Filter palettes'
    );
  }
  function update() {
    if (view.query !== search.value) view.searchClosed.clear();
    view.query = search.value;
    view.types = [...root.querySelectorAll('#palette-group :checked')].map(c => c.value);
    view.scope = get('#palette-scope').value;
    view.linked = get('#palette-linked').value;
    view.sort = get('#palette-sort').value;
    labels();
    const entries = matches(catalog);
    for (const c of ['eye-definition-grid', 'mutation-definition-grid'])
      grid.classList.toggle(c, view.sort !== 'group');
    setHTML(grid, raw(paletteResults(entries, view.sort, view.direction, view, catalog.species)));
    updateToggle();
    get('#palette-empty').hidden = entries.length > 0;
    if (window.scrollY) window.scrollTo(0, 0);
  }
  labels();
  updateToggle();
  search.oninput = update;
  root.onchange = e => {
    if (e.target === search || e.target.form === defaults) return;
    view.direction = direction.value;
    update();
  };
  root.onclick = e => {
    if (!e.target.closest('[data-clear-palettes]')) return;
    search.value = get('#palette-scope').value = get('#palette-linked').value = '';
    for (const input of root.querySelectorAll('#palette-group input')) input.checked = false;
    get('#palette-filters').hidePopover();
    update();
    search.focus();
  };
  grid.addEventListener(
    'toggle',
    e => {
      const group = e.target.dataset.paletteType;
      if (group) {
        closedTypes()[e.target.open ? 'delete' : 'add'](group);
        updateToggle();
      }
    },
    true
  );
  for (const pop of root.querySelectorAll('.palette-pop')) positionPopover(pop);
  window.scrollTo(0, view.scroll);
  return () => {
    view.scroll = window.scrollY;
  };
}

function positionPopover(pop) {
  const button = pop.parentElement.querySelector('[popovertarget="' + pop.id + '"]');
  pop.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') {
      const box = button.getBoundingClientRect();
      pop.style.right = Math.max(16, innerWidth - box.right) + 'px';
      pop.style.top = box.bottom + 6 + 'px';
      pop.style.maxHeight = 'calc(100dvh - ' + (box.bottom + 24) + 'px - var(--music-player-height,100px))';
    }
  });
}
export function createPaletteEditor(renderEditor) {
  const dialog = document.createElement('dialog');
  dialog.className = 'eye-definition-dialog palette-definition-dialog';
  dialog.setAttribute('aria-labelledby', 'palette-editor-title');
  const prompt = document.createElement('dialog');
  prompt.className = 'eye-save-confirm';
  prompt.setAttribute('aria-labelledby', 'palette-save-title');
  setHTML(
    prompt,
    html`<div class="dialog-top"><h2 id="palette-save-title">Save Changes?</h2></div><p>You have unsaved palette changes. Save them before closing?</p><div class="form-actions"><button type="button" class="button secondary" data-palette-decision="keep" autofocus>Keep Editing</button><button type="button" class="button danger" data-palette-decision="discard">Discard Changes</button><button type="button" class="button primary" data-palette-decision="save">Save</button></div>`
  );
  document.body.append(dialog, prompt);
  let disposePreview;
  function requestClose() {
    const form = dialog.querySelector('form');
    if (!form || formSignature(form) === formBaseline(form)) dialog.close();
    else if (!prompt.open) prompt.showModal();
  }
  prompt.addEventListener('click', event => {
    const decision = event.target.closest('[data-palette-decision]')?.dataset.paletteDecision;
    if (!decision) return;
    prompt.close();
    if (decision === 'discard') dialog.close();
    if (decision === 'save') dialog.querySelector('form')?.requestSubmit();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    requestClose();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      disposePreview?.();
      dialog.replaceChildren();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-palette-close]')) return requestClose();
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      requestClose();
  });
  return {
    dialog,
    open(draft, preferences, catalog) {
      disposePreview?.();
      const template = document.createElement('template');

      setHTML(template, raw(renderEditor(draft)));
      const form = template.content.querySelector('#definition-form');
      form.querySelector('.panel-heading').remove();
      setHTML(
        dialog,
        html`<div class="dialog-top"><h2 id="palette-editor-title">${draft.id ? 'Edit Palette' : draft.imported ? 'Import Palette' : 'Create Palette'}</h2>
      ${
        draft.id
          ? html`<button class="icon-button" type="button" popovertarget="palette-actions" title="Palette actions" aria-label="Palette actions">${raw(icon('more'))}</button>
      <div popover id="palette-actions" class="panel palette-pop">${['Duplicate', 'Export', 'Delete'].map(label => html`<button type="button" class="text-button" data-action="${label === 'Export' ? 'export-palette' : label.toLowerCase() + '-definition'}" data-kind="palettes" data-id="${draft.id}">${label}</button>`)}</div>`
          : ''
      }
      <button type="button" class="icon-button" data-palette-close aria-label="Close palette editor">${raw(icon('close'))}</button></div>`
      );
      const menu = dialog.querySelector('#palette-actions');
      if (menu) {
        positionPopover(menu);
        menu.onclick = () => menu.hidePopover();
        menu.addEventListener('beforetoggle', () => {
          const duplicate = menu.querySelector('[data-action="duplicate-definition"]');
          duplicate.disabled = formSignature(form) !== formBaseline(form);
          duplicate.title = duplicate.disabled ? 'Save changes before duplicating a palette' : 'Duplicate palette';
        });
      }
      const actions = form.querySelector('.form-actions');
      setHTML(
        actions,
        html`<button type="button" class="button secondary" data-palette-close>Cancel</button><button class="button primary" type="submit">${draft.imported ? 'Import' : 'Save'}</button>`
      );
      const fields = form.querySelector('.definition-fields');
      const scroll = document.createElement('div');
      scroll.className = 'palette-fields';
      fields.before(scroll);
      scroll.append(fields);
      const row = document.createElement('div');
      row.className = 'eye-name-rarity';
      row.append(form.elements.name.closest('label'), form.elements.group.closest('label'));
      fields.prepend(row);
      const notes = form.elements.description.closest('label');
      const details = document.createElement('details');
      setHTML(details, html`<summary>Notes</summary>`);
      details.open = !!draft.description;
      notes.firstChild.remove();
      form.elements.description.setAttribute('aria-label', 'Notes');
      details.append(notes);
      fields.append(details);
      const links = form.querySelector('.palette-species-links');
      const search = links.querySelector('input[type="search"]');
      const only = links.querySelector('[data-selected-only]');
      const choices = [...links.querySelectorAll('[name="speciesIds"]')];
      function sync() {
        links.hidden = form.elements.global.value === 'all';
        links.querySelector('output').textContent = choices.filter(c => c.checked).length + ' selected';
        let shown = 0;
        for (const c of choices) {
          const label = c.closest('label');
          label.hidden =
            (only.checked && !c.checked) ||
            !label.textContent.toLowerCase().includes(search.value.toLowerCase().trim());
          if (!label.hidden) shown++;
        }
        links.querySelector('p').hidden = !!shown;
        const inherit = form.elements.inheritVariation.checked;
        const amount = form.elements.variationPercent;
        amount.disabled = inherit;
        form.querySelector('[data-variation-summary]').textContent = inherit
          ? 'Default (' + amount.dataset.defaultVariance + '%)'
          : 'Custom (' + amount.value + '%)';
      }
      search.onkeydown = e => {
        if (e.key === 'Enter') e.preventDefault();
      };
      form.addEventListener('input', e => {
        if (e.target.closest('.palette-variation,.palette-species-links,[name="global"]')) sync();
      });
      form.addEventListener(
        'invalid',
        e => {
          const details = e.target.closest('details');
          if (details) details.open = true;
        },
        true
      );
      sync();
      dialog.append(form);
      if (!dialog.open) dialog.showModal();
      disposePreview = bindPalettePreview(dialog, form, draft.id ? 'edit' : 'create', preferences, catalog);
      form.elements.name.focus();
    }
  };
}
