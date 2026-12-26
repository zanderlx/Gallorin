import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, rm } from 'node:fs/promises';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { join } from 'node:path';
import { GameStore } from '../src/store.js';
import { regenerateHorse, lockedCosmicMutations } from '../src/horse-regeneration.js';
import { createHorseDocument, readHorseDocument } from '../public/horse-transfer.js';
import { migrateHorseVersion } from '../public/horse-version.js';
import { horseArt, horseHeadArt } from '../public/art.js';
import { card } from '../public/ui.js';
import { profileContent } from '../public/profile.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url), 'utf8'));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url), 'utf8'));
async function fixture(t, { cosmic = false } = {}) {
  if (cosmic) t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 5, 7, 12).getTime() });
  const directory = createRunDirectory('aetherion-horse-updates-');
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = await new GameStore(directory, catalog, defaults, {
    rng: () => (cosmic ? 0 : 0.5),
    cosmicRng: () => 0.0005
  }).init();
  await store.action('visit', { locationId: 'aetherion' });
  if (cosmic) {
    await store.tickCosmics({ zone: 'aetherion' });
    t.mock.timers.tick(10 * 60000);
    await store.tickCosmics();
  }
  const horses = store.snapshot().encounters.aetherion;
  const target = cosmic ? horses.find(h => h.specialSpawn === 'Solar') : horses[0];
  assert.ok(target);
  await store.action('catch', { id: target.id, name: 'My Companion' });
  return { directory, store, horse: store.snapshot().horses[0] };
}
const preview = (store, ids, rules, allowDuplicates = false) =>
  store.previewHorseUpdates({ ids, rules, allowDuplicates });

test('mutation updates reject same-region hair conflicts and allow mixed pairs', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  const state = store.snapshot();
  const mutation = name => c.mutations.find(m => m.name === name);
  const current = { ...horse, mutations: [], overriddenFields: [], overrideOriginals: {} };
  for (const part of ['Mane', 'Tail']) {
    for (const first of ['Chimera', 'Harlequin']) {
      const other = first === 'Chimera' ? 'Harlequin' : 'Chimera';
      const saved = { ...current, mutations: [mutation(`${first} ${part}`)] };
      for (const allowDuplicates of [false, true]) {
        for (const name of [`${other} ${part}`, `${first} ${part}`]) {
          assert.throws(
            () =>
              regenerateHorse(saved, { 'mutation:1': { mode: 'set', value: mutation(name).id } }, c, state, {
                allowDuplicates
              }),
            /one Chimera or Harlequin|Duplicate mutations/
          );
        }
        const otherPart = part === 'Mane' ? 'Tail' : 'Mane';
        const updated = regenerateHorse(
          saved,
          { 'mutation:1': { mode: 'set', value: mutation(`${other} ${otherPart}`).id } },
          c,
          state,
          { allowDuplicates }
        ).horse;
        assert.equal(updated.mutations.length, 2);
      }
    }
  }
  const hairOnly = { ...c, mutations: c.mutations.filter(m => /^(Chimera|Harlequin) (Mane|Tail)$/.test(m.name)) };
  for (const allowDuplicates of [false, true]) {
    const rerolled = regenerateHorse(current, { mutations: { mode: 'reroll' } }, hairOnly, state, {
      rng: () => 0,
      allowDuplicates
    }).horse;
    assert.equal(rerolled.mutations.length, 2);
    assert.equal(new Set(rerolled.mutations.map(m => m.name.split(' ').at(-1))).size, 2);
    const single = { ...current, mutations: [mutation('Chimera Mane')] };
    const slot = regenerateHorse(single, { 'mutation:1': { mode: 'reroll' } }, hairOnly, state, {
      rng: () => 0,
      allowDuplicates
    }).horse;
    assert.equal(slot.mutations[1].name.endsWith('Tail'), true);
  }
  const legacy = { ...current, mutations: [mutation('Chimera Mane'), mutation('Harlequin Mane')] };
  assert.equal(
    regenerateHorse(legacy, { name: { mode: 'set', value: 'Preserved' } }, c, state).horse.mutations.length,
    2
  );
  const repaired = regenerateHorse(legacy, { 'mutation:1': { mode: 'clear' } }, c, state).horse;
  assert.equal(repaired.mutations.length, 1);
});

test('hair color fields save, restore, transfer, and follow added and removed mutations', async t => {
  const { store, horse } = await fixture(t);
  const current = { ...horse, mutations: [], overriddenFields: [], overrideOriginals: {} };
  const c = store.getCatalog();
  const state = store.snapshot();
  const manual = regenerateHorse(
    current,
    { maneColor: { mode: 'set', value: '#abcdef' }, tailColor: { mode: 'set', value: '#fedcba' } },
    c,
    state
  ).horse;
  assert.equal(manual.maneColor, '#BAD2EA');
  assert.equal(manual.tailColor, '#F8E0BE');
  assert.equal(readHorseDocument(createHorseDocument(manual)).maneColor, '#BAD2EA');
  const restored = regenerateHorse(
    manual,
    { maneColor: { mode: 'restore' }, tailColor: { mode: 'restore' } },
    c,
    state
  ).horse;
  assert.equal(restored.maneColor, undefined);
  assert.equal(restored.tailColor, undefined);
  for (const name of ['Chimera Mane', 'Chimera Tail', 'Harlequin Mane', 'Harlequin Tail']) {
    const mutation = c.mutations.find(m => m.name === name);
    const added = regenerateHorse(current, { 'mutation:0': { mode: 'set', value: mutation.id } }, c, state).horse;
    assert.notEqual(horseArt(added), horseArt(current));
    const removed = regenerateHorse(added, { 'mutation:0': { mode: 'clear' } }, c, state).horse;
    assert.equal(horseArt(removed), horseArt(current));
    const key = name.endsWith('Mane') ? 'maneColor' : 'tailColor';
    assert.throws(
      () => regenerateHorse(added, { [key]: { mode: 'set', value: '#123456' } }, c, state),
      /Remove.*mutation/
    );
  }
  assert.throws(() => regenerateHorse(current, { maneColor: { mode: 'set', value: 'red' } }, c, state), /hex color/);
});

test('applying and restoring trait overrides immediately updates all artwork renderers', async t => {
  const { store, horse } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  const currentCatalog = store.getCatalog();
  const species = currentCatalog.species.find(entry => entry.id === horse.speciesId);
  const replacement = species.traits.Mane.find(name => !horse.traits.Mane.includes(name) && name !== 'None');
  assert.ok(replacement, 'Species has an alternate mane');
  const originalArtwork = horseArt(horse);
  const change = await preview(store, [horse.id], { 'trait:Mane': { mode: 'set', value: [replacement] } });
  const state = await store.action('apply-horse-updates', { token: change.preview.token });
  const updated = state.horses.find(entry => entry.id === horse.id);
  assert.deepEqual(updated.traits.Mane, [replacement]);
  assert.notEqual(horseArt(updated), originalArtwork);
  const marker = `data-trait="${replacement}"`;
  for (const markup of [
    horseArt(updated),
    horseHeadArt(updated),
    card(updated, state, 'wild', currentCatalog),
    card(updated, state, 'stable', currentCatalog),
    profileContent(updated, state, { catalog: currentCatalog })
  ]) {
    assert.ok(markup.includes(marker), 'Latest saved trait appears without a reload or art cache reset');
  }
  const restore = await preview(store, [horse.id], { 'trait:Mane': { mode: 'restore' } });
  const restored = await store.action('apply-horse-updates', { token: restore.preview.token });
  assert.equal(horseArt(restored.horses.find(entry => entry.id === horse.id)), originalArtwork);
});

test('legacy horse metadata upgrades once with a backup and survives JSON transfer', async t => {
  const { directory, store, horse } = await fixture(t);
  assert.equal(horse.schemaVersion, 1);
  const state = store.snapshot();
  for (const h of [...state.horses, ...Object.values(state.encounters).flat()]) {
    delete h.schemaVersion;
    delete h.revision;
    delete h.generationVersion;
  }
  await store.persist(state);
  const reopened = await new GameStore(directory, catalog, defaults).init();
  assert.equal(reopened.snapshot().horses[0].schemaVersion, 1);
  assert.ok((await readdir(join(directory, 'backups'))).some(name => name.startsWith('pre-horse-version-')));
  const exported = createHorseDocument(reopened.snapshot().horses[0]);
  assert.equal(readHorseDocument(exported).revision, reopened.snapshot().horses[0].revision);
  const legacy = structuredClone(exported);
  delete legacy.horse.schemaVersion;
  delete legacy.horse.generationVersion;
  delete legacy.horse.revision;
  assert.equal(readHorseDocument(legacy).schemaVersion, 1);
  assert.throws(() => migrateHorseVersion({ schemaVersion: 999 }), /newer version/);
  const before = reopened.snapshot().horses[0].revision;
  await reopened.action('rename', { id: horse.id, name: 'Updated' });
  assert.equal(reopened.snapshot().horses[0].revision, before + 1);
  await reopened.action('rename', { id: horse.id, name: 'Updated' });
  assert.equal(reopened.snapshot().horses[0].revision, before + 1);
});

test('preview is read-only; apply uses exact reviewed values and a dated backup', async t => {
  const { store, horse, directory } = await fixture(t);
  await assert.rejects(preview(store, [horse.id], { gender: { mode: 'reroll' } }), /Enable Horse Updates/);
  await store.action('horse-updates-enabled', { enabled: true });
  const before = await readFile(join(directory, 'player/save.json'), 'utf8');
  const result = await preview(store, [horse.id], {
    gender: { mode: 'set', value: horse.gender === 'Male' ? 'Female' : 'Male' },
    'skill:bond': { mode: 'set', value: { level: 2, xp: 40 } }
  });
  assert.equal(await readFile(join(directory, 'player/save.json'), 'utf8'), before);
  const gender = result.preview.items[0].changes.find(c => c.field === 'gender').after;
  const state = await store.action('apply-horse-updates', { token: result.preview.token });
  const updated = state.horses[0];
  assert.equal(updated.gender, gender);
  assert.deepEqual(updated.overriddenFields.sort(), ['gender', 'skill:bond']);
  const reopened = await new GameStore(directory, catalog, defaults).init();
  assert.deepEqual(reopened.snapshot().horses[0].overriddenFields.sort(), ['gender', 'skill:bond']);
  assert.deepEqual(updated.skills.bond, { level: 2, xp: 40 });
  assert.equal(updated.id, horse.id);
  assert.equal(updated.name, horse.name);
  assert.equal(updated.caughtAt, horse.caughtAt);
  assert.deepEqual(updated.palette, horse.palette);
  assert.ok(updated.lastRegeneratedAt);
  assert.ok(updated.revision > horse.revision);
  const backup = (await readdir(join(directory, 'backups'))).find(name => name.startsWith('pre-horse-updates-'));
  assert.ok(backup);
  assert.equal(JSON.parse(await readFile(join(directory, 'backups', backup), 'utf8')).horses[0].gender, horse.gender);
  await assert.rejects(store.action('apply-horse-updates', { token: result.preview.token }), /expired/);
});

test('stale horses, changed configuration, invalid targets, and disabled mode reject application', async t => {
  const { store, horse } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  await assert.rejects(preview(store, [horse.id, horse.id], { gender: { mode: 'reroll' } }), /different/);
  await assert.rejects(preview(store, [store.snapshot().encounters.aetherion[0].id], {}), /stable/);
  let p = await preview(store, [horse.id], { notes: { mode: 'set', value: 'Generated notes' } });
  await store.action('horse-notes', { id: horse.id, notes: 'New owner notes' });
  await assert.rejects(store.action('apply-horse-updates', { token: p.preview.token }), /horse changed/);
  p = await preview(store, [horse.id], { notes: { mode: 'clear' } });
  const settings = await store.files.json('spawn-settings.json');
  settings.paletteVariationPercent = 13;
  await store.files.atomic('spawn-settings.json', settings);
  await assert.rejects(store.action('apply-horse-updates', { token: p.preview.token }), /Configuration changed/);
  p = await preview(store, [horse.id], { notes: { mode: 'clear' } });
  await store.action('horse-updates-enabled', { enabled: false });
  await assert.rejects(store.action('apply-horse-updates', { token: p.preview.token }), /Enable Horse Updates/);
});

test('Cosmic mutation and palette remain protected during full or individual regeneration', async t => {
  const { store, horse } = await fixture(t, { cosmic: true });
  const c = store.getCatalog();
  assert.equal(horse.specialSpawn, 'Solar');
  const locked = lockedCosmicMutations(horse, c)[0];
  const result = regenerateHorse(
    horse,
    { mutations: { mode: 'reroll' }, size: { mode: 'reroll' } },
    c,
    store.snapshot(),
    { rng: () => 0 }
  );
  assert.equal(result.horse.specialSpawn, 'Solar');
  assert.deepEqual(result.horse.mutations[0], locked);
  assert.equal(result.horse.mutations.length, 4);
  assert.equal(result.horse.palette.name, 'Solar');
  assert.equal(new Set(result.horse.mutations.map(m => m.id)).size, 4);
  const individual = regenerateHorse(horse, { 'mutation:0': { mode: 'clear' } }, c, store.snapshot());
  assert.equal(individual.horse.mutations[0].name, 'Solar');
  assert.match(individual.warnings.join(' '), /Cosmic/);
  const normal = c.palettes.find(p => p.complete && p.name !== 'Solar');
  assert.throws(
    () => regenerateHorse(horse, { palette: { mode: 'set', value: normal.id } }, c, store.snapshot()),
    /Cosmic palettes/
  );
  assert.throws(() => regenerateHorse(horse, { palette: { mode: 'reroll' } }, c, store.snapshot()), /Cosmic palettes/);
});

test('trait rerolls use species lists, respect counts, and preserve missing data', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog(),
    s = c.species.find(s => s.id === horse.speciesId);
  s.traits = { Mane: ['Species Mane'], Tail: ['Species Tail'], Pattern: ['One', 'Two', 'Three', 'Four', 'Five'] };
  const result = regenerateHorse(
    horse,
    {
      'trait:Mane': { mode: 'reroll' },
      'trait:Tail': { mode: 'reroll' },
      'trait:Pattern': { mode: 'reroll', count: 4 }
    },
    c,
    store.snapshot(),
    { rng: () => 0.9 }
  );
  assert.deepEqual(result.horse.traits.Mane, ['Species Mane']);
  assert.equal(result.horse.traits.Pattern.length, 4);
  assert.equal(new Set(result.horse.traits.Pattern).size, 4);
  assert.ok(result.horse.traitsComplete);
  const cosmicHorse = { ...horse, specialSpawn: 'Solar', spawnPath: 'Cosmic' };
  const cosmic = regenerateHorse(cosmicHorse, { 'trait:Pattern': { mode: 'reroll' } }, c, store.snapshot(), {
    rng: () => 0
  });
  assert.equal(cosmic.horse.traits.Pattern.length, 4);
  assert.equal(new Set(cosmic.horse.traits.Pattern).size, 4);
  assert.throws(
    () => regenerateHorse(horse, { 'trait:Mane': { mode: 'set', value: ['Other Species Mane'] } }, c, store.snapshot()),
    /valid/
  );
  s.traits = {};
  assert.throws(
    () => regenerateHorse(horse, { 'trait:Mane': { mode: 'reroll' } }, c, store.snapshot()),
    /No different Mane/
  );
});

test('keeping everything is a no-op and explicit text/date/skill changes are validated', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog(),
    state = store.snapshot();
  const kept = regenerateHorse(horse, {}, c, state);
  assert.deepEqual(kept.horse, horse);
  assert.deepEqual(kept.changes, []);
  assert.throws(() => regenerateHorse(horse, { id: { mode: 'set', value: 'changed' } }, c, state), /Invalid/);
  assert.throws(
    () =>
      regenerateHorse(
        horse,
        { birthday: { mode: 'set', value: '2020-01-01' }, daysOwned: { mode: 'set', value: 1 } },
        c,
        state
      ),
    /either/
  );
  assert.throws(
    () => regenerateHorse(horse, { 'skill:jump': { mode: 'set', value: { level: -1, xp: 0 } } }, c, state),
    /level/
  );
  const changed = regenerateHorse(
    horse,
    {
      daysOwned: { mode: 'set', value: 2 },
      personality: { mode: 'reroll' },
      description: { mode: 'refresh' },
      notes: { mode: 'clear' }
    },
    c,
    state,
    { rng: () => 0 }
  );
  assert.equal(changed.horse.personalityDescription, changed.horse.personality.description);
  assert.equal(changed.horse.notes, '');
  assert.notEqual(changed.horse.caughtAt, horse.caughtAt);
});

test('species changes regenerate incompatible traits and handle missing definitions', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  const target = c.species.find(s => s.id !== horse.speciesId);
  target.traits = {};
  const original = { ...horse, traits: { Mane: ['Old Mane'], Tail: ['Old Tail'], Pattern: ['Old Pattern'] } };
  const automatic = regenerateHorse(original, { species: { mode: 'set', value: target.id } }, c, store.snapshot());
  assert.deepEqual(automatic.horse.traits.Mane, ['None']);
  assert.deepEqual(automatic.horse.traits.Pattern, []);
  assert.ok(automatic.warnings.some(warning => warning.includes('Pattern')));
  const rules = {
    species: { mode: 'set', value: target.id },
    'trait:Mane': { mode: 'reroll' },
    'trait:Tail': { mode: 'reroll' },
    'trait:Pattern': { mode: 'reroll' }
  };
  const result = regenerateHorse(original, rules, c, store.snapshot());
  assert.deepEqual(result.horse.traits.Mane, ['None']);
  assert.deepEqual(result.horse.traits.Pattern, []);
  assert.equal(result.horse.speciesId, target.id);
});

test('all Cosmic identities and legacy missing mutations are protected', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  for (const name of ['Solar', 'Lunar', 'Heavenly', 'Void', 'Astral', 'Blood Moon', 'Aurora', 'Prismatic']) {
    const original = { ...horse, specialSpawn: name, mutations: [] };
    const result = regenerateHorse(original, { mutations: { mode: 'reroll' } }, c, store.snapshot(), {
      rng: () => 0.99
    });
    assert.equal(result.horse.specialSpawn, name);
    assert.equal(result.horse.mutations[0].name, name);
    assert.ok(result.horse.mutations.length <= 4);
    assert.equal(result.horse.speciesId, horse.speciesId);
  }
});

test('mutation selection respects thresholds and duplicate controls', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  const species = c.species.find(s => s.id === horse.speciesId);
  species.attributes = { power: 5 };
  const disallowed = {
    id: 'too-strong',
    name: 'Too Strong',
    type: 'Standard',
    weight: 1000,
    thresholds: { power: { min: 10 } }
  };
  const allowed = { id: 'allowed', name: 'Allowed', type: 'Standard', weight: 100, thresholds: {} };
  c.mutations = [disallowed, allowed];
  const original = { ...horse, specialSpawn: null, mutations: [] };
  const rolled = regenerateHorse(original, { mutations: { mode: 'reroll' } }, c, store.snapshot(), { rng: () => 0 });
  assert.deepEqual(
    rolled.horse.mutations.map(m => m.name),
    ['Allowed']
  );
  const duplicate = regenerateHorse(original, { mutations: { mode: 'reroll' } }, c, store.snapshot(), {
    rng: () => 0,
    allowDuplicates: true
  });
  assert.equal(duplicate.horse.mutations.length, 4);
  assert.ok(duplicate.horse.mutations.every(m => m.name === 'Allowed'));
  assert.throws(
    () => regenerateHorse(original, { 'mutation:0': { mode: 'set', value: 'too-strong' } }, c, store.snapshot()),
    /threshold/
  );
});

test('batch updates are all-or-nothing if any horse becomes stale', async t => {
  const { store, horse } = await fixture(t);
  await store.action('catch', { id: store.snapshot().encounters.aetherion[0].id });
  await store.action('horse-updates-enabled', { enabled: true });
  const ids = store.snapshot().horses.map(h => h.id);
  const p = await preview(store, ids, { notes: { mode: 'set', value: 'Batch notes' } });
  await store.action('horse-notes', { id: ids[1], notes: 'Keep this newer note' });
  await assert.rejects(store.action('apply-horse-updates', { token: p.preview.token }), /horse changed/);
  assert.equal(store.snapshot().horses.find(h => h.id === horse.id).notes, horse.notes);
  assert.equal(store.snapshot().horses[1].notes, 'Keep this newer note');
});

test('expired previews and no-op applications cannot write a save', async t => {
  const { store, horse, directory } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  const p = await preview(store, [horse.id], { notes: { mode: 'set', value: 'Never applied' } });
  store.horseUpdatePreviews.get(p.preview.token).expires = 0;
  const before = await readFile(join(directory, 'player/save.json'), 'utf8');
  await assert.rejects(store.action('apply-horse-updates', { token: p.preview.token }), /expired/);
  const none = await preview(store, [horse.id], {});
  await assert.rejects(store.action('apply-horse-updates', { token: none.preview.token }), /no changes/);
  assert.equal(await readFile(join(directory, 'player/save.json'), 'utf8'), before);
});

test('settings checkbox enables horse editing without changing duplicate mutation rules', async t => {
  const { store } = await fixture(t);
  const duplicateRule = store.getCatalog().spawning.ALLOW_DUPLICATE_MUTATIONS;
  await store.action('settings', { ...store.snapshot().settings, horseUpdatesEnabled: true });
  assert.equal(store.snapshot().settings.horseUpdatesEnabled, true);
  assert.equal(store.getCatalog().spawning.ALLOW_DUPLICATE_MUTATIONS, duplicateRule);
  await store.action('settings', { ...store.snapshot().settings, horseUpdatesEnabled: false });
  assert.equal(store.snapshot().settings.horseUpdatesEnabled, false);
});

test('override originals survive repeated changes and removal restores the exact value', async t => {
  const { store, horse } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  async function applyRules(rules) {
    const result = await preview(store, [horse.id], rules);
    return (await store.action('apply-horse-updates', { token: result.preview.token })).horses[0];
  }
  const before = horse.notes || '';
  let updated = await applyRules({ notes: { mode: 'set', value: 'First override' } });
  assert.equal(updated.overrideOriginals.notes.value || '', before);
  updated = await applyRules({ notes: { mode: 'set', value: 'Second override' } });
  assert.equal(updated.overrideOriginals.notes.value || '', before);
  const result = await preview(store, [horse.id], { notes: { mode: 'restore' } });
  assert.equal(store.snapshot().horses[0].notes, 'Second override');
  updated = (await store.action('apply-horse-updates', { token: result.preview.token })).horses[0];
  assert.equal(updated.notes || '', before);
  assert.ok(!updated.overriddenFields.includes('notes'));
  assert.ok(!updated.overrideOriginals.notes);
  await assert.rejects(preview(store, [horse.id], { notes: { mode: 'restore' } }), /not recorded/);
});

test('birthday removal restores both the birthday and exact acquisition timestamp', async t => {
  const { store, horse } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  const result = await preview(store, [horse.id], { birthday: { mode: 'set', value: '2000-01-01' } });
  await store.action('apply-horse-updates', { token: result.preview.token });
  const restoration = await preview(store, [horse.id], { birthday: { mode: 'restore' } });
  const restored = (await store.action('apply-horse-updates', { token: restoration.preview.token })).horses[0];
  assert.equal(restored.birthday, horse.birthday);
  assert.equal(restored.caughtAt, horse.caughtAt);
});

test('species overrides regenerate traits with the existing counts and capture their originals', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  const target = c.species.find(s => s.id !== horse.speciesId);
  target.name = 'Replacement Species';
  target.traits = {
    Mane: ['New Mane'],
    Tail: ['New Tail'],
    Pattern: ['P1', 'P2', 'P3', 'P4'],
    Paint: ['Paint1', 'Paint2'],
    Cosmetic: ['C1', 'C2', 'C3', 'C4'],
    Keratin: ['New Horn'],
    Ears: ['New Ears'],
    Whiskers: ['New Whiskers']
  };
  const original = {
    ...horse,
    palette: { ...horse.palette, global: true },
    specialSpawn: null,
    mutations: [],
    traits: {
      Mane: ['Old Mane'],
      Tail: ['Old Tail'],
      Pattern: ['Old P1', 'Old P2', 'Old P3'],
      Paint: ['Old Paint'],
      Cosmetic: [],
      Keratin: [],
      Ears: ['Old Ears'],
      Whiskers: []
    }
  };
  const result = regenerateHorse(original, { species: { mode: 'set', value: target.id } }, c, store.snapshot(), {
    rng: () => 0.5
  });
  for (const [category, values] of Object.entries(original.traits)) {
    assert.equal(result.horse.traits[category].length, values.length);
    assert.ok(result.horse.traits[category].every(value => target.traits[category].includes(value)));
  }
  assert.deepEqual(result.horse.overrideOriginals['trait:Pattern'].value, original.traits.Pattern);
  assert.ok(result.horse.overriddenFields.includes('trait:Pattern'));
  target.traits.Pattern = ['Only Pattern'];
  const limited = regenerateHorse(original, { species: { mode: 'set', value: target.id } }, c, store.snapshot());
  assert.deepEqual(limited.horse.traits.Pattern, ['Only Pattern']);
  assert.ok(limited.warnings.some(warning => warning.includes('Pattern') && warning.includes('using 1')));
});

test('species reroll chooses another species and rerolls all traits with the existing counts', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  const current = c.species.find(species => species.id === horse.speciesId);
  const target = c.species.find(species => species.id !== current.id);
  target.name = 'Reroll Target';
  target.traits = {
    Mane: ['Target Mane'],
    Tail: ['Target Tail'],
    Pattern: ['Target P1', 'Target P2', 'Target P3', 'Target P4'],
    Paint: ['Target Paint1', 'Target Paint2'],
    Cosmetic: ['Target C1', 'Target C2', 'Target C3', 'Target C4'],
    Keratin: ['Target Horn'],
    Ears: ['Target Ears'],
    Whiskers: ['Target Whiskers']
  };
  c.species = [current, target];
  const original = {
    ...horse,
    palette: { ...horse.palette, global: true },
    specialSpawn: null,
    mutations: [],
    traits: {
      Mane: ['Old Mane'],
      Tail: ['Old Tail'],
      Pattern: ['Old P1', 'Old P2', 'Old P3'],
      Paint: ['Old Paint1', 'Old Paint2'],
      Cosmetic: ['Old Cosmetic'],
      Keratin: [],
      Ears: ['Old Ears'],
      Whiskers: []
    }
  };
  const result = regenerateHorse(original, { species: { mode: 'reroll' } }, c, store.snapshot(), { rng: () => 0 });
  assert.equal(result.horse.speciesId, target.id);
  for (const [category, values] of Object.entries(original.traits)) {
    assert.equal(result.horse.traits[category].length, values.length);
    assert.ok(result.horse.traits[category].every(value => target.traits[category].includes(value)));
  }
  // A registry with no alternative must report that fact instead of repeating a species.
  c.species = [current];
  assert.throws(
    () => regenerateHorse(original, { species: { mode: 'reroll' } }, c, store.snapshot(), { rng: () => 0 }),
    /No different species/
  );
});

test('Cosmic override trait rerolls maximize every available category including optional traits', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog(),
    species = c.species.find(entry => entry.id === horse.speciesId);
  species.traits = {
    Mane: ['M1', 'M2'],
    Tail: ['T1', 'T2'],
    Pattern: ['P1', 'P2', 'P3', 'P4', 'P5'],
    Paint: ['Paint1', 'Paint2', 'Paint3'],
    Cosmetic: ['C1', 'C2', 'C3', 'C4', 'C5'],
    Keratin: ['K1', 'K2'],
    Ears: ['E1', 'E2'],
    Whiskers: ['W1', 'W2']
  };
  const original = { ...horse, specialSpawn: 'Solar', mutations: [{ name: 'Solar' }], traits: {} };
  const limits = { Mane: 1, Tail: 1, Pattern: 4, Paint: 2, Cosmetic: 4, Keratin: 1, Ears: 1, Whiskers: 1 };
  const rules = Object.fromEntries(
    Object.keys(limits).map(category => ['trait:' + category, { mode: 'reroll', count: 0 }])
  );
  const result = regenerateHorse(original, rules, c, store.snapshot(), { rng: () => 0 });
  for (const [category, max] of Object.entries(limits)) assert.equal(result.horse.traits[category].length, max);
  species.traits.Pattern = ['Only Pattern'];
  const limited = regenerateHorse(original, rules, c, store.snapshot(), { rng: () => 0 });
  assert.deepEqual(limited.horse.traits.Pattern, ['Only Pattern']);
  // Rerolling species also fills formerly empty optional Cosmic categories.
  c.species = [species, { ...species, id: 'cosmic-trait-target', name: 'Target Species' }];
  const speciesRoll = regenerateHorse(original, { species: { mode: 'reroll' } }, c, store.snapshot(), { rng: () => 0 });
  for (const category of ['Keratin', 'Ears', 'Whiskers']) assert.equal(speciesRoll.horse.traits[category].length, 1);
});

test('rerolls exclude current values and preview reuse preserves independent Size and Personality rolls', async t => {
  const { store, horse } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  const rules = { personality: { mode: 'reroll' } };
  const first = await store.previewHorseUpdates({
    ids: [horse.id],
    rules,
    rerollKey: 'personality',
    allowDuplicates: false
  });
  const personality = first.preview.items[0].changes.find(change => change.field === 'personality').after;
  assert.notEqual(personality.id, horse.personality.id);
  rules.size = { mode: 'reroll' };
  const second = await store.previewHorseUpdates({
    ids: [horse.id],
    rules,
    previousToken: first.preview.token,
    rerollKey: 'size',
    allowDuplicates: false
  });
  assert.deepEqual(second.preview.items[0].changes.find(change => change.field === 'personality').after, personality);
  const size = second.preview.items[0].changes.find(change => change.field === 'size').after;
  assert.notEqual(size, horse.size);
  const third = await store.previewHorseUpdates({
    ids: [horse.id],
    rules,
    previousToken: second.preview.token,
    rerollKey: 'personality',
    allowDuplicates: false
  });
  assert.equal(third.preview.items[0].changes.find(change => change.field === 'size').after, size);
  assert.notEqual(
    (third.preview.items[0].changes.find(change => change.field === 'personality')?.after || horse.personality).id,
    personality.id
  );
  const saved = (await store.action('apply-horse-updates', { token: third.preview.token })).horses[0];
  assert.equal(saved.size, size);
  const c = store.getCatalog();
  const flipped = regenerateHorse(saved, { gender: { mode: 'reroll' } }, c, store.snapshot());
  assert.notEqual(flipped.horse.gender, saved.gender);
});

test('unchanged rerolls reject unavailable alternatives instead of repeating the current value', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog();
  c.personalities = [horse.personality];
  c.eyes = [horse.eye];
  assert.throws(
    () => regenerateHorse(horse, { personality: { mode: 'reroll' } }, c, store.snapshot()),
    /No different personality/
  );
  assert.throws(() => regenerateHorse(horse, { eye: { mode: 'reroll' } }, c, store.snapshot()), /No different eye/);
});

test('preview reuse keeps generated values after an unrelated section is saved', async t => {
  const { store, horse } = await fixture(t);
  await store.action('horse-updates-enabled', { enabled: true });
  const rules = { personality: { mode: 'reroll' } };
  const first = await store.previewHorseUpdates({
    ids: [horse.id],
    rules,
    rerollKey: 'personality',
    allowDuplicates: false
  });
  const chosen = first.preview.items[0].changes.find(change => change.field === 'personality').after;
  const other = await preview(store, [horse.id], { notes: { mode: 'set', value: 'Unrelated saved value' } });
  await store.action('apply-horse-updates', { token: other.preview.token });
  const refreshed = await store.previewHorseUpdates({
    ids: [horse.id],
    rules,
    previousToken: first.preview.token,
    allowDuplicates: false
  });
  assert.deepEqual(refreshed.preview.items[0].changes.find(change => change.field === 'personality').after, chosen);
  const saved = (await store.action('apply-horse-updates', { token: refreshed.preview.token })).horses[0];
  assert.equal(saved.notes, 'Unrelated saved value');
  assert.equal(saved.personality.id, chosen.id);
});

test('unavailable Keratin, Ears and Whiskers rerolls identify the species', async t => {
  const { store, horse } = await fixture(t);
  const c = store.getCatalog(),
    species = c.species.find(entry => entry.id === horse.speciesId);
  for (const category of ['Keratin', 'Ears', 'Whiskers']) {
    species.traits[category] = [];
    assert.throws(
      () => regenerateHorse(horse, { ['trait:' + category]: { mode: 'reroll' } }, c, store.snapshot()),
      error => error.message.includes(category) && error.message.includes(species.name)
    );
    species.traits[category] = ['Only Choice'];
    const original = { ...horse, traits: { ...horse.traits, [category]: ['Only Choice'] } };
    assert.throws(
      () => regenerateHorse(original, { ['trait:' + category]: { mode: 'reroll', count: 1 } }, c, store.snapshot()),
      error => error.message.includes(category) && error.message.includes(species.name)
    );
  }
});

test('saved horse colors migrate once with a backup and a notice that survives until acknowledged', async t => {
  const { directory, store } = await fixture(t);
  const state = store.snapshot();
  assert.equal(state.horseColorNoticePending, undefined);
  state.sold.push({ ...structuredClone(state.horses[0]), id: 'sold' });
  for (const horse of [state.horses[0], state.sold[0], state.encounters.aetherion[0]]) {
    horse.palette.colors.Hair = '#CFB8FB';
    horse.palette.colorVariation.baseColors.Hair = '#123456';
    horse.maneColor = '#abcdef';
    horse.eye.colors = ['#123456'];
    horse.overrideOriginals = {
      palette: { value: structuredClone(horse.palette), fields: { palette: structuredClone(horse.palette) } },
      maneColor: { value: '#abcdef', fields: { maneColor: '#abcdef' } },
      'color:Hair': { value: '#123456' },
      eye: { value: structuredClone(horse.eye) }
    };
  }
  await store.persist(state);
  const open = () => new GameStore(directory, catalog, defaults).init();
  const migrated = await open();
  const after = migrated.snapshot();
  for (const horse of [after.horses[0], after.sold[0], after.encounters.aetherion[0]]) {
    assert.equal(horse.palette.colors.Hair, '#CFB8FC');
    assert.equal(horse.palette.colorVariation.baseColors.Hair, '#0F3357');
    assert.equal(horse.maneColor, '#BAD2EA');
    assert.deepEqual(horse.eye.colors, ['#123456']);
    const originals = horse.overrideOriginals;
    assert.deepEqual(originals.eye.value.colors, ['#123456']);
    assert.equal(originals.palette.value.colors.Hair, '#CFB8FC');
    assert.equal(originals.palette.fields.palette.colors.Hair, '#CFB8FC');
    assert.equal(originals.maneColor.fields.maneColor, '#BAD2EA');
    assert.equal(originals['color:Hair'].value, '#0F3357');
  }
  assert.equal(after.horseColorNoticePending, true);
  const reopened = await open();
  assert.equal(reopened.snapshot().horseColorNoticePending, true);
  await reopened.action('acknowledge-horse-colors');
  assert.equal((await open()).snapshot().horseColorNoticePending, undefined);
  const backups = join(directory, 'backups');
  const files = (await readdir(backups)).filter(file => file.startsWith('pre-horse-colors-'));
  assert.equal(files.length, 1);
  assert.deepEqual(JSON.parse(await readFile(join(backups, files[0]), 'utf8')), state);
});
