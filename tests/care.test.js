import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { GameStore } from '../src/store.js';
import { careStatus, careRules } from '../public/care-rules.js';
import { developerFields, readDeveloperValue } from '../public/developer-registry.js';
import { completeCare } from '../src/care.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 5, 1, 23, 59).getTime() });
  const dir = await mkdtemp(join(tmpdir(), 'gallorin-care-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const reopen = () => new GameStore(dir, catalog, defaults).init();
  const store = await reopen();
  const { encounters } = await store.action('visit', { locationId: 'aetherion' });
  const id = encounters.aetherion[0].id;
  await store.action('catch', { id });
  return { store, reopen, id };
}
function receipt(store, horse = store.state.horses[0]) {
  return { id: horse.id, revision: horse.revision, key: store.state.quests.daily.key };
}
test('Care requires current ownership, a fresh horse and a successful action', async t => {
  const { store, id } = await fixture(t);
  const state = store.snapshot();
  const payload = receipt(store);
  const perform = () => 5;
  for (const bad of [
    { id: 'missing' },
    { id: state.encounters.aetherion[0].id },
    { revision: 0 },
    { key: 'yesterday' }
  ])
    assert.throws(() => completeCare(state, { ...payload, ...bad }, 'pet', perform));
  assert.throws(() =>
    completeCare(state, payload, 'pet', () => {
      throw Error('cancelled');
    })
  );
  assert.deepEqual(state, store.state);
  completeCare(state, payload, 'pet', perform);
  assert.equal(state.horses[0].skills.bond.xp, 5);
  assert.throws(() => completeCare(state, payload, 'pet', perform), /today/);
  await store.action('sell', { id });
  assert.throws(() => completeCare(store.snapshot(), payload, 'pet', perform), /My Horses/);
});
test('Care settings validate, persist and restore without changing older horses', async t => {
  const { store, reopen } = await fixture(t);
  const old = store.snapshot();
  const fields = developerFields().filter(f => f.category === 'Horse Care');
  for (const f of fields) {
    assert.equal(readDeveloperValue(old, f), f.baseline);
    await assert.rejects(store.action('developer-settings', { [f.id]: -1 }), /Invalid value/);
  }
  await store.action('developer-settings', { 'care.petCooldown': 5, 'care.petLimit': 2 });
  const loaded = await reopen();
  const rules = careRules(loaded.state);
  assert.equal(rules.petLimit, 2);
  completeCare(loaded.state, receipt(loaded), 'pet', () => 5);
  t.mock.timers.tick(60000);
  const horse = loaded.state.horses[0];
  assert.equal(careStatus(horse, 'pet', rules).blocked, 'Ready in 4 min');
  t.mock.timers.tick(240000);
  assert.equal(careStatus(horse, 'pet', rules).blocked, '');
  await loaded.action('developer-settings', Object.fromEntries(fields.map(f => [f.id, f.baseline])));
  const reset = await reopen();
  assert.equal(careRules(reset.state).petCooldown, 0);
  assert.equal(reset.state.horses[0].skills.bond.xp, 5);
  await writeFile(store.file, JSON.stringify(old));
  assert.deepEqual((await reopen()).state.horses, old.horses);
});
