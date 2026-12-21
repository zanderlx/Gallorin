import { traitChoices } from './horse-update-fields.js';
import { horseColorName } from './horse-colors.js';
import { horseArt, horseHeadArt } from './art.js';
import { html, icon, raw, setHTML } from './ui.js';
import { validHex } from './hex-inputs.js';
import { regions } from './definitions.js';

export function recentSightings(state, zone) {
  // A later sale from the stable isn't a new Wilds encounter.
  return [...state.horses, ...state.sold]
    .filter(h => h.locationId === zone && (h.caughtAt ? h.originalOwner?.id === state.keeperId : h.soldAt))
    .sort((a, b) => (b.caughtAt || b.soldAt).localeCompare(a.caughtAt || a.soldAt))
    .slice(0, 5);
}

function sightings(horses) {
  if (!horses.length) return html`<p class="muted">No horses caught or sold here yet.</p>`;
  return html`${horses.map(
    h => html`<div class="sighting">
    ${raw(horseHeadArt({ ...h, id: 'sighting-' + h.id }))}
    <div><strong>${h.species}</strong><small>${h.palette.name}</small></div>
    <span class="${h.caughtAt ? 'caught' : ''}">${h.caughtAt ? 'Caught' : 'Sold'}</span>
  </div>`
  )}`;
}

const row = (name, value) => html`<div class="context-row"><span>${name}</span><span>${value}</span></div>`;
function horseDetails(h, [details, coat]) {
  return html`${raw(horseArt({ ...h, id: 'details-' + h.id }))}
    <h3>${h.name || h.species}</h3><small>${h.species} · ${h.gender === 'Female' ? 'Mare' : 'Stallion'}</small>
    ${details ? html`<div class="context-group">${row('Age', h.age)}${row('Personality', h.personality?.name)}${row('Size', h.size)}</div>` : ''}
    ${
      coat
        ? html`<div class="context-group">${row('Palette', h.palette.name)}
      <div class="context-strip">${regions.map(key => html`<i title="${key}" style="background:${validHex(h.palette.colors[key]) ? h.palette.colors[key] : 'transparent'}"></i>`)}</div></div>`
        : ''
    }`;
}
function paletteDetails(p, [values, all], key, species) {
  const colors = Object.fromEntries(
    regions.map(region => [region, validHex(p.colors?.[region]) ? p.colors[region] : '#D6B4DF'])
  );
  const horse = {
    id: 'preview-' + key,
    species: species?.name || 'Horse',
    palette: { colors },
    eye: { colors: ['#78462B'] },
    traits: Object.fromEntries(
      Object.entries(species?.traits || {}).map(([category, items]) => [category, traitChoices(items).slice(0, 1)])
    ),
    mutations: []
  };
  return html`${raw(horseArt(horse))}
    ${key === 'palettes' ? html`<h3>${p.name}</h3>` : ''}
    ${
      values
        ? html`<div class="context-group">${regions
            .slice(0, all ? 9 : 5)
            .map(region =>
              row(
                html`<i style="background:${colors[region]}"></i>${region}`,
                html`<code>${horseColorName(colors[region])}</code>`
              )
            )}</div>`
        : ''
    }`;
}

const titles = {
  wilds: 'Recent Sightings',
  horses: 'Horse details',
  palettes: 'Live preview',
  edit: 'Live preview',
  create: 'Live preview'
};

function createPanel({ key, preferences, host, before, anchor, content, editor = false, species = [] }) {
  const controller = new AbortController();
  const { signal } = controller;
  const button = document.createElement('button');
  const panel = document.createElement('aside');
  button.type = 'button';
  button.className = 'icon-button context-toggle';
  button.setAttribute('aria-controls', 'context-' + key);
  setHTML(
    button,
    html`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2.5"/><path d="M15 4v16"/><path class="context-fill" d="M15 5h5q1 0 1 2v10q0 2-1 2h-5z" fill="currentColor" stroke="none"/></svg>`
  );
  before.before(button);
  panel.id = 'context-' + key;
  panel.className = 'panel context-panel';
  panel.setAttribute('aria-label', titles[key]);
  const fields =
    key === 'wilds' ? [] : key === 'horses' ? ['Horse details', 'Coat palette'] : ['Color values', 'All nine regions'];
  const options = [!editor, key === 'horses'];
  setHTML(
    panel,
    html`<div class="context-heading"><h2>${titles[key]}</h2>
    ${fields.length ? html`<button type="button" class="icon-button" aria-label="Customize panel" title="Customize panel" aria-expanded="false">${raw(icon('settings'))}</button>` : ''}</div>
    <div class="context-options" hidden>${fields.map((label, i) => html`<label>${label}<input type="checkbox" ${options[i] ? 'checked' : ''}></label>`)}</div>
    ${species.length ? html`<label class="zone-field preview-species">Preview species<select><option value="">Horse</option>${[...species].sort((a, b) => a.name.localeCompare(b.name)).map(s => html`<option value="${s.id}" ${s.id === preferences.get('previewSpecies') ? raw('selected') : ''}>${s.name}</option>`)}</select></label>` : ''}
    <div class="context-body"></div>`
  );
  if (editor) host.querySelector('.dialog-top').after(panel);
  else document.body.append(panel);
  const body = panel.querySelector('.context-body');
  const settings = panel.querySelector('button');
  const controls = panel.querySelector('.context-options');
  const inputs = controls.querySelectorAll('input');
  const picker = panel.querySelector('.preview-species select');
  if (picker)
    picker.onchange = () => {
      preferences.set('previewSpecies', picker.value);
      refresh();
    };
  if (editor) inputs[1].disabled = true;
  let drawer = false;
  const preferenceKey = () => (drawer ? key + 'Drawer' : key);
  function refresh() {
    if (panel.hidden) return;
    if (picker) picker.value = preferences.get('previewSpecies') || '';
    setHTML(
      body,
      content(
        options,
        species.find(s => s.id === picker?.value)
      )
    );
  }
  function configure(open) {
    controls.hidden = !open;
    settings?.setAttribute('aria-expanded', String(open));
  }
  settings?.addEventListener('click', () => configure(controls.hidden));
  inputs.forEach((input, i) =>
    input.addEventListener('change', () => {
      options[i] = input.checked;
      if (key !== 'horses') inputs[1].disabled = !options[0];
      refresh();
    })
  );
  function display() {
    const visible = preferences.get(preferenceKey()) ?? editor;
    button.title = (visible ? 'Hide ' : 'Show ') + titles[key].toLowerCase();
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-expanded', String(visible));
    panel.hidden = !visible;
    if (!visible) {
      configure(false);
      body.replaceChildren();
    } else refresh();
  }
  function position() {
    if (panel.hidden) return;
    const box = host.getBoundingClientRect();
    if (editor) {
      panel.style.setProperty('--editor-top', box.top + 'px');
      panel.style.setProperty('--editor-gap', innerWidth - box.right + 'px');
    } else {
      const target = anchor()?.getBoundingClientRect();
      const top = target?.top ?? box.top + 32;
      const edge = grid?.getBoundingClientRect().right ?? target?.right ?? box.right;
      panel.style.right = drawer ? '' : (innerWidth - edge - panel.offsetWidth) / 2 + 'px';
      panel.style.top =
        Math.max(
          document.querySelector('#topbar').offsetHeight + 16,
          Math.min(
            top,
            innerHeight -
              panel.offsetHeight -
              parseFloat(getComputedStyle(document.body).getPropertyValue('--music-player-height') || '100') -
              20
          )
        ) + 'px';
    }
  }
  function resize() {
    const gap = innerWidth - host.getBoundingClientRect().right;
    const next = !editor && gap < 380;
    if (next !== drawer) {
      drawer = next;
      panel.classList.toggle('context-drawer', drawer);
      display();
    }
    position();
  }
  function toggle() {
    preferences.set(preferenceKey(), panel.hidden);
    display();
    position();
  }
  button.onclick = toggle;
  document.addEventListener(
    'keydown',
    event => {
      if (
        event.key !== 'Escape' ||
        panel.hidden ||
        document.querySelector('.palette-pop:popover-open') ||
        (!editor && document.querySelector('dialog[open]'))
      )
        return;
      if (!controls.hidden) {
        configure(false);
        settings.focus();
      } else if (drawer) {
        toggle();
        button.focus();
      } else return;
      event.preventDefault();
    },
    { signal }
  );
  document.addEventListener(
    'pointerdown',
    event => {
      if (
        drawer &&
        !panel.hidden &&
        host.contains(event.target) &&
        !event.target.closest('a, button, .horse-card, .palette-definition-card')
      )
        toggle();
    },
    { signal }
  );
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  observer.observe(panel);
  const grid = host.querySelector('#collection-grid, #palette-grid');
  if (grid) observer.observe(grid);
  window.addEventListener('resize', resize, { signal });
  if (!editor) window.addEventListener('scroll', position, { signal, passive: true });
  resize();
  display();
  return {
    signal,
    refresh,
    dispose() {
      controller.abort();
      observer.disconnect();
      panel.remove();
      button.remove();
    }
  };
}

export function bindPagePanel(main, route, state, catalog, preferences) {
  const key = route === 'stable/all' ? 'horses' : route === 'dev/colors' ? 'palettes' : 'wilds';
  const stable = key === 'horses';
  const selector = stable ? '.horse-card-open' : '.palette-definition-card';
  const grid = main.querySelector(stable ? '#collection-grid' : '#palette-grid');
  let recent;
  let selected;
  const first = () =>
    grid?.querySelector(
      stable ? selector : 'details[open] .palette-definition-card, #palette-grid > .palette-definition-card'
    );
  const panel = createPanel({
    key,
    preferences,
    host: main,
    species: key === 'palettes' ? catalog.species : [],
    before: document.querySelector('.keeper-avatar'),
    anchor: () =>
      main.querySelector(
        stable
          ? '[data-music-group="favorites"], #collection-grid:not(.custom-horse-grid)'
          : key === 'palettes'
            ? selector
            : '.encounters'
      ) || grid,
    content: (options, species) => {
      if (key === 'wilds') return sightings((recent ??= recentSightings(state, route.split('/')[1])));
      const id = (selected?.isConnected && !selected.closest('details:not([open])') ? selected : first())?.dataset.id;
      const entry = (stable ? state.horses : catalog.palettes).find(item => item.id === id);
      if (!entry) return html`<p class="muted">${stable ? 'No horses to preview.' : 'No palettes to preview.'}</p>`;
      return stable ? horseDetails(entry, options) : paletteDetails(entry, options, key, species);
    }
  });
  if (grid) {
    const select = event => {
      const card = event.target.closest(stable ? '.horse-card' : selector);
      const next = stable ? card?.querySelector(selector) : card;
      if (!next || selected === next) return;
      selected = next;
      panel.refresh();
    };
    for (const event of ['pointerover', 'focusin']) grid.addEventListener(event, select, { signal: panel.signal });
    const observer = new MutationObserver(panel.refresh);
    observer.observe(grid, { childList: true });
    panel.signal.addEventListener('abort', () => observer.disconnect());
  }
  if (key === 'palettes') {
    grid.addEventListener('toggle', panel.refresh, { capture: true, signal: panel.signal });
    document.addEventListener('close', () => panel.refresh(), { capture: true, signal: panel.signal });
  }
  return panel.dispose;
}

export function bindPalettePreview(dialog, form, key, preferences, catalog) {
  const panel = createPanel({
    key,
    preferences,
    host: dialog,
    editor: true,
    species: catalog.species,
    before: dialog.querySelector('[data-palette-close]'),
    content: (options, species) =>
      paletteDetails(
        {
          colors: Object.fromEntries(
            [...form.querySelectorAll('[data-palette-region]')].map(input => [input.dataset.paletteRegion, input.value])
          )
        },
        options,
        key,
        species
      )
  });
  // Wait for the shared hex/picker synchronization to finish.
  form.addEventListener(
    'input',
    e => {
      if (e.target.matches('[data-palette-region]')) queueMicrotask(panel.refresh);
    },
    { signal: panel.signal }
  );
  return panel.dispose;
}
