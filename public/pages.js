import { currentOffer } from './bond-rules.js';
import { horseColorName } from './horse-colors.js';
export { developerPage as settingsPage } from './developer-settings.js';
import { horseCardRank } from './horse-rank.js';
import { horseFilters } from './horse-filters.js';
import { customHorseFolders } from './horse-folders.js';
import {
  escapeHTML as e,
  number,
  icon,
  card,
  emptyState,
  heading,
  groups,
  collectionInvitation,
  html,
  raw
} from './ui.js';
import { zoneAtmosphere, atmosphereStyle, zoneTags } from './zones.js';
import { inventoryPage } from './inventory.js';

export function wildPage(location, state, locations = [location], catalog) {
  const horses = state.encounters[location.id] || [];
  const atmosphere = location.atmosphere || (location.id === 'hallowhoof' ? 'autumn' : 'forest');
  const atmosphereDefinition = zoneAtmosphere({ ...location, atmosphere }, catalog);
  return `<section class="hero ${['forest', 'autumn', 'moonlit', 'frost'].includes(atmosphere) ? atmosphere : 'atmosphere-custom'}" style="${atmosphereStyle(atmosphereDefinition)}" aria-labelledby="location-title"><div class="hero-content">
  <h1 id="location-title">${e(location.name)}</h1><p>${e(location.description)}</p>
  <div class="hero-bottom">${zoneTags(location, catalog)
    .map(tag => `<span>${e(tag)}</span>`)
    .join('<span class="hero-divider" aria-hidden="true"></span>')}</div>
  </div><span class="hero-mark" aria-hidden="true">✧</span></section>
  <section class="encounters" aria-label="Wild horses">
  <div class="horse-grid">${horses.map(h => card(h, state, 'wild', catalog)).join('')}</div>
  ${horses.length === 0 ? emptyState('No current horses in the area', '', null, null, 'leaf') : ''}
  <div class="wilds-search-row"><span class="wilds-search-ornament" aria-hidden="true">${icon('leaf')}<span>✧</span></span><button class="button primary search-button" data-action="search">${icon('refresh')} Search the Wilds</button><span class="wilds-search-ornament mirror" aria-hidden="true">${icon('leaf')}<span>✧</span></span></div>
  </section>`;
}
export function stablePage(kind, state, catalog, open = ['favorites']) {
  const sold = kind === 'sold';
  const defaultSort = sold ? 'recent' : 'custom';
  const direction = sold ? 'desc' : 'asc';
  const directionLabel = sold ? 'Descending order. Switch to ascending' : 'Custom order. Drag horses to rearrange.';
  return `${sold ? heading('', 'Horse management', 'A complete record of the companions you have sold.') : html`<div class="page-heading stable-heading"><h1>My Horses</h1><span class="muted">${number(state.horses.length)} total</span><button type="button" class="button secondary stable-import" data-action="import-horse" title="Import Horse" aria-label="Import Horse">${raw(icon('download'))}</button></div>`}

  <div class="stable-collection"><div class="collection-toolbar"><div class="stable-search"><label class="zone-field search-field">Search horses<span class="search-input">${icon('search')}<input id="horse-search" type="search" placeholder="Name, species, personality…" aria-label="Search horses"></span></label>${
    sold
      ? ''
      : html`<div class="horse-folder-toolbar">
    <button type="button" class="button secondary" data-music-toggle-all aria-label="Expand groups" title="Expand groups">${raw(icon('doubleChevron'))}</button>
    <button type="button" class="button secondary" data-horse-folder-new aria-label="New folder" title="New folder">${raw(icon('folderPlus'))}</button>
    ${horseFilters(state.horses, catalog)}
  </div>`
  }</div><div class="stable-view-controls"><label class="sort-field stable-grid-control">Grid Size<span class="stable-grid-slider"><input id="horse-grid-size" type="range" min="3" max="6" step="1" value="5" aria-label="Horses per row" aria-valuetext="5 horses per row"><span class="stable-grid-nodes"><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span><output id="horse-grid-value" for="horse-grid-size">5</output></span></span></label><div class="stable-sort-controls"><label class="sort-field">Sort By <select id="horse-sort"${sold ? '' : ' aria-describedby="horse-sort-help"'}><option value="recent"${sold ? ' selected' : ''}>Newest first</option><option value="name">Name</option><option value="species">Species</option><option value="rarity">Rarity</option><option value="custom"${sold ? '' : ' selected'}>Custom</option></select>${sold ? '' : html`<span role="tooltip" id="horse-sort-help">Choose Custom to drag horses into folders or reorder them.</span>`}</label><button type="button" class="icon-button sort-direction" data-action="sort-direction" data-direction="${direction}" aria-label="${directionLabel}" title="${directionLabel}"${sold ? '' : ' hidden disabled'}>${icon('arrow')}</button></div></div></div>
  <div id="collection-grid" class="horse-grid${sold ? '' : ' custom-horse-grid'}">${collectionCards(kind, state, '', defaultSort, catalog, direction, { grouped: !sold, open })}</div></div>
  `;
}
export function collectionCards(
  kind,
  state,
  query = '',
  sort = 'recent',
  catalog,
  direction = ['recent', 'rarity', 'favorites'].includes(sort) ? 'desc' : 'asc',
  { grouped = sort === 'custom' && kind !== 'sold', open, filters = {} } = {}
) {
  query = query.trim();
  const filtering = Boolean(query || Object.keys(filters).length);
  const favorites = kind === 'favorites' || sort === 'favorites' || filters.favorite;
  const horses = (kind === 'sold' ? state.sold : state.horses).filter(
    h =>
      (!favorites || h.favorite) &&
      (!filters.request || currentOffer(state, h.id)) &&
      (!filters.gender || h.gender === filters.gender) &&
      (!filters.species || h.species === filters.species) &&
      (!filters.rarity || horseCardRank(h, catalog).key === filters.rarity) &&
      `${h.name} ${h.species} ${h.personality.name}`.toLowerCase().includes(query.toLowerCase())
  );
  const rarityOrder = { cosmic: 0, 'ultra-rare': 1, rare: 2, uncommon: 3, common: 4, none: 5 };
  horses.sort((a, b) =>
    sort === 'rarity'
      ? rarityOrder[horseCardRank(a, catalog).key] - rarityOrder[horseCardRank(b, catalog).key] ||
        String(a.name || a.species).localeCompare(String(b.name || b.species))
      : sort === 'favorites'
        ? Number(!!b.favorite) - Number(!!a.favorite) || (b.caughtAt || '').localeCompare(a.caughtAt || '')
        : sort === 'recent'
          ? (b.soldAt || b.caughtAt).localeCompare(a.soldAt || a.caughtAt)
          : String(['name', 'custom'].includes(sort) ? a.name || a.species : a[sort]).localeCompare(
              String(['name', 'custom'].includes(sort) ? b.name || b.species : b[sort])
            )
  );
  const defaultDirection = ['recent', 'rarity', 'favorites'].includes(sort) ? 'desc' : 'asc';
  if (direction !== defaultDirection) horses.reverse();
  const invitation =
    kind === 'all' && !state.horses.length && !filtering && !favorites ? String(collectionInvitation(true)) : '';
  if (grouped)
    return invitation + customHorseFolders(state, horses, catalog, { open, filtering, custom: sort === 'custom' });
  if (invitation) return invitation;
  if (kind === 'all' && filtering && !horses.length && sort !== 'favorites')
    return String(
      html`<p class="grid-empty" role="status">No horses match. Try another search or clear the filters.</p>`
    );
  if (favorites && !horses.length)
    return `<div class="grid-empty" role="status"><p>${query ? 'No favorite horses match your search.' : 'No favorite horses yet. Use the heart on a horse card to add one.'}</p></div>`;
  return horses.length
    ? horses.map(h => card(h, state, kind === 'sold' ? 'sold' : 'stable', catalog)).join('')
    : `<div class="grid-empty">${emptyState(query ? 'No hoofprints here' : kind === 'sold' ? 'No goodbyes just yet' : kind === 'favorites' ? 'Keep your favorites close' : 'Catch a horse in the wilds to welcome your first companion.', query ? 'Try a different name, species, or personality.' : kind === 'sold' ? 'Sold horses will remain here with their complete profiles.' : kind === 'favorites' ? 'Use the heart on a collected horse to find it here.' : '', 'wilds/aetherion', 'Visit the wilds')}</div>`;
}
export function libraryPage(kind, catalog) {
  const options = {
    species: ['Species & traits', 'Species-specific appearance lists are managed in the Traits section.'],
    colors: [
      'Colors & palettes',
      'Complete palettes are shown below. Incomplete palettes are preserved but excluded from preview encounters.'
    ],
    mutations: [
      'The mutation codex',
      'Definitions are imported from your references. Mutation rolls and effects are not active in Phase 1.'
    ],
    items: [
      'Inventory & items',
      'The supplied example items and themes are preserved for the next development phases.'
    ],
    locations: [
      'Events & locations',
      'Two explorable preview locations. Event scheduling and custom locations follow in later phases.'
    ]
  };
  const [title, description] = options[kind];
  let content = '';
  if (kind === 'species')
    content = `<div class="library-grid">${catalog.species
      .map(
        s =>
          `<article class="panel definition-card"><div class="definition-icon">${icon('spark')}</div><h3>${e(s.name)}</h3><p>${e(s.event ? s.event + ' event' : s.restriction || 'Non-event species')}</p><span class="badge ${s.traitsComplete ? 'green' : ''}">${s.traitsComplete ? 'Trait list available' : 'Traits awaiting data'}</span>${
            s.traitsComplete
              ? `<details><summary>View traits</summary>${Object.entries(s.traits || catalog.traits[s.name] || {})
                  .map(([type, traits]) => `<h4>${e(type)}</h4><p>${traits.map(e).join(' · ')}</p>`)
                  .join('')}</details>`
              : ''
          }</article>`
      )
      .join('')}</div>`;
  if (kind === 'colors')
    content = `<div class="library-grid">${catalog.palettes
      .filter(p => p.name !== 'Template')
      .map(
        p =>
          `<article class="panel definition-card"><span class="eyebrow">${e(p.group)}</span><h3>${e(p.name)}</h3>${
            p.complete
              ? `<div class="palette-preview">${Object.entries(p.colors)
                  .map(
                    ([name, color]) =>
                      `<div><span style="background:${color}"></span><small>${e(name)}</small><code>${horseColorName(color)}</code></div>`
                  )
                  .join('')}</div>`
              : '<p>Color definitions needed.</p><span class="badge">Incomplete · excluded</span>'
          }</article>`
      )
      .join('')}</div>`;
  if (kind === 'mutations')
    content = `<div class="library-grid">${catalog.mutations.map(m => `<article class="panel definition-card"><span class="eyebrow">${e(m.type)} ${m.weight === null ? '' : '· ' + m.weight + '%'}</span><h3>${e(m.name)}</h3><p>${e(m.description)}</p></article>`).join('')}</div>`;
  if (kind === 'items')
    content = `<div class="panel"><h2>Reference items</h2><ul class="reference-list">${catalog.items.map(i => `<li>${e(i)} <span class="badge">Example only</span></li>`).join('')}</ul><h2>Theme collection</h2><div class="tag-list">${catalog.themes.map(t => `<span class="badge">${e(t)}</span>`).join('')}</div></div>`;
  if (kind === 'locations')
    content = `<div class="library-grid">${catalog.locations.map(l => `<article class="panel definition-card"><span class="eyebrow">${e(l.event || 'EVERGREEN')}</span><h2>${e(l.name)}</h2><p>${e(l.description)}</p><a href="#wilds/${l.id}" class="button secondary">Explore ${icon('arrow')}</a></article>`).join('')}</div>`;
  return `${heading('REFERENCE LIBRARY', title, description)}<div class="inline-note">${icon('book')} Read-only reference library · Visual editing is scheduled for Phase 4.</div>${content}`;
}
export function savesPage(state) {
  return String(html`<div class="page-heading"><h1>Save Management</h1></div>
  <section class="panel save-overview">
    <div class="panel-heading">${raw(icon('book'))}<div><h2>Current save</h2>
    <p>Gallorin saves automatically after each successful action.</p></div></div>
    <dl class="save-details">
      <div><dt>Last saved</dt><dd>${new Date(state.savedAt).toLocaleString()}</dd></div>
      <div><dt>Companions</dt><dd>${number(state.horses.length)}</dd></div>
      <div><dt>Sold</dt><dd>${number(state.sold.length)}</dd></div>
      <div><dt>Gold</dt><dd>${number(state.gold)}</dd></div>
    </dl>
    <div class="save-path"><span>Player save · <code>data/player/save.json</code></span>
    ${globalThis.window?.desktopMenu?.openLocalSave ? html`<button class="button secondary compact-action" data-action="open-local-save">Open save folder</button>` : ''}</div>
  </section>
  <div class="save-actions">
    <section class="panel"><h2>Local backup</h2>
    <p>Keep a dated copy of your player save in <code>data/backups/</code> on this computer.</p>
    <button class="button primary" data-action="backup">${raw(icon('book'))} Create backup</button></section>
    <section class="panel"><h2>Export to JSON</h2>
    <p>Download your player save, catalog and game defaults together in one file.</p>
    <a class="button secondary" href="/api/export" download>${raw(icon('download'))} Export JSON</a></section>
  </div>
  <p class="save-note">Backups and exports exclude audio files. Keep a separate copy of your imported MP3s.</p>`);
}
export function plannedPage(route, state) {
  if (route.startsWith('inventory/')) return inventoryPage(route, state);
  const title = routeTitle(route);
  const status = title === 'Gallorin' ? 'Choose a destination from the sidebar.' : 'This feature is not available yet.';
  return String(html`<div class="empty-state">
    <h1>${title === 'Gallorin' ? 'Page unavailable' : title}</h1><p>${status}</p>
    <a class="button secondary" href="#wilds/aetherion">Back to the Wilds ${raw(icon('arrow'))}</a>
  </div>`);
}
export const routeTitle = (route, locations = []) =>
  (['dev/activities', 'dev/town', 'dev/economy'].includes(route) && 'Workspace') ||
  (route === 'dev/profile' && 'My Profile') ||
  locations.find(l => route === `wilds/${l.id}`)?.name ||
  groups.flatMap(g => g.items).find(([path]) => path === route)?.[1] ||
  'Gallorin';
