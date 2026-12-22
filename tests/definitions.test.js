import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { createRunDirectory, runRoot } from '../scripts/lib/run-directory.cjs';
import { dirname, resolve, basename } from 'node:path';
import { GameStore } from '../src/store.js';
import { draftDefinition, defaultThemes, validateDefinition } from '../public/definitions.js';
import { locationsFor, newZoneDraft } from '../public/zones.js';
import { mutatedPalettes } from '../public/mutated-palettes.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url), 'utf8'));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url), 'utf8'));
test('legacy theme selections keep their dark colors and drop obsolete settings', async t => {
  const { directory, store } = await fixture(t);
  const custom = await add(store, 'siteThemes', {
    name: 'Night',
    colors: { ...defaultThemes[1].colors, bg: '#251428' }
  });
  const old = store.snapshot();
  old.settings.websiteTheme = custom.id;
  old.settings.websiteThemeMode = 'light';
  const saved = old.library.siteThemes.find(theme => theme.id === custom.id);
  saved.darkColors = { ...saved.colors };
  saved.lightColors = { ...saved.colors, bg: '#EEEEEE' };
  saved.colors = saved.lightColors;
  saved.scheme = 'light';
  const preset = old.library.siteThemes.find(theme => theme.id === 'pastel-rose');
  preset.scheme = 'light';
  preset.colors.bg = '#FCF1F3';
  old.library.siteThemes.push({ ...preset, id: 'older', name: 'Older' });
  await store.persist(old);
  const loaded = await new GameStore(directory, catalog, defaults).init();
  assert.equal(loaded.state.settings.websiteTheme, custom.id);
  assert.ok(!Object.hasOwn(loaded.state.settings, 'websiteThemeMode'));
  const themes = loaded.state.library.siteThemes;
  assert.deepEqual(
    themes.find(theme => theme.id === custom.id),
    custom
  );
  assert.deepEqual(themes.find(theme => theme.id === preset.id).colors, defaultThemes[1].colors);
  assert.equal(themes.find(theme => theme.id === 'older').colors.bg, '#28262e');
  for (const theme of themes) {
    for (const key of ['scheme', 'lightColors', 'darkColors']) assert.ok(!Object.hasOwn(theme, key));
  }
  await loaded.action('website-theme', { id: custom.id, mode: 'light' });
  const reopened = await new GameStore(directory, catalog, defaults).init();
  assert.ok(!Object.hasOwn(reopened.state.settings, 'websiteThemeMode'));
  assert.deepEqual(
    reopened.getCatalog().siteThemes.find(theme => theme.id === custom.id),
    custom
  );
  assert.throws(() => validateDefinition('siteThemes', { ...custom, colors: { ...custom.colors, bg: 'invalid' } }));
});
test('all bundled themes use dark surfaces and one palette', () => {
  for (const theme of defaultThemes) {
    for (const key of ['bg', 'panel', 'panel-deep', 'sidebar']) {
      const channels = theme.colors[key]
        .slice(1)
        .match(/../g)
        .map(value => parseInt(value, 16));
      assert.ok(
        channels.every(value => value < 128),
        theme.name + ' ' + key
      );
    }
    assert.ok(!Object.hasOwn(theme, 'scheme'));
  }
});
async function fixture(t) {
  const directory = createRunDirectory('aetherion-definitions-');
  t.after(async () => {
    assert.equal(dirname(resolve(directory)), runRoot);
    assert.ok(basename(directory).startsWith('aetherion-definitions-'));
    await rm(directory, { recursive: true, force: true });
  });
  return { directory, store: await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init() };
}
async function add(store, kind, values) {
  await store.action('save-definition', { kind, values: { ...draftDefinition(kind), ...values } });
  return store.getCatalog()[kind].find(entry => entry.name === values.name);
}

test('species palettes persist, survive overview edits, and follow palette renames and deletion', async t => {
  const { directory, store } = await fixture(t);
  const species = store.getCatalog().species[0];
  const palette = store.getCatalog().palettes.find(p => p.complete && !p.cosmicType);
  const other = store.getCatalog().species[1];
  const save = values => store.action('save-definition', { kind: 'species', id: species.id, values });
  await save({ ...species, palettePool: [palette.name] });
  const { palettePool: ignored, ...overview } = store.getCatalog().species.find(s => s.id === species.id);
  assert.deepEqual(ignored, [palette.name]);
  await save({ ...overview, description: 'Updated description' });
  let loaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.deepEqual(loaded.getCatalog().species.find(s => s.id === species.id).palettePool, [palette.name]);
  assert.deepEqual(loaded.getCatalog().species.find(s => s.id === other.id).palettePool, other.palettePool);
  await assert.rejects(save({ ...species, palettePool: ['Unknown palette'] }), /complete, non-Cosmic/);
  await store.action('save-definition', {
    kind: 'palettes',
    id: palette.id,
    values: { ...palette, name: 'Renamed species palette' }
  });
  assert.deepEqual(store.getCatalog().species.find(s => s.id === species.id).palettePool, ['Renamed species palette']);
  await store.action('delete-definition', { kind: 'palettes', id: palette.id });
  loaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.deepEqual(loaded.getCatalog().species.find(s => s.id === species.id).palettePool, []);
});

test('trait CRUD stays species-scoped, preserves horse snapshots and persists deletions', async t => {
  const { directory, store } = await fixture(t);
  const first = store.getCatalog().species[0];
  const second = store.getCatalog().species[1];
  const secondBefore = structuredClone(second.traits);
  await store.action('visit', { locationId: 'aetherion' });
  const horse = store.state.encounters.aetherion[0];
  await store.action('catch', { id: horse.id });
  const horsesBefore = structuredClone(store.state.horses);
  await store.action('save-traits', { id: first.id, traits: { Mane: ['Braided'], Tail: ['Long'], Paint: ['Spots'] } });
  await store.action('save-traits', { id: first.id, traits: { Mane: ['Short'], Tail: ['Long'], Paint: [] } });
  assert.deepEqual(store.getCatalog().species.find(s => s.id === second.id).traits, secondBefore);
  assert.deepEqual(store.state.horses, horsesBefore);
  await assert.rejects(store.action('save-traits', { id: 'missing', traits: {} }), /Species not found/);
  await assert.rejects(
    store.action('save-traits', { id: first.id, traits: { Paint: [], 'paint ': [] } }),
    /different name/
  );
  const loaded = await new GameStore(directory, catalog, defaults).init();
  assert.deepEqual(loaded.getCatalog().species.find(s => s.id === first.id).traits, {
    Mane: ['Short'],
    Tail: ['Long'],
    Paint: []
  });
  assert.deepEqual(loaded.state.horses, horsesBefore);
});
test('all Mutated palettes preserve the supplied nine-region colors', () => {
  const expected = {
    Solar: ['#FFDF44', '#FECC32', '#B72908', '#FFFFFF', '#FEECA0', '#FFFAC5', '#FFFFFF', '#FF9E30', '#FF4800'],
    Lunar: ['#9AC6E1', '#CCE0FF', '#E2F7FF', '#0B0E28', '#7693B4', '#303C61', '#FFFFFF', '#5860A3', '#7693B4'],
    Astral: ['#E0AAFE', '#E0AAFE', '#E0AAFE', '#C67DFF', '#EBC8FE', '#EBC8FE', '#CFB8FC', '#C67DFF', '#C67DFF'],
    'Blood Moon': ['#1E040F', '#140002', '#0D0D0F', '#E00003', '#070707', '#070707', '#E00003', '#9F0016', '#9F0016'],
    Aurora: ['#0C103D', '#0C52B9', '#BAD2EA', '#9EF2FC', '#10617F', '#5DD3C7', '#13FFF3', '#101D49', '#13FFF3'],
    Prismatic: ['#FFEDF3', '#CFB8FC', '#CFB8FC', '#CCE1FF', '#FED6D6', '#9AC6E1', '#FFFFFF', '#CFB8FC', '#CFB8FC'],
    Heavenly: Array(9).fill('#FFFFFF'),
    Void: Array(9).fill('#000000')
  };
  for (const entry of mutatedPalettes) {
    assert.equal(entry.group, 'Mutated');
    assert.deepEqual(Object.values(entry.colors), expected[entry.name]);
    assert.doesNotThrow(() => validateDefinition('palettes', entry));
    assert.deepEqual(catalog.palettes.find(p => p.id === entry.id).colors, entry.colors);
  }
});
test('Cosmic palettes remain editable but cannot be selected as zone palettes', async t => {
  const { directory, store } = await fixture(t);
  await add(store, 'personalities', { name: 'Migration Test' });
  store.state.library.palettes = store.state.library.palettes.filter(p => !p.id.startsWith('mutated-palette-'));
  assert.equal(store.getCatalog().palettes.filter(p => p.group === 'Mutated').length, 8);
  const solar = store.getCatalog().palettes.find(p => p.name === 'Solar');
  await assert.rejects(
    store.action('save-zone', {
      ...newZoneDraft(),
      name: 'Solar Test',
      description: 'Sunlit.',
      speciesPool: ['Unicorn'],
      palettePool: ['Solar']
    }),
    /palette/
  );
  await store.action('save-definition', {
    kind: 'palettes',
    id: solar.id,
    values: { ...solar, colors: { ...solar.colors, Hair: '#123456' } }
  });
  assert.equal(store.getCatalog().palettes.find(p => p.id === solar.id).colors.Hair, '#0F3357');
  await store.action('delete-definition', { kind: 'palettes', id: solar.id });
  const loaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.equal(
    loaded.getCatalog().palettes.some(p => p.id === solar.id),
    false
  );
});
test('definition deletion updates pools, closes empty zones and preserves existing horse snapshots', async t => {
  const { directory, store } = await fixture(t);
  const species = await add(store, 'species', { name: 'Temporary Pony' });
  await store.action('save-zone', {
    ...newZoneDraft(),
    name: 'Temporary Habitat',
    description: 'A test habitat.',
    speciesPool: [species.name],
    palettePool: ['Natural Gold']
  });
  const zone = store.state.customLocations.at(-1);
  await store.action('visit', { locationId: zone.id });
  await store.action('catch', { id: store.state.encounters[zone.id][0].id });
  const horse = structuredClone(store.state.horses[0]);
  await store.action('delete-definition', { kind: 'species', id: species.id });
  assert.equal(
    store.getCatalog().species.some(s => s.id === species.id),
    false
  );
  assert.equal(locationsFor(store.getCatalog(), store.state).find(z => z.id === zone.id).enabled, false);
  assert.deepEqual(store.state.horses[0], horse);
  const loaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.equal(
    loaded.getCatalog().species.some(s => s.id === species.id),
    false
  );
});
test('every creatable definition type can be deleted and active website themes fall back', async t => {
  const { directory, store } = await fixture(t);
  for (const kind of [
    'species',
    'palettes',
    'eyes',
    'personalities',
    'mutations',
    'items',
    'themes',
    'atmospheres',
    'siteThemes'
  ]) {
    const entry = await add(store, kind, { name: `Disposable ${kind}` });
    if (kind === 'siteThemes') await store.action('website-theme', { id: entry.id });
    await store.action('delete-definition', { kind, id: entry.id });
    assert.equal(
      store.getCatalog()[kind].some(d => d.id === entry.id),
      false,
      kind
    );
  }
  assert.equal(store.state.settings.websiteTheme, 'default');
  await store.action('delete-definition', { kind: 'siteThemes', id: 'pastel-peach' });
  const loaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.equal(
    loaded.getCatalog().siteThemes.some(t => t.id === 'pastel-peach'),
    false
  );
  await assert.rejects(store.action('delete-definition', { kind: 'siteThemes', id: 'default' }), /fallback/);
  await assert.rejects(store.action('delete-definition', { kind: '__proto__', id: 'bad' }));
});
test('new website presets are available in older editable catalog snapshots', async t => {
  const { store } = await fixture(t);
  await add(store, 'personalities', { name: 'Testing Migration' });
  store.state.library.siteThemes = store.state.library.siteThemes.filter(theme =>
    ['default', 'pastel-rose', 'pastel-lavender', 'pastel-mint', 'pastel-sky'].includes(theme.id)
  );
  assert.equal(store.getCatalog().siteThemes.length, 9);
  assert.equal(store.getCatalog().personalities.at(-1).name, 'Testing Migration');
});
test('new species, traits, palettes and atmospheres drive encounters and survive restart', async t => {
  const { directory, store } = await fixture(t);
  const species = await add(store, 'species', {
    name: 'Cloudpony',
    traits: { Mane: ['Cloud mane'], Tail: ['Cloud tail'], Halo: ['Rainbow'] }
  });
  const palette = await add(store, 'palettes', { name: 'Cloud pink' });
  const atmosphere = await add(store, 'atmospheres', { name: 'Cloudlands' });
  await store.action('save-zone', {
    ...newZoneDraft(),
    name: 'Cloud sanctuary',
    description: 'Soft clouds.',
    speciesPool: [species.name],
    palettePool: [palette.name],
    atmosphere: atmosphere.id
  });
  const zone = store.state.customLocations[0];
  await store.action('visit', { locationId: zone.id });
  const horse = store.state.encounters[zone.id][0];
  assert.equal(horse.species, species.name);
  assert.equal(horse.palette.name, palette.name);
  assert.deepEqual(horse.traits.Mane, ['Cloud mane']);
  assert.deepEqual(horse.traits.Halo, ['Rainbow']);
  assert.equal(horse.traitsComplete, true);
  await store.action('catch', { id: horse.id });
  const before = structuredClone(store.state.horses);
  await store.action('save-definition', {
    kind: 'species',
    id: species.id,
    values: { ...species, name: 'Skypony', traits: { Mane: ['Sky mane'], Tail: ['Sky tail'] } }
  });
  await store.action('save-definition', {
    kind: 'palettes',
    id: palette.id,
    values: { ...palette, name: 'Sky pink', colors: { ...palette.colors, Hair: '#123456' } }
  });
  assert.deepEqual(store.state.horses, before);
  assert.equal(store.state.encounters[zone.id][0].species, 'Cloudpony');
  await store.action('search', { locationId: zone.id });
  assert.equal(store.state.encounters[zone.id][0].species, 'Skypony');
  assert.equal(store.state.encounters[zone.id][0].palette.colors.Hair, '#0F3357');
  const reloaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.equal(reloaded.getCatalog().species.at(-1).name, 'Skypony');
  assert.deepEqual(reloaded.state.horses, before);
});
test('built-in zone edits and renamed built-in species and palettes keep pool references valid', async t => {
  const { store } = await fixture(t);
  const original = locationsFor(store.getCatalog(), store.state)[0];
  await store.action('save-zone', { ...original, name: 'My Wilds' });
  assert.equal(locationsFor(store.getCatalog(), store.state).length, 2);
  for (const [kind, name, replacement] of [
    ['species', 'Unicorn', 'Mooncorn'],
    ['palettes', 'Natural Gold', 'Sunlight']
  ]) {
    const entry = store.getCatalog()[kind].find(d => d.name === name);
    await store.action('save-definition', { kind, id: entry.id, values: { ...entry, name: replacement } });
  }
  const location = locationsFor(store.getCatalog(), store.state)[0];
  assert.ok(location.speciesPool.includes('Mooncorn'));
  assert.ok(location.palettePool.includes('Sunlight'));
  await store.action('search', { locationId: original.id });
  assert.ok(store.state.encounters[original.id].every(h => location.speciesPool.includes(h.species)));
  assert.ok(store.state.encounters[original.id].every(h => h.species !== 'Unicorn'));
});
test('all definition categories support additions and updates', async t => {
  const { store } = await fixture(t);
  for (const kind of ['eyes', 'personalities', 'mutations', 'items', 'themes', 'siteThemes']) {
    const definition = await add(store, kind, { name: `Custom ${kind}`, description: 'First notes.' });
    await store.action('save-definition', {
      kind,
      id: definition.id,
      values: { ...definition, description: 'Expanded notes.' }
    });
    assert.equal(store.getCatalog()[kind].find(entry => entry.id === definition.id).description, 'Expanded notes.');
  }
  const theme = store.getCatalog().themes.at(-1);
  const item = store.getCatalog().items.at(-1);
  await store.action('save-definition', { kind: 'items', id: item.id, values: { ...item, theme: theme.name } });
  await store.action('save-definition', {
    kind: 'themes',
    id: theme.id,
    values: { ...theme, name: 'Renamed item theme' }
  });
  assert.equal(store.getCatalog().items.at(-1).theme, 'Renamed item theme');
});
test('website theme selection persists and the original theme cannot be overwritten', async t => {
  const { directory, store } = await fixture(t);
  const original = store.getCatalog().siteThemes[0];
  await assert.rejects(
    store.action('save-definition', { kind: 'siteThemes', id: 'default', values: { ...original, name: 'Changed' } }),
    /preserved/
  );
  await store.action('website-theme', { id: 'pastel-rose' });
  const reloaded = await new GameStore(directory, catalog, defaults, { rng: () => 0.5 }).init();
  assert.equal(reloaded.state.settings.websiteTheme, 'pastel-rose');
  const custom = await add(reloaded, 'siteThemes', { name: 'My pastel theme' });
  await reloaded.action('website-theme', { id: custom.id });
  assert.equal(reloaded.state.settings.websiteTheme, custom.id);
  await reloaded.action('website-theme', { id: 'default' });
  assert.deepEqual(reloaded.getCatalog().siteThemes[0].colors, original.colors);
});
test('invalid colors, unsafe traits, duplicate names and unknown IDs fail without changing data', async t => {
  const { store } = await fixture(t);
  for (const request of [
    { kind: 'species', values: { ...draftDefinition('species'), name: 'Unicorn' } },
    { kind: 'palettes', values: { ...draftDefinition('palettes'), name: 'Bad colors', colors: {} } },
    { kind: 'eyes', values: { ...draftDefinition('eyes'), name: 'Bad eyes', colors: ['red; color:white'] } },
    { kind: 'species', id: 'missing', values: { ...draftDefinition('species'), name: 'Missing' } },
    {
      kind: 'species',
      values: { ...draftDefinition('species'), name: 'Bad traits', traits: JSON.parse('{"__proto__":["bad"]}') }
    }
  ]) {
    const before = store.snapshot();
    await assert.rejects(store.action('save-definition', request));
    assert.deepEqual(store.state, before);
  }
});
test('pastel preset text and primary buttons meet AA normal-text contrast', () => {
  const lum = hex => {
    const values = hex
      .slice(1)
      .match(/../g)
      .map(v => parseInt(v, 16) / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  };
  const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const theme of defaultThemes.slice(1)) {
    for (const foreground of ['text', 'muted', 'gold']) {
      for (const background of ['bg', 'panel', 'panel-deep', 'sidebar'])
        assert.ok(
          contrast(theme.colors[foreground], theme.colors[background]) >= 4.5,
          `${theme.name}: ${foreground} / ${background}`
        );
    }
    assert.ok(contrast('#FFFFFF', theme.colors.burgundy) >= 4.5, theme.name);
    assert.doesNotThrow(() => validateDefinition('siteThemes', theme));
  }
});
