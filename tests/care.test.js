import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { GameStore } from '../src/store.js';
import { careStatus, careRules } from '../public/care-rules.js';
import { developerFields, readDeveloperValue } from '../public/developer-registry.js';
import { groomStages } from '../public/care-rules.js';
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

test('Petting requires a full stroke and a retry cannot award a second reward', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('developer-settings', { 'care.petSeconds': 2, 'care.petLimit': 2, 'care.petXP': 13 });
  const payload = { ...receipt(store), duration: 2000 };
  await assert.rejects(store.action('care-pet', { ...payload, duration: 1999 }), /Finish/);
  const results = await Promise.allSettled([store.action('care-pet', payload), store.action('care-pet', payload)]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  const loaded = await reopen();
  await assert.rejects(loaded.action('care-pet', payload), /changed/);
  assert.equal(loaded.state.horses[0].skills.bond.xp, 13);
});
test('Feed the selected stack only, with saved food rules, rarity XP and no retry charges', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('harvest-all');
  await store.action('complete-forage', { roundId: 'garden-treats', counts: { apple: 200, flower: 100 } });
  await store.action('developer-settings', { 'care.feedCost': 2, 'care.allow-apple': false, 'care.feedLimit': 3 });
  const loaded = await reopen();
  const before = loaded.snapshot();
  const payload = { ...receipt(loaded), food: 'green-apple', count: 2 };
  for (const bad of [{ food: 'daylily' }, { food: 'apple' }, { food: 'pink-apple' }, { food: 'brush' }, { count: 1 }]) {
    await assert.rejects(loaded.action('care-feed', { ...payload, ...bad }));
  }
  assert.deepEqual(loaded.state, before);
  await loaded.action('care-feed', payload);
  const saved = await reopen();
  await assert.rejects(saved.action('care-feed', payload), /changed/);
  assert.equal(saved.state.horses[0].skills.bond.xp, 10);
  for (const f of before.inventory)
    assert.equal(saved.state.inventory.find(i => i.id === f.id).count, f.count - (f.id === 'green-apple' ? 2 : 0));
});
function grooming(store, wash) {
  return {
    ...receipt(store),
    wash,
    stages: groomStages(wash, careRules(store.state)).map(step => Array.from({ length: step.required }, (_, i) => i))
  };
}
test('Wash and quick brush share a limit. Only completed stages can use soap and earn Bond', async t => {
  const { store, reopen } = await fixture(t);
  const payload = grooming(store, true);
  await assert.rejects(store.action('care-groom', payload), /supplies/);
  await store.action('current-gold', { gold: 60 });
  for (const id of ['brush', 'hose', 'soap']) await store.action('buy-item', { id });
  const before = store.snapshot();
  await assert.rejects(store.action('care-groom', { ...payload, stages: [[1, 1], [], [], []] }), /stage/);
  assert.deepEqual(store.state, before);
  await store.action('care-groom', payload);
  const loaded = await reopen();
  assert.equal(
    loaded.state.inventory.some(i => i.id === 'soap'),
    false
  );
  assert.equal(loaded.state.horses[0].skills.bond.xp, 20);
  await assert.rejects(loaded.action('care-groom', payload), /changed/);
  await assert.rejects(loaded.action('care-groom', grooming(loaded, false)), /today/);
  t.mock.timers.tick(60000);
  await loaded.action('refresh-quests');
  await loaded.action('care-groom', grooming(loaded, false));
  assert.equal(loaded.state.horses[0].skills.bond.xp, 30);
  for (const id of ['brush', 'hose']) assert.equal(loaded.state.inventory.find(i => i.id === id).count, 1);
});
