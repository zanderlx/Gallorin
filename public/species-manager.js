import { compendiumSort } from './compendium-sort.js';
import { html, raw, icon } from './ui.js';
import { draftDefinition } from './definitions.js';
import { traitsEditorPage } from './traits-editor.js';
import { locationsFor } from './zones.js';
import { zoneCreatures, defaultSpawnSettings, rarityTier } from './spawn-config.js';
import { formBaseline, formSignature } from './form-state.js';
import { raritySettings } from './rarity-settings.js';
import { speciesPaletteNames } from './species-palette-rules.js';
import { speciesFilters } from './species-browser.js';
import { speciesPalettesPanel } from './species-palettes.js';

export function speciesDeleteConfirmation(name) {
  return html`<div class="dialog-top"><h2 id="confirm-title">Delete ${name}</h2></div><p class="delete-warning">Are you sure you want to delete this species?</p><div class="form-actions"><button class="button secondary" data-action="cancel-delete" autofocus>Cancel</button><button class="button danger" data-action="confirm-delete">Delete Species</button></div>`;
}

const speciesRarities = [
  [4, 'Common'],
  [3, 'Uncommon'],
  [2, 'Rare'],
  [1, 'Ultra Rare'],
  [0, 'Cosmic']
];
const rarityName = species => speciesRarities.find(([tier]) => tier === rarityTier(species))?.[1] || 'Common';
const listTitleCase = value =>
  value.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase());

const traitCount = entry =>
  entry.count ?? Object.values(entry.traits || {}).reduce((sum, values) => sum + values.length, 0);
export function sortSpeciesEntries(entries, sort = 'name', direction = 'asc') {
  const rank = species => speciesRarities.findIndex(([tier]) => tier === rarityTier(species));
  return [...entries].sort(
    (a, b) =>
      ((sort === 'rarity'
        ? rank(a) - rank(b)
        : sort === 'traits'
          ? traitCount(a) - traitCount(b)
          : sort === 'group'
            ? (a.event || '').localeCompare(b.event || '')
            : 0) || a.name.localeCompare(b.name)) * (direction === 'desc' ? -1 : 1)
  );
}

export function updateSpeciesSort(root) {
  const list = root.querySelector('.species-manager .definition-list');
  const sort = root.querySelector('#species-sort')?.value || 'name';
  const direction = root.querySelector('[data-action="species-sort-direction"]')?.value || 'asc';
  if (!list) return;
  const entries = [...list.querySelectorAll('.definition-list-item')].map(element => ({
    element,
    name: element.dataset.name,
    event: element.dataset.group,
    count: Number(element.dataset.count),
    rarityTier: Number(element.dataset.rarityTier)
  }));
  list.replaceChildren(...sortSpeciesEntries(entries, sort, direction).map(entry => entry.element));
}

export function speciesSpawnRows(species, catalog, state) {
  return locationsFor(catalog, state).flatMap(zone => {
    const creatures = zoneCreatures(zone, catalog, catalog.spawning || defaultSpawnSettings);
    const creature = creatures.find(c => c.speciesId === species.id);
    if (!creature) return [];
    const tickets = Math.abs(creature.weight);
    const total = creatures.reduce((sum, c) => sum + Math.abs(c.weight), 0);
    return [
      {
        zone,
        weight: creature.weight,
        chance: total ? (tickets / total) * 100 : 0,
        status: !zone.enabled ? 'Zone closed' : !tickets ? 'Disabled (zero weight)' : 'Active'
      }
    ];
  });
}

function spawningPanel(species, catalog, state) {
  const rows = speciesSpawnRows(species, catalog, state);
  const available = locationsFor(catalog, state).filter(z => !rows.some(r => r.zone.id === z.id));
  return html`<section class="panel"><h2>${species.name} · Zones</h2>
  ${rows.length ? html`<table class="species-spawns"><thead><tr><th>Zone</th><th>Weight</th><th>Chance</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(({ zone, weight, chance, status }) => html`<tr><td>${zone.name}</td><td>${weight}</td><td>${Number(chance.toFixed(2))}%</td><td>${status}</td><td><button type="button" class="button secondary compact-action" data-action="species-open-zone" data-id="${zone.id}" aria-label="Edit ${zone.name}">Edit</button></td></tr>`)}</tbody></table>` : html`<div class="species-zones-empty"><p>This species is not assigned to any zone.</p></div>`}
  ${available.length ? html`<div class="species-assign"><label class="zone-field">Zone<select id="species-zone">${available.map(z => html`<option value="${z.id}">${z.name}</option>`)}</select></label><button type="button" class="button secondary" data-action="species-assign">Assign to Zone</button></div>` : !rows.length ? html`<a class="button secondary" href="#dev/locations">Manage Zones</a>` : ''}</section>`;
}

function overviewForm(species, catalog) {
  const current = !!species.id;
  const groups = [
    ...new Set(
      [
        'Alien',
        'Carnival',
        'Christmas',
        'Easter',
        'Halloween',
        'Medieval',
        'Royal',
        'Valentine',
        ...catalog.species.map(s => s.event),
        species.event
      ].filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b));
  return html`<form id="definition-form" class="panel" data-kind="species" data-id="${species.id || ''}">
    ${current ? '' : html`<h2>Create a species</h2>`}
    <div class="species-identity-fields">
    <label class="zone-field">Name<input name="name" value="${species.name}" maxlength="80" required></label>
    <label class="zone-field">Rarity<select name="rarityTier">${speciesRarities.map(
      ([tier, label]) =>
        html`<option value="${tier}" ${Number(species.rarityTier ?? 4) === tier ? html`selected` : ''}>${label}</option>`
    )}</select></label>
    <label class="zone-field">Group<select name="event"><option value="" ${!species.event ? html`selected` : ''}>None</option>${groups.map(group => html`<option value="${group}" ${species.event === group ? html`selected` : ''}>${group}</option>`)}</select></label>
    </div>
    <label class="zone-field">Description<textarea name="description" maxlength="4000" rows="2">${species.description || ''}</textarea></label>
    ${!current && species.palettePool ? html`<input type="hidden" name="palettePool" value="${JSON.stringify(species.palettePool)}">` : ''}
    <input type="hidden" name="systemId" value="${species.systemId || ''}">
    <input type="hidden" name="traits" value="${JSON.stringify(species.traits || {})}">
    <input type="hidden" name="attributes" value="${JSON.stringify(species.attributes || {})}">
    <input type="hidden" name="restriction" value="${species.restriction || ''}">
    <p id="definition-status" class="form-status" role="status"></p>
    <div class="form-actions"><button class="button primary" type="submit">Save Changes</button><button class="button secondary" type="reset">Cancel changes</button>
    </div>
  </form>`;
}

export function speciesManagerPage(catalog, state, draft, tab = 'overview', sort = 'rarity', direction = 'asc') {
  const zones = locationsFor(catalog, state);
  const assignments = new Map(catalog.species.map(s => [s.id, []]));
  for (const zone of zones)
    for (const creature of zoneCreatures(zone, catalog, catalog.spawning || defaultSpawnSettings))
      assignments.get(creature.speciesId)?.push(zone.id);
  const appearance = raritySettings(catalog);
  const rarityColor = entry => appearance.colors[rarityName(entry).toLowerCase().replaceAll(' ', '-')] || 'transparent';
  const entries = sortSpeciesEntries(catalog.species, sort, direction);
  const species = draft || entries[0] || draftDefinition('species');
  const palettes = catalog.palettes || [];
  if (!species.id || !['overview', 'traits', 'palettes', 'zones'].includes(tab)) tab = 'overview';
  return String(html`<div class="species-manager" data-species-id="${species.id || ''}" data-species-tab="${tab}"><div class="definitions-header eye-manager-header"><h1 class="manager-heading">Species</h1><button type="button" class="button secondary species-switch" aria-controls="species-browser" aria-expanded="false">Browse Species</button><button type="button" class="button primary" data-action="new-definition" data-kind="species">${raw(icon('spark'))} Create Species</button></div>
<div class="species-workbench"><div class="species-list-column" id="species-browser"><div class="species-list-controls"><label class="zone-field">Search<input id="definition-search" type="search" placeholder="Search species…"></label>
    ${speciesFilters(catalog, zones, speciesRarities)}${compendiumSort(
      'species',
      [
        ['rarity', 'Rarity'],
        ['name', 'Name'],
        ['traits', 'Trait count'],
        ['group', 'Group']
      ],
      sort,
      direction
    )}</div>
    <section class="panel library-list-panel"><div class="species-match" hidden><span role="status"></span><button class="text-button" type="button">Clear</button></div><div class="definition-list">${entries.map(
      s => {
        const count = traitCount(s);
        return html`<button class="definition-list-item ${s.id === species.id ? 'selected' : ''}" data-action="edit-definition" data-kind="species" data-id="${s.id}" data-name="${s.name}" data-rarity-tier="${rarityTier(s)}" aria-current="${s.id === species.id}" data-group="${s.event || ''}" data-count="${count}" data-zones="${JSON.stringify(assignments.get(s.id))}" data-palettes="${speciesPaletteNames(s, { palettes }).length}" data-search="${`${s.name} ${rarityName(s)} ${s.event || ''}`.toLowerCase()}"><strong>${listTitleCase(s.name)}</strong><small><span class="species-rarity" style="--rarity-color:${rarityColor(s)}">${listTitleCase(rarityName(s))}</span> · ${count} ${count === 1 ? 'trait' : 'traits'}</small></button>`;
      }
    )}</div><p id="definition-no-results" ${entries.length ? html`hidden` : ''}>${entries.length ? 'No matching species.' : 'No species yet.'}</p></section></div>
    <section class="species-detail"><div class="species-detail-heading"><div class="species-tabs" role="tablist" aria-label="Species details">${[
      ['overview', 'Overview'],
      ['traits', 'Traits'],
      ['palettes', 'Palettes'],
      ['zones', 'Zones']
    ].map(
      ([key, label]) =>
        html`<button type="button" role="tab" id="species-tab-${key}" tabindex="${key === tab ? 0 : -1}" aria-selected="${key === tab}" aria-controls="species-tab-panel" data-action="species-tab" data-tab="${key}" ${!species.id && key !== 'overview' ? html`disabled` : ''}>${label}</button>`
    )}</div>
    ${
      species.id
        ? html`<button type="button" class="icon-button" popovertarget="species-actions" aria-label="Species actions" title="Species actions">${raw(icon('more'))}</button>
<div id="species-actions" popover class="panel"><button type="button" class="button secondary" data-action="duplicate-definition" data-kind="species" data-id="${species.id}">Duplicate Species</button>
<button class="text-button compact-action" type="button" data-action="delete-definition" data-kind="species" data-id="${species.id}">Delete Species</button></div>`
        : ''
    }</div>
    <div id="species-tab-panel" role="tabpanel" aria-labelledby="species-tab-${tab}">${!species.id ? html`<p>Save this species to manage traits, palettes and zones.</p>` : ''}${tab === 'traits' ? raw(traitsEditorPage(catalog, species.id, true)) : tab === 'palettes' ? speciesPalettesPanel(species, catalog) : tab === 'zones' ? spawningPanel(species, catalog, state) : overviewForm(species, catalog)}</div></section></div></div>`);
}

export function syncSpeciesControls(root) {
  const manager = root.querySelector('.species-manager');
  if (!manager) return;
  const dirty = [...manager.querySelectorAll('form')].some(
    form => formBaseline(form) !== undefined && formSignature(form) !== formBaseline(form)
  );
  for (const button of manager.querySelectorAll(
    '.definition-list-item, #species-actions button, [popovertarget="species-actions"], [data-action="species-tab"], [data-action="new-definition"]'
  ))
    button.disabled = dirty || (!manager.dataset.speciesId && button.dataset.tab && button.dataset.tab !== 'overview');
}
