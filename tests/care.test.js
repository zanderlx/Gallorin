import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { horseSalePrice } from '../public/sale-pricing.js';
import { GameStore } from '../src/store.js';
import { careStatus, careRules } from '../public/care-rules.js';
import { developerFields, readDeveloperValue } from '../public/developer-registry.js';
import { groomStages } from '../public/care-rules.js';
import { completeCare } from '../src/care.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 5, 1, 23, 59).getTime() });
  const dir = createRunDirectory('gallorin-care-');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const reopen = () => new GameStore(dir, catalog, defaults, { rng: () => 0.5 }).init();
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
const daily = (store, id) => store.state.quests.daily.items.find(q => q.id === id);
test('Without opening the board, care advances distinct daily and higher goals with inventory and claims', async t => {
  const { store, reopen } = await fixture(t);
  for (const h of store.state.encounters.aetherion) await store.action('catch', { id: h.id });
  await store.action('developer-settings', {
    'quests.feedMin': 3,
    'quests.groomMin': 2,
    'care.feedLimit': 2,
    'care.brushRequired': false
  });
  await store.action('complete-forage', { roundId: 'supply', counts: { apple: 70 } });
  const priorWeekly = store.state.quests.weekly.items.find(i => i.id === 'dailies').progress;
  t.mock.timers.tick(60000);
  const offer = index =>
    store.action('care-feed', {
      ...receipt(store, store.state.horses[index]),
      key: '2026-06-02',
      food: 'apple',
      count: 1
    });
  await offer(0);
  await offer(0);
  assert.equal(daily(store, 'feed').progress, 1);
  assert.equal(daily(store, 'feed').target, 3);
  await offer(1);
  await offer(2);
  assert.equal(daily(store, 'feed').progress, 3);
  await store.action('care-pet', { ...receipt(store), duration: 5000 });
  for (const horse of store.state.horses.slice(0, 2))
    await store.action('care-groom', { ...grooming(store, false), ...receipt(store, horse) });
  const loaded = await reopen();
  assert.equal(loaded.state.inventory.find(i => i.id === 'apple').count, 2);
  for (const id of ['feed', 'groom', 'pet']) {
    const q = daily(loaded, id);
    assert.equal(q.progress, q.target);
    const payload = { period: 'daily', key: '2026-06-02', id };
    await loaded.action('claim-quest', payload);
    await assert.rejects(loaded.action('claim-quest', payload), /no reward/);
  }
  assert.equal(loaded.state.gold, 16);
  assert.equal(loaded.state.inventory.find(i => i.id === 'silver-horseshoe').count, 1);
  assert.equal(loaded.state.quests.weekly.items.find(i => i.id === 'dailies').progress, priorWeekly + 4);
  assert.equal(loaded.state.quests.monthly.items.find(i => i.id === 'weeklies').progress, 0);
  await loaded.action('developer-settings', {
    'quests.distinctHorses': false,
    'quests.petGoal': 2,
    'care.petLimit': 2
  });
  assert.equal(daily(loaded, 'pet').target, 1);
  t.mock.timers.tick(86400000);
  await loaded.action('refresh-quests');
  assert.equal(daily(loaded, 'feed').progress, 0);
  for (let i = 0; i < 2; i++) await loaded.action('care-pet', { ...receipt(loaded), duration: 5000 });
  assert.equal(daily(loaded, 'pet').progress, 2);
});
test('Older same-day notices unlock once. Preserve claims and do not redraw on ownership changes', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('claim-quest', { period: 'daily', id: 'login', key: store.state.quests.daily.key });
  const old = store.snapshot();
  for (const item of old.quests.daily.items) {
    delete item.horseIds;
    delete item.distinct;
    if (item.id === 'feed') item.target = 3;
  }
  await writeFile(store.file, JSON.stringify(old));
  const loaded = await reopen();
  await loaded.action('refresh-quests');
  assert.equal(daily(loaded, 'feed').target, 1);
  assert.equal(daily(loaded, 'login').claimed, true);
  assert.equal(loaded.state.gold, 8);
  assert.deepEqual(loaded.state.quests.weekly, old.quests.weekly);
  await loaded.action('catch', { id: loaded.state.encounters.aetherion[0].id });
  assert.equal(daily(loaded, 'feed').target, 1);
  await assert.rejects(loaded.action('developer-settings', { 'quests.groomMin': 3 }), /minimum/);
  await assert.rejects(loaded.action('developer-settings', { 'quests.dailyGoal': 36 }), /Invalid/);
});
test('Failed persistence rolls back supplies, Bond and daily progress. A successful retry can level Bond and change the sale quote', async t => {
  const { store, id, reopen } = await fixture(t);
  await store.action('harvest-all');
  await store.action('developer-settings', { 'care.commonXP': 125 });
  const before = store.snapshot();
  const quote = horseSalePrice(before.horses[0], before.settings);
  const payload = { ...receipt(store), food: 'apple', count: 1 };
  const failure = t.mock.method(store, 'persist', async () => {
    throw Error('test save failure');
  });
  await assert.rejects(store.action('care-feed', payload), /test save failure/);
  failure.mock.restore();
  assert.deepEqual(store.state, before);
  assert.deepEqual((await reopen()).state.quests, before.quests);
  await store.action('care-feed', payload);
  const saved = await reopen();
  assert.equal(daily(saved, 'feed').progress, 1);
  assert.equal(saved.state.horses[0].skills.bond.level, 1);
  await saved.action('sell', { id });
  assert.equal(saved.state.sold[0].soldFor, quote.total + 15 * quote.multiplier);
  await assert.rejects(saved.action('care-feed', payload), /My Horses/);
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
  await store.action('current-gold', { gold: 70 });
  for (const id of ['brush', 'hose', 'soap']) await store.action('buy-item', { id });
  const before = store.snapshot();
  await assert.rejects(store.action('care-groom', { ...payload, stages: [[1, 1], [], [], []] }), /stage/);
  assert.deepEqual(store.state, before);
  await store.action('care-groom', payload);
  const loaded = await reopen();
  assert.equal(loaded.state.inventory.find(i => i.id === 'soap').wear, 1);
  assert.equal(loaded.state.inventory.find(i => i.id === 'soap').count, 1);
  assert.equal(loaded.state.horses[0].skills.bond.xp, 20);
  await assert.rejects(loaded.action('care-groom', payload), /changed/);
  await assert.rejects(loaded.action('care-groom', grooming(loaded, false)), /today/);
  t.mock.timers.tick(60000);
  await loaded.action('refresh-quests');
  await loaded.action('care-groom', grooming(loaded, false));
  assert.equal(loaded.state.horses[0].skills.bond.xp, 30);
  for (const id of ['brush', 'hose']) assert.equal(loaded.state.inventory.find(i => i.id === id).count, 1);
});

test('Developer reset reopens bonding actions for all owned horses and preserves earned progress', async t => {
  const { store, reopen } = await fixture(t);
  for (const horse of store.state.encounters.aetherion) await store.action('catch', { id: horse.id });
  await store.action('developer-settings', {
    'care.brushRequired': false,
    'care.hoseRequired': false,
    'care.soapCost': 0,
    'care.petCooldown': 10
  });
  const pet = (game, horse) => ({ ...receipt(game, horse), duration: 5000 });
  const feed = game => ({ ...receipt(game), food: 'apple', count: 1 });
  await store.action('care-pet', pet(store, store.state.horses[1]));
  t.mock.timers.tick(60000);
  await store.action('harvest-all');
  await store.action('care-groom', grooming(store, true));
  await store.action('care-pet', pet(store));
  await store.action('care-feed', feed(store));
  const staleFeed = feed(store);
  await assert.rejects(store.action('care-groom', grooming(store, false)), /today/);
  await assert.rejects(store.action('care-feed', staleFeed), /today/);
  await assert.rejects(store.action('care-pet', pet(store, store.state.horses[1])), /Ready in 9 min/);
  await assert.rejects(store.action('reset-care-actions'), /Enable Developer Settings/);
  await store.action('save-profile', { name: 'Keeper', about: 'i<3horses', avatarSeed: 11 });
  const before = store.snapshot();

  await store.action('reset-care-actions');
  const loaded = await reopen();
  const after = loaded.snapshot();
  for (const [index, horse] of after.horses.entries()) {
    assert.equal(horse.care, undefined);
    assert.deepEqual(horse.skills, before.horses[index].skills);
  }
  assert.deepEqual(after.horses[2], before.horses[2]);
  for (const key of ['inventory', 'quests', 'gold', 'settings']) assert.deepEqual(after[key], before[key]);
  assert.deepEqual(await loaded.action('reset-care-actions'), after);
  await assert.rejects(loaded.action('care-feed', staleFeed), /changed/);
  await loaded.action('care-groom', grooming(loaded, false));
  await loaded.action('care-pet', pet(loaded));
  await loaded.action('care-pet', pet(loaded, loaded.state.horses[1]));
  await loaded.action('care-feed', feed(loaded));
  assert.equal(loaded.state.horses[0].skills.bond.xp, before.horses[0].skills.bond.xp + 20);
});
