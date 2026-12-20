import { traitsEditorPage } from '../public/traits-editor.js';
import { raritiesManagerPage } from '../public/rarities-manager.js';
import { defaultRaritySettings } from '../public/rarity-settings.js';

import { horseTraits } from '../public/horse-traits.js';

test('Horse traits separate essentials from all thirteen optional traits', () => {
  const horse = {
    eye: { name: 'Amber', colors: ['#112233'] },
    traits: {
      Mane: ['Long'],
      Tail: ['Flowing'],
      Pattern: ['A', 'B', 'C', 'D'],
      Paint: ['E', 'F'],
      Cosmetic: ['G', 'H', 'I', 'J'],
      Keratin: ['K'],
      Ears: ['L'],
      Whiskers: ['M']
    }
  };
  const html = horseTraits(horse);
  assert.match(html, /horse-trait-essentials/);
  assert.equal((html.match(/class="horse-trait-group"/g) || []).length, 6);
  assert.match(html, />4\/4</);
  assert.match(html, />2\/2</);
  assert.equal((html.match(/class="horse-trait-tag"/g) || []).length, 15);
  assert.match(html, /horse-eye-swatch/);
});
import {
  eyesManagerPage,
  filterEyes,
  eyeResults,
  eyeIndividualChance,
  randomEyeDraft
} from '../public/eyes-manager.js';

test('individual eye percentages use all colors in the rarity', () => {
  const eyes = [{ rarity: 'Common' }, { rarity: 'Common' }, { rarity: 'Rare' }];
  assert.equal(eyeIndividualChance(eyes[0], eyes), ' · 30%');
  assert.equal(eyeIndividualChance(eyes[2], eyes), ' · 5%');
  assert.equal(eyeIndividualChance({ rarity: 'Custom' }, eyes), '');
});
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEncounters } from '../src/encounters.js';
import {
  wildPage,
  stablePage,
  collectionCards,
  settingsPage,
  economySettingsPage,
  savesPage,
  plannedPage
} from '../public/pages.js';
import { profileContent } from '../public/profile.js';
import { groups, sidebar, navigationSection } from '../public/ui.js';
import { locationsFor, newZoneDraft, randomZone, validateZone } from '../public/zones.js';
import { zoneEditorPage, zoneEditorForm } from '../public/zone-editor.js';
import { normalizeCatalog, definitionKinds } from '../public/definitions.js';
import { libraryEditorPage, editorRoutes } from '../public/library-editor.js';
import { keeperPage, avatarSVG } from '../public/keeper.js';
import { card } from '../public/ui.js';
import { saleHistory } from '../public/economy.js';

const catalog = normalizeCatalog(
  JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url), 'utf8'))
);
const settings = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url), 'utf8'));
const horses = createEncounters(catalog, 'aetherion', 3, 0, undefined, () => 0.5);
const state = {
  settings,
  horses: [],
  sold: [],
  gold: 0,
  encounters: { aetherion: horses },
  transactions: [],
  savedAt: new Date().toISOString()
};
test('zone tags render as safe text without icons and can be removed', () => {
  const location = {
    ...catalog.locations[0],
    tags: ['The evergreen realm', 'Free exploration', '<script>Quiet</script>']
  };
  const html = wildPage(location, state);
  const tags = html.match(/<div class="hero-bottom">(.*?)<\/div>/s)[1];
  assert.match(tags, /The evergreen realm/);
  assert.match(tags, /Free exploration/);
  assert.match(tags, /&lt;script&gt;Quiet&lt;\/script&gt;/);
  assert.doesNotMatch(tags, /<svg|<script/);
  assert.match(wildPage({ ...location, tags: [] }, state), /<div class="hero-bottom"><\/div>/);
  const editor = String(zoneEditorForm(catalog, newZoneDraft()));
  const landing = zoneEditorPage(catalog, state);
  assert.match(editor, /name="tags"/);
  assert.doesNotMatch(editor, /ORIGINAL REALM|YOUR CREATION|YOUR NEXT ADVENTURE|Randomize fills in a draft/);
  assert.doesNotMatch(editor, /name="subtitle"|Short tagline|Open for exploration/);
  assert.doesNotMatch(editor, /name="event"/);
  assert.match(editor, /<span>Show this zone in the Wilds navigation\.<\/span>/);
  assert.doesNotMatch(landing, /data-action="delete-zone"/);
  assert.doesNotMatch(editor, /data-action="delete-zone"/);
  assert.match(String(zoneEditorForm(catalog, locationsFor(catalog, state)[0])), /data-action="delete-zone"/);
  assert.match(landing, />Zones<\/h1>/);
  assert.doesNotMatch(landing, /id="zone-form"|id="definition-form"|zone-atmospheres/);
  assert.match(landing, /hero zone-preview/);
  assert.doesNotMatch(
    editor,
    /THE KEEPER’S WORLDBUILDER|Make room for a little wonder|Places to get a little lost|Let curiosity lead/
  );
  assert.equal((landing.match(/class="panel zone-card"/g) || []).length, locationsFor(catalog, state).length);
  assert.match(editor, /The evergreen realm\nFree exploration/);
});
test('Wilds pages begin with the zone banner without duplicate zone tabs', () => {
  const zone = { ...newZoneDraft(), id: 'dreamwhisper', name: 'Dreamwhisper Haven', custom: true, event: 'Event' };
  const populated = { ...state, customLocations: [zone] };
  const locations = locationsFor(catalog, populated);
  const page = wildPage(locations[0], populated, locations, catalog);
  assert.match(page, /^<section class="hero /);
  assert.doesNotMatch(page, /location-tabs|href="#wilds\/dreamwhisper"/);
  assert.doesNotMatch(page, /zone-event-label/);
});
test('wild horses have no export control; owned profiles export without release', () => {
  assert.doesNotMatch(profileContent(horses[0], state), /data-action="delete-horse"/);
  const owned = profileContent(horses[0], { ...state, horses: [horses[0]] });
  assert.match(owned, /data-action="export-horse"/);
  assert.doesNotMatch(owned, /Release Horse|data-action="delete-horse"/);
  assert.doesNotMatch(owned, /Delete Horse/);
  assert.match(owned, /data-action="rename-horse"/);
  assert.match(owned, /horse-notes-form/);
  assert.doesNotMatch(owned, /horse-description-form/);
  assert.match(owned, /class="horse-text-display"[^>]*data-form="horse-notes-form"/);
  assert.match(owned, /<form hidden id="horse-notes-form"/);
  const notesForm = owned.match(/<form hidden id="horse-notes-form"[\s\S]*?<\/form>/)[0];
  assert.doesNotMatch(notesForm, /<button|Save Notes|Cancel Changes/);
  assert.doesNotMatch(owned, />Description<\/h3>/);
  assert.match(profileContent(horses[0], state), /horse-wild-description/);
  assert.doesNotMatch(owned, />Personality Description<\/h3>/);
  assert.ok(owned.indexOf('horse-notes-form') < owned.indexOf('profile-lower'));
  assert.ok(owned.indexOf('Eye Color') < owned.indexOf('>Mane</dt>'));
  assert.doesNotMatch(owned, /personality-note|Horse notes|Horse ID/);
  assert.doesNotMatch(profileContent(horses[0], state), /horse-notes-form|data-action="sell"/);
  assert.match(owned, /data-action="sell"/);
  assert.doesNotMatch(owned, /rename-form|Give your companion a name/);
  assert.doesNotMatch(profileContent(horses[0], state), /data-action="rename-horse"/);
});
test('horse profiles ignore legacy edit mode and keep notes escaped', () => {
  const horse = { ...horses[0], caughtAt: new Date().toISOString(), notes: '</textarea><script>bad</script>' };
  const html = profileContent(horse, { ...state, horses: [horse], settings: { ...settings, developerEditMode: true } });
  assert.doesNotMatch(html, /data-action="(?:edit-horse-field|add-skill-xp)"/);
  assert.match(html, /&lt;\/textarea&gt;&lt;script&gt;/);
});
test('horse previews and details expose edit targets and the simplified nine-color layout', () => {
  const horse = {
    ...horses[0],
    birthday: '2010-01-01',
    caughtAt: new Date(2020, 1, 29, 12).toISOString(),
    palette: { ...horses[0].palette, name: 'HiddenPaletteName' }
  };
  const html = profileContent(horse, state);
  assert.match(html, /id="profile-title"/);
  assert.match(html, /02-29-2020/);
  assert.doesNotMatch(html, /HiddenPaletteName|>Return |IN YOUR CARE|A WILD ACQUAINTANCE/);
  assert.ok(html.indexOf('Eye Color') > html.indexOf('<h3>Traits</h3>'));
  assert.doesNotMatch(html, /profile-id-footer|Horse ID/);
  const preview = card(horse, state, 'stable');
  assert.equal((preview.match(/--swatch:/g) || []).length, 0);
  assert.doesNotMatch(preview, /horse-meta|palette-line|card-actions|View horse|data-action="catch"/);
  assert.doesNotMatch(preview, /HiddenPaletteName|A NEW ACQUAINTANCE|In your care/);
  const wild = wildPage(catalog.locations[0], state);
  assert.doesNotMatch(wild, /encounters.count|A CHANCE ENCOUNTER|wandered into the clearing/);
  assert.doesNotMatch(
    wild,
    /field-note|stable-shortcut|encounter-title|encounters.title|Foundation preview|Curated sample encounters/
  );
  assert.ok(wild.indexOf('wilds-search-row') > wild.indexOf('horse-grid'));
  assert.match(wild, /Search the Wilds/);
  assert.equal((wild.match(/class="wilds-search-ornament[^"]*" aria-hidden="true"/g) || []).length, 2);
});
test('every navigation destination renders content without undefined values', () => {
  for (const [route] of groups.flatMap(group => group.items)) {
    const [section, page] = route.split('/');
    const html =
      section === 'wilds'
        ? wildPage(
            catalog.locations.find(l => l.id === page),
            state
          )
        : route === 'stable/breeding'
          ? plannedPage(route, state)
          : section === 'stable'
            ? stablePage(page, state)
            : ['dev/settings', 'dev/economy'].includes(route)
              ? route === 'dev/economy'
                ? economySettingsPage(state)
                : settingsPage(state)
              : route === 'dev/saves'
                ? savesPage(state)
                : route === 'dev/profile'
                  ? keeperPage(state)
                  : route === 'dev/locations'
                    ? zoneEditorPage(catalog, state)
                    : section === 'dev' && Object.hasOwn(editorRoutes, page)
                      ? libraryEditorPage(editorRoutes[page], catalog, state)
                      : plannedPage(route, state);
    assert.match(html, /<h1/, route);
    assert.doesNotMatch(html, /undefined|NaN/, route);
  }
});
test('navigation groups preserve requested orders and profile content safely renders user text', () => {
  assert.deepEqual(
    groups.find(g => g.title === 'Stables').items.map(item => item[1]),
    ['My Horses', 'Breeding']
  );
  assert.equal(
    groups.some(g => g.title === 'Breeding'),
    false
  );
  const inventory = groups.find(g => g.title === 'Inventory');
  assert.deepEqual(
    inventory.items.map(item => item[1]),
    ['All', 'Gear', 'Food', 'Potions', 'Materials', 'Equipment', 'Pets']
  );
  const inventoryHTML = sidebar('inventory/all', state, new Set(['Inventory']), catalog);
  assert.doesNotMatch(inventoryHTML, /data-group="Inventory"/);
  assert.match(inventoryHTML, /class="nav-section-link" href="#inventory\/all" aria-current="location"/);
  assert.equal([...inventoryHTML.matchAll(/href="#inventory\//g)].length, 1);
  for (const [route] of inventory.items) {
    const page = plannedPage(route, state);
    assert.match(page, /<h1[^>]*>Inventory<\/h1>/);
    assert.deepEqual(
      [...page.matchAll(/href="#inventory\/([^"]+)"/g)].map(match => match[1]),
      ['all', 'gear', 'food', 'potions', 'materials', 'equipment', 'pets']
    );
    assert.match(page, new RegExp(`href="#${route}" aria-current="page"`));
    assert.equal((page.match(/aria-current="page"/g) || []).length, 1);
  }
  for (const group of groups.filter(g => !['Stables', 'Inventory'].includes(g.title)))
    assert.deepEqual(
      group.items.map(item => item[1]),
      group.items.map(item => item[1]).sort((a, b) => a.localeCompare(b))
    );
  const html = keeperPage({
    ...state,
    keeper: { name: '<Keeper>', about: '</textarea><script>bad</script>', avatarSeed: 27 }
  });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;Keeper&gt;/);
  assert.doesNotMatch(html, /generate-avatar|Generate Avatar/);
  assert.match(html, /Rose avatar/);
  assert.notEqual(avatarSVG(11), avatarSVG(27));
  assert.equal(avatarSVG(11), avatarSVG(11));
});
test('editor guidance is page-specific and the logo inherits theme colors', () => {
  const appearance = libraryEditorPage('siteThemes', catalog, state);
  assert.doesNotMatch(appearance, /Existing horses keep|Horse coat colors/);
  assert.match(appearance, /apply it throughout the app/);
  assert.doesNotMatch(appearance, /theme-mode|color:(light|dark):|name="scheme"/);
  assert.doesNotMatch(
    appearance,
    /data-color-hex=|data-action="edit-definition" data-kind="siteThemes" data-id="default"/
  );
  assert.match(appearance, /data-action="duplicate-definition" data-kind="siteThemes" data-id="default"/);
  const editor = libraryEditorPage(
    'siteThemes',
    catalog,
    state,
    catalog.siteThemes.find(theme => theme.id !== 'default')
  );
  assert.equal((editor.match(/data-color-hex=/g) || []).length, 11);
  assert.doesNotMatch(editor, /theme-mode|color:(light|dark):|name="scheme"/);
  const atmosphere = libraryEditorPage('atmospheres', catalog, state);
  assert.match(atmosphere, /zone editor to apply/);
  const nav = sidebar('dev/appearance', state, new Set(), catalog);
  assert.match(nav, /href="#wilds\/aetherion" class="icon-button sidebar-home"/);
  assert.doesNotMatch(nav, /brand-logo|brand-title|CHRONICLE|sidebar-foot/);
});
test('developer settings expose separate encounter, economy, and zone destinations', () => {
  const developer = groups.find(group => group.title === 'Developer Settings');
  assert.deepEqual(
    new Map(developer.items),
    new Map([
      ['dev/activities', 'Activities Settings'],
      ['dev/settings', 'Encounter & Stable Settings'],
      ['dev/economy', 'Economy Settings'],
      ['dev/town', 'Garden & General Store'],
      ['dev/zone-settings', 'Zone Settings']
    ])
  );
  assert.equal(groups.flatMap(group => group.items).filter(([path]) => path === 'dev/locations').length, 1);
  const visible = { ...state, settings: { ...settings, developerSettingsVisible: true } };
  for (const [route, label] of developer.items) {
    const nav = sidebar(route, visible, new Set(['Developer Settings']), catalog);
    assert.ok(nav.includes(`href="#${route}" aria-current="page"`));
    assert.ok(nav.includes(label.replace('&', '&amp;')));
  }
  const compendium = groups.find(group => group.title === 'Compendium');
  assert.ok(compendium.items.some(([route, label]) => route === 'dev/locations' && label === 'Zones'));
  const pending = plannedPage('dev/zone-settings', state);
  assert.match(pending, />Zone Settings<\/h1>/);
  assert.match(pending, /Pending/);
  assert.match(pending, /Zone overrides/);
  assert.doesNotMatch(pending, /new-zone|edit-zone|<form/);
  const hidden = sidebar('wilds/aetherion', state, new Set(), catalog);
  for (const [route] of developer.items) assert.ok(!hidden.includes(`href="#${route}"`));
  assert.ok(hidden.includes('href="#dev/locations"'));
});

test('encounter and economy pages keep their forms and controls separate', () => {
  const game = settingsPage(state);
  for (const field of ['horsesPerSearch', 'stableCapacity', 'ignoreStableLimit'])
    assert.ok(game.includes(`name="${field}"`));
  assert.match(game, />Encounter &amp; Stable Settings<\/h1>/);
  assert.doesNotMatch(game, /economy-form|Sale History|name="gold"|name="sellingPrice"/);
  const economy = economySettingsPage(state);
  assert.match(economy, />Economy Settings<\/h1>/);
  assert.match(economy, /id="economy-form"/);
  for (const field of ['gold', 'sellingPrice']) assert.ok(economy.includes(`name="${field}"`));
  assert.match(economy, /Sale History<\/h2>/);
  assert.match(economy, /No sales yet/);
  assert.match(economy, /Horse Sale Settings/);
  assert.match(economy, /Item Sale Settings/);
  assert.doesNotMatch(economy, /id="settings-form"|horsesPerSearch|stableCapacity/);
  const saves = savesPage(state);
  assert.match(saves, /Create backup/);
  assert.match(saves, /Export JSON/);
  assert.match(saves, /href="\/api\/export" download/);
  assert.match(saves, /exclude audio files/);
});

test('dev settings omit retired pages and economy exposes the actual gold balance', () => {
  assert.doesNotMatch(settingsPage(state), /toggle-copy-mode/);
  assert.doesNotMatch(economySettingsPage(state), /toggle-copy-mode/);
  assert.doesNotMatch(
    sidebar(
      'dev/settings',
      { ...state, settings: { ...settings, developerSettingsVisible: true } },
      new Set(),
      catalog
    ),
    /Edit Mode|Remaining Features|dev\/(?:edit-mode|roadmap)/
  );
  assert.match(economySettingsPage({ ...state, gold: 12345 }), /name="gold"[^>]+value="12345"/);
});
test('wild view has three inspectable illustrations without preview captions', () => {
  const html = wildPage(catalog.locations[0], state);
  assert.equal((html.match(/class="horse-card"/g) || []).length, 3);
  assert.doesNotMatch(html, /not final spawn odds/);
  assert.doesNotMatch(html, /ILLUSTRATIVE PLACEHOLDER/);
  assert.equal((html.match(/class="horse-card-open"/g) || []).length, 3);
});

test('simplified horse previews place gender before name and keep taming in the profile', () => {
  for (const gender of ['Male', 'Female']) {
    const horse = { ...horses[0], name: 'Willow', gender };
    const preview = card(horse, state, 'wild');
    assert.match(preview, new RegExp(`gender-${gender.toLowerCase()}`));
    assert.ok(preview.indexOf('class="gender ') < preview.indexOf('<h3>'));
    assert.doesNotMatch(preview, /horse-meta|palette-line|card-actions|art-caption|eyebrow/);
    const profile = profileContent(horse, state);
    assert.match(profile, /data-method="lasso"[^>]*disabled/);
    assert.match(profile, /data-method="apples"[^>]*disabled/);
    assert.match(profile, /Tame with 1 lasso/);
    assert.match(profile, /Tame with 3 apples/);
    const free = profileContent(horse, {
      ...state,
      settings: { ...state.settings, lassoTamingEnabled: false, appleTamingEnabled: false }
    });
    assert.match(free, /data-method="free"[^>]*>.* Tame<\/button>/);
    assert.doesNotMatch(free, /Tame with/);
  }
});
test('horse profile escapes names and preserves source traits and all nine color regions', () => {
  const horse = { ...horses[0], name: '<img src=x onerror=alert(1)>', caughtAt: new Date().toISOString() };
  const html = profileContent(horse, { ...state, horses: [horse] });
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /Mane/);
  assert.match(html, /Tail/);
  assert.match(html, /Eye Color/);
  for (const values of Object.values(horse.traits)) for (const value of values) assert.ok(html.includes(value));
  for (const region of Object.keys(horse.palette.colors)) assert.ok(html.includes(region));
});
test('collection search, sorting and favorites work with complete saved records', () => {
  const collected = horses.map((h, i) => ({
    ...h,
    name: ['Willow', 'Ash', 'Moss'][i],
    favorite: i === 1,
    caughtAt: new Date().toISOString()
  }));
  const populated = { ...state, horses: collected };
  const filtered = collectionCards('all', populated, 'willow');
  assert.match(filtered, /Willow/);
  assert.doesNotMatch(filtered, /<h3><button[^>]*>Ash</);
  const favorites = collectionCards('favorites', populated);
  assert.equal((favorites.match(/class="horse-card"/g) || []).length, 1);
  const favoriteSorted = collectionCards('all', populated, '', 'favorites');
  assert.equal((favoriteSorted.match(/class="horse-card"/g) || []).length, 1);
  assert.match(favoriteSorted, />Ash</);
  assert.doesNotMatch(favoriteSorted, />Willow<|>Moss</);
  const none = collectionCards(
    'all',
    { ...populated, horses: collected.map(h => ({ ...h, favorite: false })) },
    '',
    'favorites'
  );
  assert.doesNotMatch(none, /class="horse-card"/);
  assert.match(none, /No favorite horses yet/);
  assert.match(collectionCards('all', populated, 'Willow', 'favorites'), /No favorite horses match your search/);
  assert.match(card(collected[1], populated, 'stable'), /aria-pressed="true"/);
  assert.doesNotMatch(profileContent(collected[1], populated), /data-action="favorite"/);
  const page = stablePage('all', populated);
  assert.match(page, />My Horses<\/h1><span class="muted">3 total<\/span>/);
  assert.match(stablePage('all', { ...state, horses: [] }), />0 total<\/span>/);
  assert.match(sidebar('stable/all', populated, new Set(['Stables']), catalog), />My Horses<\/span><\/a>/);
  assert.match(page, /data-action="import-horse"/);
  assert.ok(page.indexOf('data-action="import-horse"') < page.indexOf('collection-toolbar'));
  assert.match(page, /id="horse-grid-size"/);
  assert.match(page, /type="range" min="3" max="6" step="1" value="5"/);
  assert.match(page, /title="Import Horse" aria-label="Import Horse">\s*<svg/);
  assert.match(page, /<option value="custom" selected>Custom<\/option>/);
  assert.doesNotMatch(
    page,
    /A place to call home|A growing collection|Explore the wilds|YOUR SANCTUARY|value="birthday"/
  );
  assert.doesNotMatch(card(collected[0], populated), /picture-badge|Preview encounter/);
  const sorted = collectionCards('all', populated, '', 'name');
  assert.ok(sorted.indexOf('>Ash<') < sorted.indexOf('>Willow<'));
  const descending = collectionCards('all', populated, '', 'name', undefined, 'desc');
  assert.ok(descending.indexOf('>Willow<') < descending.indexOf('>Ash<'));
  assert.match(page, /Sort By/);
  assert.match(page, /data-action="sort-direction" data-direction="asc"/);
});
test('breadcrumb sections match sidebar group names and icons for every route', () => {
  for (const group of groups)
    for (const [route] of group.items) {
      assert.equal(navigationSection(route).title, group.title);
      assert.equal(navigationSection(route).icon, group.icon);
    }
  assert.equal(navigationSection('wilds/my-custom-zone').title, 'Wilds');
  assert.equal(navigationSection('wilds/my-custom-zone').icon, 'compass');
});

test('sale history merges old archives with transactions without double-counting or balance edits', () => {
  const populated = {
    ...state,
    sold: [
      { id: 'one', name: '<img src=x>', species: 'Unicorn', soldFor: 100, soldAt: '2026-01-01T00:00:00Z' },
      { id: 'legacy', name: 'Legacy', species: 'Ghoulsteed', soldFor: 50, soldAt: '2025-01-01T00:00:00Z' }
    ],
    transactions: [
      { type: 'Horse sold', horseId: 'one', amount: 100, at: '2026-01-01T00:00:00Z' },
      {
        type: 'Horse sold',
        horseId: 'removed',
        horseName: 'Remembered',
        species: 'Fae',
        amount: 250,
        at: '2026-02-01T00:00:00Z'
      },
      { type: 'Gold adjustment', amount: 999999, at: '2026-03-01T00:00:00Z' }
    ]
  };
  const rows = saleHistory(populated);
  assert.deepEqual(
    rows.map(r => r.name),
    ['Remembered', '<img src=x>', 'Legacy']
  );
  assert.deepEqual(
    rows.map(r => r.amount),
    [250, 100, 50]
  );
  const page = economySettingsPage(populated);
  assert.match(page, /&lt;img src=x&gt;/);
  assert.doesNotMatch(page, /<img src=x>/);
});
test('active sidebar destination is exposed to assistive technology', () => {
  const html = sidebar('wilds/aetherion', state, new Set(['Wilds']));
  assert.match(html, /href="#wilds\/aetherion" aria-current="page"/);
  assert.match(html, /<details data-group="Wilds" open>/);
  const wilds = html.split('data-group="Wilds"')[1].split('</details>')[0];
  assert.doesNotMatch(wilds, /nav-section-link|event-dot/);
});
test('custom zones appear in navigation and wild pages with safe text; disabled zones stay hidden', () => {
  const zone = {
    ...newZoneDraft(),
    id: 'zone-test',
    name: '<script>magic</script>',
    description: 'Moon & stars',
    custom: true,
    atmosphere: 'moonlit'
  };
  const populated = {
    ...state,
    customLocations: [zone, { ...zone, id: 'zone-hidden', name: 'Hidden', enabled: false }]
  };
  const locations = locationsFor(catalog, populated);
  const nav = sidebar('wilds/zone-test', populated, new Set(['Wilds']), catalog);
  assert.match(nav, /<details data-group="Wilds" open>/);
  assert.match(nav, /href="#wilds\/zone-test" aria-current="page"/);
  assert.doesNotMatch(nav, /#wilds\/zone-hidden|<script>/);
  const html = wildPage(zone, populated, locations);
  assert.match(html, /hero moonlit/);
  assert.match(html, /&lt;script&gt;magic&lt;\/script&gt;/);
  assert.doesNotMatch(html, /#wilds\/zone-hidden/);
  const editor = String(zoneEditorForm(catalog, zone));
  assert.doesNotMatch(editor, /Generate random zone/);
  assert.match(editor, /name="speciesPool"/);
  assert.doesNotMatch(editor, /<script>/);
});
test('random zone drafts are valid, varied, editable data and avoid duplicate names', () => {
  const existing = locationsFor(catalog);
  const names = new Set();
  for (let i = 0; i < 100; i++) {
    const zone = randomZone(catalog, existing);
    assert.doesNotThrow(() => validateZone(zone, catalog));
    assert.equal(new Set(zone.speciesPool).size, zone.speciesPool.length);
    assert.equal(new Set(zone.palettePool).size, zone.palettePool.length);
    names.add(zone.name);
    existing.push(zone);
  }
  assert.equal(names.size, 100);
  const same = randomZone(catalog, [], () => 0);
  assert.notEqual(randomZone(catalog, [same], () => 0).name, same.name);
});
test('Horse Definitions dashboard exposes five managers and the spawning configuration fields', () => {
  for (const kind of ['species', 'palettes', 'eyes', 'mutations', 'personalities']) {
    const html = libraryEditorPage(kind, catalog, state);
    assert.doesNotMatch(html, />Horse Definitions<\/h1>/);
    assert.doesNotMatch(html, /definitions-sidebar|definitions-dashboard/);
    if (!['personalities', 'mutations'].includes(kind)) assert.match(html, /name="systemId"/);
  }
  const species = libraryEditorPage('species', catalog, state);
  assert.match(species, /name="rarityTier"/);
  assert.match(species, />Ultra Rare<\/option>/);
  assert.match(species, /<option value="0"[^>]*>Cosmic<\/option>/);
  assert.match(species, />Description<textarea/);
  assert.doesNotMatch(species, /Base Attributes|>System ID|Description & notes|1: Ultra Rare/);
  assert.doesNotMatch(species, /name="speciesZones"/);
  assert.match(species, /data-action="species-tab"/);
  const palettes = libraryEditorPage('palettes', catalog, state);
  assert.match(palettes, /name="assetSkins"/);
  assert.match(palettes, /name="speciesIds"/);
  const eyes = libraryEditorPage('eyes', catalog, state);
  assert.match(eyes, /name="textureId"/);
  assert.match(eyes, /name="layers"/);
  const mutations = libraryEditorPage('mutations', catalog, state);
  assert.doesNotMatch(mutations, /name="ALLOW_DUPLICATE_MUTATIONS"/);
  assert.doesNotMatch(settingsPage(state, catalog), /name="ALLOW_DUPLICATE_MUTATIONS"/);
  assert.match(mutations, /name="thresholds"/);

  assert.match(libraryEditorPage('personalities', catalog, state, catalog.personalities[0]), /name="behaviorTags"/);
});
test('all existing definitions and blank editor forms render without missing values', () => {
  for (const kind of Object.keys(definitionKinds)) {
    for (const draft of [undefined, ...catalog[kind]]) {
      const html = libraryEditorPage(kind, catalog, state, draft);
      if ((kind === 'personalities' && !draft) || (kind === 'siteThemes' && (!draft || draft.id === 'default')))
        assert.doesNotMatch(html, /id="definition-form"/);
      else assert.match(html, /id="definition-form"/);
      assert.doesNotMatch(html, /undefined|NaN/, `${kind}: ${draft?.name || 'new'}`);
    }
  }
});

test('Eye Color Manager lists cards with colors and modal edit actions', () => {
  const html = eyesManagerPage(catalog);
  assert.match(html, /Create Eye Color/);
  assert.equal(
    (html.match(/<button type="button" class="panel eye-definition-card"/g) || []).length,
    catalog.eyes.length
  );
  for (const eye of catalog.eyes) {
    assert.ok(html.includes(eye.name));
    assert.ok(html.includes(eye.rarity));
    assert.ok(html.includes(`data-id="${eye.id}"`));
    for (const color of eye.colors) assert.ok(html.includes(color));
  }
  assert.doesNotMatch(html, /library-workbench/);
});

test('Traits editor embeds within the Species manager', () => {
  const html = traitsEditorPage(catalog);
  assert.match(html, /<h1>Traits<\/h1>/);
  assert.match(html, /id="traits-species"/);
  assert.match(html, /id="traits-form"/);
  const manager = libraryEditorPage('species', catalog, state);
  assert.match(manager, /data-tab="traits"/);
  assert.match(manager, /data-tab="zones"/);
  assert.doesNotMatch(sidebar('dev/species', state, new Set(), catalog), /href="#dev\/traits"/);
});

test('Eye card search combines name hex and rarity with alphabetical sorting', () => {
  const eyes = [
    { name: 'Zinc', rarity: 'Rare', colors: ['#AABBCC'] },
    { name: 'Amber', rarity: 'Common', colors: ['#112233'] }
  ];
  assert.equal(filterEyes(eyes)[0].name, 'Amber');
  assert.equal(filterEyes(eyes, '', '', 'za')[0].name, 'Zinc');
  assert.equal(filterEyes(eyes, '', '', 'name', 'desc')[0].name, 'Zinc');
  assert.equal(filterEyes(eyes, 'zinc aabb', 'Rare').length, 1);
  assert.equal(filterEyes(eyes, 'zinc', 'Common').length, 0);
  assert.equal(filterEyes(eyes, 'missing').length, 0);
});

test('sidebar header shows the supplied release version without old preview wording', () => {
  const html = sidebar('stable/all', state, new Set(), catalog, '1.5.0');
  assert.match(html, /Gallorin v1\.5\.0/);
  assert.match(html, /sidebar-home[\s\S]*sidebar-version[\s\S]*id="sidebar-changelog"[\s\S]*<nav>/);
  assert.doesNotMatch(html, /A sanctuary of your own|Local files · Phase 1 preview/);
});

test('Eye rarity sorting groups Common then Uncommon then Rare', () => {
  const eyes = ['Rare', 'Common', 'Uncommon'].map(rarity => ({
    id: rarity,
    name: rarity,
    rarity,
    colors: ['#112233']
  }));
  assert.deepEqual(
    filterEyes(eyes, '', '', 'rarity').map(e => e.rarity),
    ['Common', 'Uncommon', 'Rare']
  );
  const html = eyeResults(eyes, 'rarity');
  assert.ok(html.indexOf('<h2>Common ') < html.indexOf('<h2>Uncommon '));
  assert.ok(html.indexOf('<h2>Uncommon ') < html.indexOf('<h2>Rare '));
  assert.equal((html.match(/eye-rarity-section/g) || []).length, 3);
  assert.match(html, /\(60%\)/);
  assert.match(html, /\(35%\)/);
  assert.match(html, /\(5%\)/);
  const descending = eyeResults(eyes, 'rarity', eyes, false, 'desc');
  assert.ok(descending.indexOf('<h2>Rare ') < descending.indexOf('<h2>Common '));
  const page = eyesManagerPage({ eyes });
  assert.match(page, /class="definition-sort-controls"/);
  assert.match(page, /data-action="eye-sort-direction"/);
  assert.doesNotMatch(page, /Name A–Z|Name Z–A/);
});

test('Horse mutations keep four slots without a mutation counter', () => {
  const empty = profileContent({ ...horses[0], mutations: [] }, state);
  assert.doesNotMatch(empty, /horse-mutation-count/);
  assert.equal((empty.match(/aria-label="Locked mutation slot"/g) || []).length, 4);
  const html = profileContent(
    { ...horses[0], mutations: ['Springy Tendons', { name: 'Double Jump', description: 'Jump higher.' }, 'Twins'] },
    state
  );
  assert.doesNotMatch(html, /horse-mutation-count/);
  assert.match(html, /<ol class="horse-mutations mutation-slots"/);
  assert.equal((html.match(/<li class="mutation-slot /g) || []).length, 4);
  assert.equal((html.match(/aria-label="Locked mutation slot"/g) || []).length, 1);
  assert.match(html, /<strong>Double Jump<\/strong><span class="mutation-description">: Jump higher\.<\/span>/);
});

test('Horse import preview offers only confirmation and cancellation actions', () => {
  const horse = { ...horses[0], notes: 'Imported notes' };
  const html = profileContent(
    horse,
    { ...state, horses: [], sold: [], settings: { ...state.settings } },
    { importPreview: true }
  );
  assert.match(html, /data-action="confirm-import"/);
  assert.match(html, /data-action="cancel-import"/);
  assert.doesNotMatch(html, /data-action="(?:sell|export-horse|catch|rename-horse|edit-horse-field)"/);
  assert.match(html, /Imported notes/);
});

test('Random eye drafts generate colors without reusing internal IDs', () => {
  const eyes = [
    { id: 'eye-a', systemId: 'a', textureId: 't', name: 'Amber', rarity: 'Rare', colors: ['#ABCDEF'], layers: [] }
  ];
  const draft = randomEyeDraft(eyes, () => 0);
  assert.deepEqual(draft.colors, ['#000000']);
  assert.equal(draft.rarity, 'Common');
  const three = randomEyeDraft(eyes, () => 0.99);
  assert.equal(three.colors.length, 3);
  assert.ok(three.colors.every(color => /^#[A-F0-9]{6}$/.test(color)));
  assert.equal(draft.id, undefined);
  assert.equal(draft.systemId, '');
  assert.equal(draft.textureId, '');
  assert.notEqual(draft.name, 'Amber');
  assert.equal(eyes[0].name, 'Amber');
});

test('Personalities uses a compact search and header add button', () => {
  const initial = libraryEditorPage('personalities', catalog, state);
  assert.doesNotMatch(initial, /<form id="definition-form"/);
  assert.match(initial, /personality-card-description/);
  assert.doesNotMatch(initial, /personality-description-heading/);
  const html = libraryEditorPage('personalities', catalog, state, catalog.personalities[0]);
  assert.match(html, /data-action="close-personality-editor"/);
  assert.match(html, /Delete Entry/);
  assert.match(html, /<form id="definition-form"/);
  assert.doesNotMatch(
    html,
    /Your collection of options|Find an entry|Behavior Tags|System ID|data-action="duplicate-definition"/
  );
  assert.match(html, /placeholder="Search\.\.\."/);
  assert.doesNotMatch(html, />Search<input/);
  assert.match(html, /personality-manager-header/);
  assert.match(html, /type="hidden" name="systemId"/);
});

test('Horse cards truncate names after thirteen characters while profiles retain full names', () => {
  const horse = { ...horses[0], name: 'ABCDEFGHIJKLMNO' };
  const html = card(horse, state);
  assert.match(html, />ABCDEFGHIJKLM…<\/button>/);
  assert.match(html, /title="ABCDEFGHIJKLMNO"/);
  const profile = profileContent(horse, state);
  assert.match(profile, /id="profile-title" tabindex="0">[\s\S]*?ABCDEFGHIJKLMNO<\/h2>/);
});

test('Rarity settings show five editable ranks and apply colors to horse cards', () => {
  const html = raritiesManagerPage(catalog);
  for (const label of ['Common', 'Uncommon', 'Rare', 'Ultra Rare', 'Cosmic']) assert.ok(html.includes(label));
  assert.match(html, /id="rarity-settings-form"/);
  const custom = { ...catalog, rarities: { version: 1, colors: { ...defaultRaritySettings.colors, rare: '#123456' } } };
  const horse = {
    ...horses[0],
    rarityTier: 2,
    speciesId: 'unregistered',
    species: 'Unregistered',
    speciesEvent: null,
    mutations: [],
    specialSpawn: null
  };
  assert.match(card(horse, state, 'stable', custom), /--horse-rank-color:#123456/);
  assert.match(card(horse, state, 'stable', custom), /data-rarity-glow/);
  const borderOnly = {
    ...custom,
    rarities: { ...custom.rarities, glow: { ...defaultRaritySettings.glow, rare: false } }
  };
  assert.match(card(horse, state, 'stable', borderOnly), /--horse-rank-color:#123456/);
  assert.doesNotMatch(card(horse, state, 'stable', borderOnly), /data-rarity-glow/);
  assert.match(html, />Rarities<\/h1>/);
  assert.ok(!html.includes('Border Color') && !html.includes('rarity-settings-note'));

  assert.match(card({ ...horse, specialSpawn: 'Solar' }, state, 'stable', custom), /data-card-rank="cosmic"/);
  assert.match(card({ ...horse, rarityTier: 4 }, state, 'stable', custom), /data-card-rank="none"/);
});

test('navigation stays collapsed even on its active route and includes User Interface', () => {
  const html = sidebar('wilds/aetherion', state, new Set(), catalog);
  assert.doesNotMatch(html, /<details[^>]*\sopen[\s>]/);
  assert.match(html, /data-group="User Interface"/);
  assert.doesNotMatch(html, /Website & Profile/);
});

import { emptyState } from '../public/ui.js';
test('empty clearings show only the requested message without a stray changelog', () => {
  const html = emptyState('No current horses in the area', '', null, null, 'leaf');
  assert.match(html, /No current horses in the area/);
  assert.doesNotMatch(html, /<p>|Changelog|sidebar-changelog|<\/span>/);
});

test('Horse filters combine with search and sorting keeps the saved folder order intact', () => {
  const owned = horses.map((h, i) => ({
    ...h,
    name: ['Willow', 'Ash', 'Moss'][i],
    species: i === 2 ? 'Pony' : 'Arabian',
    favorite: i === 0,
    gender: i === 1 ? 'Male' : 'Female',
    specialSpawn: i === 0 ? 'Solar' : null,
    mutations: [],
    rarityTier: 3,
    speciesEvent: false
  }));
  const populated = {
    ...state,
    horses: owned,
    horseFolders: [{ id: 'trail', name: 'Trail', horseIds: owned.map(h => h.id) }]
  };
  const render = (sort, filters = {}, query = '') =>
    collectionCards('all', populated, query, sort, undefined, 'asc', { grouped: true, open: [], filters });
  const trail = page => page.split('data-music-group="trail"')[1].split('</details>')[0];
  const sorted = trail(render('name'));
  assert.ok(sorted.indexOf('>Ash<') < sorted.indexOf('>Willow<'));
  assert.match(sorted, /draggable="false"/);
  const custom = trail(render('custom'));
  assert.ok(custom.indexOf('>Willow<') < custom.indexOf('>Ash<'));
  assert.match(custom, /draggable="true"/);
  for (const [filters, count] of [
    [{ gender: 'Female' }, 2],
    [{ species: 'Pony' }, 1],
    [{ rarity: 'cosmic' }, 1],
    [{ favorite: true }, 1]
  ]) {
    assert.equal((trail(render('name', filters)).match(/class="horse-card"/g) || []).length, count);
  }
  const result = render('custom', { species: 'Arabian', gender: 'Female', favorite: true, rarity: 'cosmic' }, 'will');
  assert.match(result, /data-music-group="trail" open/);
  assert.match(result, /1 matching horse/);
  assert.doesNotMatch(result, />Ash<|>Moss</);
  assert.match(render('custom', { gender: 'Male' }, 'will'), /No horses match/);
  assert.doesNotMatch(render('custom'), /data-music-group="trail" open/);
});

test('Custom layout groups favorites, custom memberships and unfiled horses with escaped folder names', () => {
  const owned = horses.map((h, i) => ({
    ...h,
    name: ['Willow', 'Ash', 'Moss'][i],
    favorite: i === 1,
    caughtAt: new Date().toISOString()
  }));
  const populated = {
    ...state,
    horses: owned,
    horseFolders: [{ id: 'trail', name: '<Trail & Friends>', horseIds: [owned[0].id] }]
  };
  const page = collectionCards('all', populated, '', 'custom');
  assert.match(page, /data-music-group="favorites"/);
  assert.match(page, /data-music-group="trail"/);
  assert.match(page, /data-music-group="unfiled"/);
  assert.match(page, /data-music-group="favorites" open>/);
  assert.doesNotMatch(page, /data-music-group="(?:trail|unfiled)" open>/);
  assert.match(page, /&lt;Trail &amp; Friends&gt;/);
  assert.doesNotMatch(page, /data-horse-folder-new/);
  const toolbar = stablePage('all', populated).split('id="horse-search"')[1].split('id="horse-grid-size"')[0];
  assert.match(toolbar, /data-music-toggle-all aria-label="Expand groups" title="Expand groups"><svg/);
  assert.match(toolbar, /data-horse-folder-new aria-label="New folder" title="New folder"><svg/);
  assert.doesNotMatch(stablePage('sold', populated), /horse-folder-toolbar/);
  assert.match(page, /data-horse-folder-edit="trail"/);
  assert.match(page, /data-horse-folder-delete="trail"/);
  assert.match(page, /<span class="horse-folder-actions"><button[^>]+data-horse-folder-edit="trail"/);
  assert.doesNotMatch(page, /Edit Folder &amp; Horses|Edit Folder & Horses/);
  assert.equal((page.match(/class="horse-card"/g) || []).length, 3);
  const unfiled = page.split('data-music-group="unfiled"')[1];
  assert.match(unfiled, />Moss</);
  assert.doesNotMatch(unfiled, />Ash<|>Willow</);
  const afterFolderRemoval = collectionCards('all', { ...populated, horseFolders: [] }, '', 'custom').split(
    'data-music-group="unfiled"'
  )[1];
  assert.match(afterFolderRemoval, />Willow</);
  assert.doesNotMatch(afterFolderRemoval, />Ash</);
  const filtered = collectionCards('all', populated, 'Willow', 'custom');
  assert.equal((filtered.match(/class="horse-card"/g) || []).length, 1);
  assert.doesNotMatch(filtered, />Ash<|>Moss</);
  assert.match(stablePage('all', { ...state, horses: [] }), /data-horse-folder-new/);
  const empty = collectionCards('all', { ...populated, horses: [] }, '', 'custom');
  assert.equal((empty.match(/No horses in this folder/g) || []).length, 3);
  assert.doesNotMatch(empty, /No horses match|No favorite horses match|Edit this folder to add horses/);
});
