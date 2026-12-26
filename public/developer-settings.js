import { html, raw, icon, number, setHTML } from './ui.js';
import { developerFields, readDeveloperValue, findSettings } from './developer-registry.js';
import { economyHistory } from './economy-settings.js';
import { attachSettingsNumbers, validateSettingsNumbers } from './game-settings.js';

const all = 'All Settings',
  modified = 'Modified',
  historyTab = 'Sale History';
const unique = values => [...new Set(values)];
const format = value =>
  value === '' ? 'Inherited' : typeof value === 'boolean' ? (value ? 'On' : 'Off') : number(value);
const path = field => [field.category, field.tab, field.group].filter(Boolean).join(' › ');
const categories = fields => [all, modified, ...unique(fields.map(f => f.category))];
function settingRow(field, state) {
  const { id, key, label, hint, min, max, step, baseline } = field;
  const value = readDeveloperValue(state, field);
  const toggle = typeof baseline === 'boolean';
  const description = html`<span><strong>${label}</strong>
 ${hint ? html`<small>${hint}</small>` : ''}
 <small class="dev-meta">${baseline === null ? '' : html`Default ${format(baseline)}`}${toggle ? '' : html`${baseline === null ? '' : ' · '}${number(min)}–${number(max)}`}</small>
 <small role="alert" hidden></small></span>`;
  return html`<div class="dev-row" data-field="${id}">
 ${
   toggle
     ? html`<div class="setting-row">${description}<input name="${key}" aria-label="${label}" class="toggle" type="checkbox" ${value ? raw('checked') : ''}></div>`
     : html`<label class="setting-row">${description}<input name="${key}" type="number" min="${min}" max="${max}" step="${step}" value="${value}" ${baseline === '' ? html`data-inherit-price placeholder="${state.settings.itemSalePrices?.common ?? 5}"` : raw('required')}></label>`
 }
 <button type="button" class="text-button" data-restore="${id}" aria-label="Restore ${label} to default" hidden>Restore</button></div>`;
}

function section(fields, state) {
  const { category, tab } = fields[0];
  return html`<section data-section="${category}" data-panel="${tab}" hidden>
 ${tab === 'Produce Sales' ? html`<p>Leave blank to use the common food price. Applies to matching foraged items too.</p>` : ''}
 ${category === 'Cosmics' && tab === 'Spawns' ? html`<div class="dev-row"><div class="setting-row"><span><small>Uses saved odds and respects the cap. Visit any Wilds zone to meet the horse.</small></span><button class="button secondary compact-action" type="button" data-force-cosmic>Force Cosmic roll</button></div></div>` : ''}
 ${category === 'Bond' && tab === 'Requests' ? html`<div class="dev-row"><div class="setting-row"><span><small>Skip the wait and chance roll. Uses saved settings and keeps active requests and daily limits.</small></span><button class="button secondary compact-action" type="button" data-roll-bonds>Generate requests</button></div></div>` : ''}
 ${tab === 'Growth Time' ? html`<p>Changes apply to existing plants from planting or the last harvest.</p>` : ''}
 ${
   category === 'Horse Care' && tab === 'Limits'
     ? html`<div class="dev-row"><div class="setting-row">
 <span><small>Earn Bond again today through grooming, petting and feeding.</small></span>
 <button class="button secondary compact-action" type="button" data-reset-care>Reset bonding actions</button>
 </div></div>`
     : ''
 }
 ${unique(fields.map(f => f.group)).map(
   group => html`${group ? html`<h3>${group}</h3>` : ''}
 ${fields.filter(f => f.group === group).map(f => settingRow(f, state))}`
 )}
 </section>`;
}

export function developerPage(state, defaults = {}) {
  const fields = developerFields(defaults);
  const items = categories(fields);
  const panels = new Map();
  for (const field of fields) {
    const name = field.category + '/' + field.tab;
    if (!panels.has(name)) panels.set(name, []);
    panels.get(name).push(field);
  }
  return String(html`<div class="dev-workspace">
 <header><h1>Developer Settings</h1><span class="dev-saved" role="status"></span>
 <label class="dev-search">${raw(icon('search'))}<input type="search" placeholder="Search all settings" aria-label="Search developer settings" aria-keyshortcuts="Control+f" autocomplete="off"></label></header>
 <div class="dev-layout">
 <nav aria-label="Setting categories" class="panel dev-nav">${items.map(item => html`<button type="button" data-category="${item}">${item}${item === modified ? html`<span data-count></span>` : ''}</button>`)}</nav>
 <select aria-label="Setting category" class="dev-select">${items.map(item => html`<option>${item}</option>`)}</select>
 <form id="developer-form" class="panel" novalidate>
 <div class="dev-tools"><div><h2></h2><button type="button" class="text-button" data-bulk hidden></button></div>
 <div class="dev-tabs" role="group" aria-label="Setting sections"></div>
 <div class="dev-scope" hidden><div><input type="checkbox" aria-labelledby="dev-scope-name"> <span id="dev-scope-name"></span></div><button class="text-button" type="button" data-clear>Clear search</button></div></div>
 <div class="dev-scroll">
 <div class="dev-results" hidden></div>
 ${[...panels.values()].map(rows => section(rows, state))}
 <section data-section="Quest Board" data-panel="Testing" hidden>
 <div class="dev-row"><div class="setting-row">
 <span><small>Restart daily, weekly and monthly progress and make Log In ready to claim again.</small></span>
 <button class="button secondary compact-action" type="button" data-reset-quests>Reset quests</button>
 </div></div>
 </section>
 <section data-section="Economy" data-panel="${historyTab}" id="economy-history" hidden>${economyHistory(state)}</section>
 </div>
 <footer hidden><span role="status"></span><button class="button secondary compact-action" type="reset">Cancel</button><button class="button primary compact-action" type="submit">Save changes</button></footer>
 </form></div>
 <dialog aria-labelledby="dev-confirm-title"><h2 id="dev-confirm-title"></h2><p></p><div class="form-actions"><button class="button secondary" type="button" autofocus>Cancel</button><button class="button primary" type="button"></button></div></dialog>
 </div>`);
}

export function bindDeveloper(root, state, defaults, { route, action, notify, onSaved }) {
  const el = root.querySelector('.dev-workspace');
  const get = s => el.querySelector(s);
  const form = get('form'),
    search = get('[type=search]'),
    scope = get('.dev-scope input'),
    results = get('.dev-results'),
    scroll = get('.dev-scroll'),
    footer = get('footer'),
    dialog = get('dialog');
  const controller = new AbortController(),
    { signal } = controller;
  const fields = developerFields(defaults);
  const rows = new Map([...el.querySelectorAll('[data-field]')].map(row => [row.dataset.field, row]));
  const panels = [...el.querySelectorAll('[data-section]')];
  let category =
    { 'dev/activities': 'Activities', 'dev/economy': 'Economy', 'dev/town': 'Garden' }[route] || 'Encounters';
  const tabs = new Map();
  let saving = false;
  attachSettingsNumbers(el);
  const entries = fields.map(field => {
    const row = rows.get(field.id);
    const input = row.querySelector('input');
    return { ...field, row, input, saved: readDeveloperValue(state, field) };
  });
  const current = ({ input }) =>
    input.type === 'checkbox' ? input.checked : input.value === '' ? '' : input.valueAsNumber;
  const changed = f => !f.input.validity.valid || current(f) !== f.saved;
  const different = f => f.baseline !== null && (!f.input.validity.valid || current(f) !== f.baseline);
  const pending = () => entries.filter(changed);
  function refresh() {
    const common = entries.find(e => e.id === 'itemSalePrices.common');
    for (const f of entries) {
      f.row.querySelector('[data-restore]').hidden = !different(f);
      f.row.classList.toggle('dev-changed', changed(f));
      if (f.baseline === '') f.input.placeholder = String(current(common));
    }
    const count = pending().length;
    footer.hidden = !count;
    footer.querySelector('span').textContent = count + ' unsaved ' + (count === 1 ? 'change' : 'changes');
    get('[data-count]').textContent = entries.filter(different).length;
    const bulk = get('[data-bulk]');
    const global = category === all || category === modified;
    bulk.hidden = !!search.value.trim() || !entries.some(f => different(f) && (global || f.category === category));
    bulk.textContent = global ? 'Restore all defaults' : 'Restore ' + category + ' defaults';
  }
  function modifiedResult(f) {
    const value = f.input.validity.valid ? format(current(f)) : 'Invalid';
    const baseline = f.baseline === '' ? 'Common food price' : format(f.baseline);
    return html`<div class="dev-comparison">
      <button type="button" data-jump="${f.id}">
        <span class="dev-setting-name"><strong>${f.label}</strong><small>${path(f)}</small></span>
        <span class="dev-value"><small>${changed(f) ? 'Current (unsaved)' : 'Current'}</small>${value}</span>
        <span class="dev-value dev-default"><small>Default</small>${baseline}</span>
      </button>
      <button type="button" class="text-button" data-restore="${f.id}" aria-label="Restore ${f.label} to default">Restore</button>
    </div>`;
  }
  function draw() {
    const query = search.value.trim();
    const list = !!query || category === all || category === modified;
    const sections = panels.filter(p => p.dataset.section === category);
    const tab = tabs.get(category) ?? sections[0]?.dataset.panel;
    get('select').value = category;
    for (const b of el.querySelectorAll('[data-category]'))
      b.setAttribute('aria-pressed', String(b.dataset.category === category));
    for (const p of panels) p.hidden = list || p.dataset.section !== category || p.dataset.panel !== tab;
    const strip = get('.dev-tabs');
    strip.hidden = list || sections.length < 2;
    setHTML(
      strip,
      html`${sections.map(({ dataset: { panel } }) => html`<button type="button" data-tab="${panel}" aria-pressed="${String(panel === tab)}">${panel}</button>`)}`
    );
    get('h2').textContent = query ? 'Search results' : category === 'Activities' ? 'Wilds Foraging' : category;
    get('.dev-tools').classList.toggle('dev-simple', !list && category !== 'Activities');
    get('.dev-scope').hidden = !query;
    scope.parentElement.hidden = category === all;
    get('.dev-scope span').textContent = category === modified ? 'Modified only' : 'Only in ' + category;
    results.hidden = !list;
    if (list) {
      const matches = findSettings(entries, query).filter(
        f =>
          (query && !scope.checked) ||
          category === all ||
          (category === modified ? different(f) : f.category === category)
      );
      get('h2').textContent += ' (' + matches.length + ')';
      setHTML(
        results,
        html`${matches.length ? (category === modified && (!query || scope.checked) ? matches.map(modifiedResult) : matches.map(f => html`<div><button type="button" data-jump="${f.id}"><span><strong>${f.label}</strong><small>${path(f)}</small></span><span>${f.input.validity.valid ? html`${different(f) ? html`<small>${format(f.baseline)} → </small>` : ''}${format(current(f))}` : 'Invalid'}</span></button>${different(f) ? html`<button type="button" class="text-button" data-restore="${f.id}" aria-label="Restore ${f.label} to default">Restore</button>` : ''}</div>`)) : html`<p>${query ? 'No matching settings. Try another term.' : 'All settings use their defaults.'}</p>`}`
      );
    }
    scroll.scrollTop = 0;
    refresh();
  }
  function select(name) {
    category = name;
    search.value = '';
    scope.checked = false;
    draw();
  }
  function reveal(f) {
    tabs.set(f.category, f.tab);
    select(f.category);
    f.input.focus({ preventScroll: true });
    f.row.scrollIntoView({ block: 'center' });
  }
  function put(f, value) {
    if (f.input.type === 'checkbox') f.input.checked = value;
    else f.input.value = value;
    f.input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function confirm(title, message, verb, apply, danger = false) {
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = message;
    const accept = dialog.querySelector('button:last-child');
    accept.textContent = verb;
    accept.classList.toggle('danger', danger);
    accept.onclick = () => {
      dialog.close();
      apply();
    };
    dialog.showModal();
  }
  dialog.querySelector('.secondary').onclick = () => dialog.close();
  get('select').onchange = e => select(e.target.value);
  scope.onchange = draw;
  search.oninput = draw;
  window.addEventListener(
    'keydown',
    e => {
      if (!document.querySelector('dialog[open]') && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        search.focus();
        search.select();
      }
    },
    { signal }
  );
  async function resetProgress(button, type, message) {
    saving = true;
    button.disabled = true;
    try {
      state = await action(type);
      if (message) notify(message);
    } catch (error) {
      notify(error.message, true);
    } finally {
      saving = false;
      button.disabled = false;
      if (!signal.aborted) button.focus({ preventScroll: true });
    }
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || saving) return;
    const d = b.dataset;
    if (d.category) select(d.category);
    if (d.tab) {
      tabs.set(category, d.tab);
      draw();
      get('[data-tab][aria-pressed=true]').focus();
    }
    if (d.clear !== undefined) {
      search.value = '';
      draw();
      search.focus();
    }
    if (d.jump) reveal(entries.find(f => f.id === d.jump));
    if (d.historyPage) setHTML(get('#economy-history'), economyHistory(state, Number(d.historyPage)));
    if (d.restore) {
      const f = entries.find(f => f.id === d.restore);
      const top = scroll.scrollTop;
      put(f, f.baseline);
      if (!results.hidden) {
        draw();
        scroll.scrollTop = top;
        (get('select').offsetWidth ? get('select') : get('[data-category][aria-pressed=true]')).focus();
      } else f.input.focus();
    }
    if (d.resetQuests !== undefined)
      confirm(
        'Reset quest progress?',
        'This resets all quest progress and claims. Log In will be ready to claim again. You keep gold you already earned.',
        'Reset quests',
        () => void resetProgress(b, 'reset-quest-progress', 'Quests reset. Log In is ready to claim.'),
        true
      );
    if (d.forceCosmic !== undefined) void resetProgress(b, 'force-cosmic');
    if (d.rollBonds !== undefined)
      void resetProgress(b, 'generate-bonds', 'Checked eligible horses. See My Horses for active requests.');
    if (d.resetCare !== undefined)
      confirm(
        'Reset bonding actions?',
        'This immediately clears daily care counts and cooldowns for every horse in My Horses.',
        'Reset bonding actions',
        () => void resetProgress(b, 'reset-care-actions', 'Bonding actions reset for all your horses.'),
        true
      );
    if (d.bulk !== undefined) {
      const global = category === all || category === modified;
      const targets = entries.filter(f => different(f) && (global || f.category === category));
      confirm(
        b.textContent + '?',
        'Restore ' +
          targets.length +
          ' settings across ' +
          (global ? 'all categories' : category) +
          '. Your gold balance is excluded. Save changes to apply.',
        'Restore defaults',
        () => {
          batching = true;
          for (const f of targets) put(f, f.baseline);
          batching = false;
          draw();
        }
      );
    }
  });
  let batching = false;
  form.oninput = e => {
    const f = entries.find(f => f.input === e.target);
    if (!f) return;
    get('.dev-saved').textContent = '';
    const error = f.row.querySelector('[role=alert]');
    error.hidden = f.input.validity.valid;
    error.textContent = f.input.validationMessage;
    f.input.setAttribute('aria-invalid', String(!f.input.validity.valid));
    if (!batching) refresh();
  };
  form.onreset = e => {
    e.preventDefault();
    batching = true;
    for (const f of pending()) put(f, f.saved);
    batching = false;
    draw();
  };
  window.addEventListener(
    'beforeunload',
    e => {
      if (pending().length) e.preventDefault();
    },
    { signal }
  );
  form.onsubmit = async e => {
    e.preventDefault();
    if (saving || !pending().length) return;
    const invalid = pending().find(f => !f.input.validity.valid);
    if (invalid) {
      reveal(invalid);
      invalid.input.reportValidity();
      return;
    }
    saving = true;
    el.inert = true;
    try {
      validateSettingsNumbers(form);
      const saved = await action('developer-settings', Object.fromEntries(pending().map(f => [f.id, current(f)])));
      if (signal.aborted) return;
      for (const f of entries) f.saved = readDeveloperValue(saved, f);
      state = saved;
      onSaved();
      const top = scroll.scrollTop;
      draw();
      scroll.scrollTop = top;
      get('.dev-saved').textContent = 'Saved';
    } catch (error) {
      notify(error.message, true);
    } finally {
      saving = false;
      el.inert = false;
    }
  };
  draw();
  return {
    dispose: () => controller.abort(),
    guard: proceed => {
      if (saving) return true;
      if (!pending().length) return false;
      if (!dialog.open)
        confirm(
          'Discard unsaved changes?',
          'Leaving Developer Settings will discard your edits.',
          'Discard',
          proceed,
          true
        );
      return true;
    }
  };
}
