import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { GameStore } from '../src/store.js';
import { refreshBonds, fulfillBond } from '../src/bonds.js';
import { bondItems } from '../public/bond-items.js';
import { preferences, preferenceXP, bondProgress, progressAfter, requestItems } from '../public/bond-rules.js';
import { itemCount } from '../public/store-items.js';
import { collectionCards } from '../public/pages.js';
import { developerFields } from '../public/developer-registry.js';
import { groomStages, careRules } from '../public/care-rules.js';
const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
const start = new Date(2026, 5, 1, 12).getTime();
async function fixture(t, rng = () => 0) {
  t.mock.timers.enable({ apis: ['Date'], now: start });
  const dir = createRunDirectory('bonds-');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const reopen = () => new GameStore(dir, catalog, defaults, { rng }).init();
  const store = await reopen();
  const result = await store.action('visit', { locationId: 'aetherion' });
  const id = result.encounters.aetherion[0].id;
  await store.action('catch', { id, name: 'Willow' });
  return { store, id, reopen };
}
test('Stable requests persist and redeem once, separately from quests and Care, with rollback', async t => {
  const { store, id, reopen } = await fixture(t);
  await store.action('developer-settings', { 'bond.chance': 100, 'bond.food': 100 });
  const state = await store.action('refresh-bonds');
  const { item, token } = state.bonds.offers[id];
  assert.notEqual(item, preferences(state.horses[0]).disliked);
  assert.match(
    collectionCards('all', state, '', 'name', catalog, 'asc', { filters: { request: true } }),
    /data-bond-request/
  );
  const payload = { item, id, token, xp: 99999 };
  await assert.rejects(store.action('fulfill-bond', payload), /available/);
  await store.action('complete-forage', {
    roundId: 'food',
    counts: { apple: 1000, carrot: 1000, peach: 1000, berry: 1000 }
  });
  const saved = await reopen();
  const before = saved.snapshot();
  const hold = t.mock.method(saved, 'persist', async () => {
    throw Error('simulated disk error');
  });
  await assert.rejects(saved.action('fulfill-bond', payload), /disk/);
  hold.mock.restore();
  assert.deepEqual(saved.state, before);
  for (const bad of [{ token: 'stale' }, { id: 'missing' }, { item: 'brush' }])
    await assert.rejects(saved.action('fulfill-bond', { ...payload, ...bad }));
  const both = await Promise.allSettled([saved.action('fulfill-bond', payload), saved.action('fulfill-bond', payload)]);
  assert.deepEqual(
    both.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  const loaded = (await reopen()).state;
  assert.equal(itemCount(loaded, item, 'food'), itemCount(before, item, 'food') - 1);
  assert.equal(loaded.horses[0].skills.bond.xp, bondItems(loaded).find(i => i.id === item).xp);
  assert.deepEqual(loaded.quests, before.quests);
  assert.deepEqual(loaded.horses[0].care, before.horses[0].care);
  assert.doesNotMatch(
    collectionCards('all', loaded, '', 'name', catalog, 'asc', { filters: { request: true } }),
    /data-bond-request/
  );
});
test('Clock respects expiry, daily cap, midnight, offline periods and selling', async t => {
  const { store, id, reopen } = await fixture(t);
  await store.action('developer-settings', {
    'bond.chance': 100,
    'bond.limit': 1,
    'bond.interval': 10,
    'bond.duration': 20
  });
  const initial = (await store.action('refresh-bonds')).bonds.offers[id];
  t.mock.timers.tick(20 * 60000);
  await assert.rejects(store.action('fulfill-bond', { id, token: initial.token, item: initial.item }), /no longer/);
  assert.equal((await store.action('refresh-bonds')).bonds.offers[id], undefined);
  t.mock.timers.tick(24 * 3600000);
  const loaded = await reopen();
  const updated = await loaded.action('refresh-bonds');
  assert.notEqual(updated.bonds.offers[id].token, initial.token);
  assert.equal(updated.horses[0].skills.bond.xp, 0);
  const sold = await loaded.action('sell', { id });
  assert.deepEqual(sold.bonds.offers, {});
});
test('Brush upgrades serve requests and normal Care. Soap loses one use per request', async t => {
  const { store, id, reopen } = await fixture(t);
  await store.action('current-gold', { gold: 150 });
  await store.action('checkout', {
    items: [
      { id: 'good-brush', count: 1 },
      { id: 'shampoo', count: 1 }
    ]
  });
  await store.action('developer-settings', { 'bond.food': 0, 'bond.chance': 100 });
  const { bonds } = await store.action('refresh-bonds');
  const offer = bonds.offers[id];
  assert.equal(offer.item, 'brush');
  assert.deepEqual(
    requestItems(store.state, offer).map(i => i.id),
    ['brush', 'good-brush', 'luxury-brush']
  );
  const contents = { id, token: offer.token, item: 'good-brush' };
  await assert.rejects(store.action('fulfill-bond', { ...contents, item: 'shampoo' }));
  await store.action('fulfill-bond', contents);
  assert.equal(itemCount(store.state, 'good-brush', 'gear'), 1);
  const stages = groomStages(false, careRules(store.state)).map(s => Array.from({ length: s.required }, (_, i) => i));
  await store.action('care-groom', {
    id,
    revision: store.state.horses[0].revision,
    key: store.state.quests.daily.key,
    stages,
    wash: false
  });
  assert.equal(store.state.horses[0].skills.bond.xp, 65);
  const loaded = await reopen();
  t.mock.timers.tick(30 * 60000);
  loaded.rng = () => 0.5;
  const next = (await loaded.action('refresh-bonds')).bonds.offers[id];
  await loaded.action('fulfill-bond', { id, token: next.token, item: 'shampoo' });
  assert.equal(itemCount(loaded.state, 'shampoo', 'gear'), 1);
  assert.equal(loaded.state.inventory.find(i => i.id === 'shampoo').wear, 1);
  assert.equal(loaded.state.inventory.find(i => i.id === 'good-brush').wear, 2);
  assert.deepEqual(loaded.state.horses[0].skills.bond, { level: 0, xp: 115 });
});
test('Older progress, preference unlocks, developer changes, reset and final cap', async t => {
  const { store, reopen } = await fixture(t);
  const old = store.snapshot();
  old.horses[0].skills.bond = { level: 2, xp: 700 };
  await writeFile(store.file, JSON.stringify(old));
  const loaded = await reopen();
  const horse = loaded.state.horses[0];
  assert.deepEqual(horse.skills.bond, { level: 3, xp: 175 });
  const p = preferences(horse);
  const food = bondItems(loaded.state).find(i => i.id === p.favorite);
  assert.equal(preferenceXP(horse, food, loaded.state), food.xp * 2);
  await loaded.action('developer-settings', { 'bond.favorite': 50, 'bond.level4': 100 });
  const changed = await reopen();
  assert.equal(preferenceXP(horse, food, changed.state), Math.round(food.xp * 1.5));
  assert.deepEqual(changed.state.horses[0].skills.bond, { level: 4, xp: 75 });
  assert.deepEqual(preferences(changed.state.horses[0]), p);
  const fields = developerFields().filter(f => f.category === 'Bond');
  await changed.action('developer-settings', Object.fromEntries(fields.map(f => [f.id, f.baseline])));
  const reset = await reopen();
  assert.equal(preferenceXP(horse, food, reset.state), food.xp * 2);
  assert.equal(bondProgress(reset.state.horses[0].skills.bond, reset.state).xpNeeded, 1250);
  assert.deepEqual(progressAfter({ level: 10, xp: 33995 }, reset.state, 100), {
    value: { level: 10, xp: 34000 },
    xp: 5
  });
  await assert.rejects(reset.action('developer-settings', { 'bond.chance': 101 }));
});
test('Active cap, gift eligibility and rare gift inventory', () => {
  const state = {
    settings: { bond: { chance: 100, active: 2, gift: 100, rareGift: 100 } },
    horses: Array.from({ length: 12 }, (_, i) => ({ id: String(i), skills: { bond: { level: 9, xp: 0 } } }))
  };
  refreshBonds(state, start, () => 0);
  assert.equal(Object.keys(state.bonds.offers).length, 2);
  const [id, offer] = Object.entries(state.bonds.offers)[0];
  assert.equal(offer.gift, true);
  fulfillBond(state, { id, token: offer.token }, start);
  assert.equal(state.inventory[0].rarity, 'epic');
  assert.equal(state.inventory[0].count, 1);
  assert.throws(() => fulfillBond(state, { id, token: offer.token }, start));
});
test('Compendium item creation, custom crops, feeding, purchasing and restoring bundled defaults', async t => {
  const { store, reopen, id } = await fixture(t, () => 0.995);
  const pear = {
    name: 'Pear',
    art: 'apple',
    crop: 'apple',
    type: 'food',
    xp: 75,
    weight: 1000,
    consumed: true,
    enabled: true,
    rarity: 'rare',
    shop: true,
    garden: true,
    foraging: true,
    price: 25
  };
  await assert.rejects(store.action('save-bond-item', { ...pear, xp: -1 }));
  await store.action('save-bond-item', pear);
  const custom = store.state.bondItems[0].id;
  await store.action('save-bond-item', { id: 'brush', xp: 200, weight: 1, consumed: false, enabled: true });
  assert.equal(bondItems(store.state).find(i => i.id === 'brush').xp, 200);
  await store.action('save-bond-item', { id: 'brush', reset: true });
  const saved = await reopen();
  assert.equal(bondItems(saved.state).find(i => i.id === 'brush').xp, 25);
  await saved.action('current-gold', { gold: 25 });
  await saved.action('buy-item', { id: custom });
  assert.equal(saved.state.gold, 0);
  await assert.rejects(saved.action('buy-item', { id: custom }), /enough gold/);
  await saved.action('harvest-all');
  const total = itemCount(saved.state, custom, 'food');
  assert.ok(total > 1);
  await saved.action('complete-forage', { roundId: 'custom', counts: { apple: 100 } });
  assert.ok(itemCount(saved.state, custom, 'food') > total);
  await saved.action('care-feed', {
    id,
    revision: saved.state.horses[0].revision,
    key: saved.state.quests.daily.key,
    food: custom,
    count: 1
  });
  assert.equal((await reopen()).state.horses[0].skills.bond.xp, 10);
});

test('Manual generation requires the admin tools, respects limits and never replaces an active request', async t => {
  const { store, id, reopen } = await fixture(t);
  await store.action('developer-settings', { 'bond.chance': 0, 'bond.limit': 1 });
  await assert.rejects(store.action('generate-bonds'), /Developer Settings/);
  await store.action('save-profile', { name: 'Keeper', about: 'i<3horses', avatarSeed: 1 });
  const first = await store.action('generate-bonds');
  assert.ok(first.bonds.offers[id]);
  const saved = await reopen();
  const again = await saved.action('generate-bonds');
  assert.deepEqual(again.bonds.offers, first.bonds.offers);
  t.mock.timers.tick(5 * 3600000);
  assert.deepEqual((await saved.action('generate-bonds')).bonds.offers, {});
});
