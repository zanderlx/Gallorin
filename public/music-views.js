import { html, icon, raw } from './ui.js';

const sections = {
  playlists: 'Playlists',
  music: 'All Songs',
  events: 'Sound Events',
  effect: 'All Sound Effects'
};

export function audioTabs() {
  return html`<div class="audio-tabs" role="tablist" aria-label="Audio sections">
  ${Object.entries(sections).map(([key, name]) => html`<button type="button" role="tab" id="tab-${key}" aria-controls="audio-${key}" data-audio-jump="${key}" aria-selected="${key === 'playlists'}" tabindex="${key === 'playlists' ? 0 : -1}">${name}</button>`)}
  </div>`;
}

function search(label, hint) {
  return html`<label class="audio-search">${label}<input type="search" data-audio-search placeholder="${hint}"></label>`;
}

export function playlistTools(groups) {
  return html`<div class="audio-tools">
    ${search('Find playlists', 'Playlist or song…')}
    <label>Category<select data-audio-category><option value="">All categories</option>
      ${groups.map(group => html`<option value="${group.id}">${group.name}</option>`)}</select></label>
    <label>Sort by<select data-audio-sort>
      <option value="default">Game order</option><option value="name">Name A–Z</option>
      <option value="reverse">Name Z–A</option><option value="count">Most songs</option>
    </select></label>
    <button type="button" class="button secondary music-scope-toggle" data-music-toggle-all aria-label="Expand groups" title="Expand groups">${raw(icon('doubleChevron'))}</button>
    </div><p role="status" data-no-audio hidden>No matching playlists. Try another category or search.</p>`;
}

export function libraryTools(kind) {
  const events = kind === 'events';
  const label = kind === 'effect' ? 'Import Sound Effects' : 'Import Music';
  return html`<header class="audio-tools">
   <h2 class="sr-only">${sections[kind]}</h2>
   ${search(events ? 'Find sound events' : kind === 'effect' ? 'Find sound effects' : 'Find songs', events ? 'Event or sound…' : 'Title or artist…')}
   ${events ? html`<button type="button" class="button secondary" data-show-combo>Foraging Combo</button>` : html`<label class="button secondary music-import" role="button" tabindex="0" aria-label="${label}">${raw(icon('download'))} ${label}<input type="file" data-music-import="${kind}" accept=".mp3,audio/mpeg" multiple hidden></label>`}
 </header><p role="status" data-no-audio hidden>No matches. Try a different search.</p>`;
}

const title = node => node.querySelector('summary :is(h2,h3)').textContent.trim();
const songs = node => node.querySelectorAll('[data-music-track]').length;

function orderPlaylists(panel, order) {
  for (const container of panel.querySelectorAll('.music-playlist-groups,.music-group-playlists')) {
    const items = [...container.children];
    items.forEach((item, index) => (item.dataset.position ??= String(index)));
    items.sort((a, b) => {
      if (order === 'default') return Number(a.dataset.position) - Number(b.dataset.position);
      if (order === 'count' && songs(a) !== songs(b)) return songs(b) - songs(a);
      return (
        title(a).localeCompare(title(b), undefined, { numeric: true, sensitivity: 'base' }) *
        (order === 'reverse' ? -1 : 1)
      );
    });
    container.append(...items);
  }
}

function filterPlaylists(panel, term, category) {
  let matches = 0;
  for (const group of panel.querySelectorAll('[data-music-group]')) {
    const selected = !category || group.dataset.musicGroup === category;
    const categoryMatch = title(group).toLowerCase().includes(term);
    let count = 0;
    for (const playlist of group.querySelectorAll('[data-playlist]')) {
      const match =
        categoryMatch ||
        title(playlist).toLowerCase().includes(term) ||
        [...playlist.querySelectorAll('tbody strong')].some(song => song.textContent.toLowerCase().includes(term));
      playlist.hidden = !match;
      if (match) count++;
    }
    group.hidden = !selected || !count;
    if (group.hidden) continue;
    matches += count;
    group.querySelector('.music-group-count').textContent = count + (count === 1 ? ' playlist' : ' playlists');
    if (term || category) group.open = true;
  }
  return matches;
}

function filterLibrary(panel, term) {
  let matches = 0;
  for (const table of panel.querySelectorAll('.music-library-table')) {
    const rows = table.querySelectorAll('[data-music-track]');
    let count = 0;
    for (const row of rows) {
      row.hidden = ![row.cells[1], row.cells[2]].some(cell => cell.textContent.toLowerCase().includes(term));
      if (!row.hidden) count++;
    }
    matches += count;
    table.closest('.music-table-scroll').hidden = !!term && !count;
    const combo = table.closest('.combo-controls');
    if (combo) {
      combo.hidden = !count;
      if (term && count) combo.querySelector('details').open = true;
    }
  }
  return matches;
}

export function bindAudioViews(
  root,
  signal,
  refreshGroups,
  state = { active: 'playlists', queries: {}, category: '', order: 'default' }
) {
  const tabs = [...root.querySelectorAll('[data-audio-jump]')];
  const panels = [...root.querySelectorAll('[role=tabpanel][data-library-kind]')];
  const category = root.querySelector('[data-audio-category]');
  const sort = root.querySelector('[data-audio-sort]');
  const playlists = category.closest('[role=tabpanel]');
  const options = { signal };
  function filter(panel) {
    const kind = panel.dataset.libraryKind;
    const value = panel.querySelector('[data-audio-search]').value;
    state.queries[kind] = value;
    const term = value.trim().toLowerCase();
    const count = kind === 'playlists' ? filterPlaylists(panel, term, state.category) : filterLibrary(panel, term);
    if (kind === 'playlists') {
      panel.querySelector('[data-music-toggle-all]').disabled = !count;
      refreshGroups();
    }
    panel.querySelector('[data-no-audio]').hidden = !!count || (!term && kind !== 'playlists');
  }
  function activate(key) {
    state.active = key;
    for (const tab of tabs) {
      const active = tab.dataset.audioJump === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.dataset.libraryKind !== key;
  }
  const top = () => window.scrollTo({ top: 0, behavior: 'instant' });
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener(
      'click',
      () => {
        activate(tab.dataset.audioJump);
        top();
      },
      options
    );
    tab.addEventListener(
      'keydown',
      event => {
        const next = {
          ArrowRight: (index + 1) % tabs.length,
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        tabs[next].focus();
        tabs[next].click();
      },
      options
    );
  }
  category.value = state.category;
  sort.value = state.order;
  orderPlaylists(playlists, state.order);
  activate(state.active);
  for (const panel of panels) {
    const input = panel.querySelector('[data-audio-search]');
    input.value = state.queries[panel.dataset.libraryKind] || '';
    filter(panel);
    input.addEventListener(
      'input',
      () => {
        filter(panel);
        top();
      },
      options
    );
  }
  category.addEventListener(
    'change',
    () => {
      state.category = category.value;
      filter(playlists);
      top();
    },
    options
  );
  sort.addEventListener(
    'change',
    () => {
      state.order = sort.value;
      orderPlaylists(playlists, state.order);
      top();
    },
    options
  );
  root.querySelector('[data-show-combo]').addEventListener(
    'click',
    () => {
      const panel = root.querySelector('#audio-events');
      panel.querySelector('[data-audio-search]').value = '';
      filter(panel);
      const combo = panel.querySelector('.combo-controls');
      combo.querySelector('.combo-level').scrollIntoView({ block: 'center' });
      combo.querySelector('input:enabled,summary').focus({ preventScroll: true });
    },
    options
  );
  return state;
}
