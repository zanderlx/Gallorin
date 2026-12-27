import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GameStore } from '../src/store.js';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { shoeTime, shoes, weeklyStock, cosmicRates, totalChance } from '../public/cosmic-rules.js';
import { horseCardRank } from '../public/horse-rank.js';
import { cosmicArtworkEye } from '../public/cosmic-types.js';
import { developerFields } from '../public/developer-registry.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
const minute = 60000;
const gold = 'gold-horseshoe';
const iron = 'iron-horseshoe';
async function fixture(t, cosmicRng = () => 0.5) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 5, 7, 12).getTime() });
  const directory = createRunDirectory('gallorin-cosmics-');
  t.after(() => rm(directory, { recursive: true, force: true }));
  const reopen = () => new GameStore(directory, catalog, defaults, { rng: () => 0, cosmicRng }).init();
  return { store: await reopen(), reopen, directory, tick: n => t.mock.timers.tick(n * minute) };
}
const visit = (store, locationId = 'aetherion') => store.action('visit', { locationId });
const buy = (store, id, count = 1) => store.action('checkout', { items: [{ id, count }] });
const use = (store, id) => store.action('use-horseshoe', { id });
const developer = store => store.action('save-profile', { name: 'Tester', about: 'i<3horses', avatarSeed: 1 });

test('Live roll adds a fourth horse, searches preserve it and taming removes only its bonus slot', async t => {
  const { store, tick, reopen } = await fixture(t, () => 0.0005);
  await visit(store);
  await store.tickCosmics({ zone: 'aetherion' });
  const initial = store.state.encounters.aetherion;
  assert.equal(initial.length, 3);
  assert.ok(initial.every(h => h.spawnPath === 'Wild'));
  tick(9);
  await store.tickCosmics();
  assert.equal(store.state.encounters.aetherion.length, 3);
  tick(1);
  await Promise.all([store.tickCosmics(), store.tickCosmics()]);
  const horses = store.state.encounters.aetherion;
  assert.equal(horses.length, 4);
  assert.deepEqual(horses.slice(0, 3), initial);
  const bonus = horses[3];
  assert.equal(bonus.specialSpawn, 'Solar');
  assert.equal(bonus.mutations[0].name, 'Solar');
  assert.equal(horseCardRank(bonus, store.getCatalog()).key, 'cosmic');
  assert.equal(bonus.palette.name, 'Solar');
  assert.ok(cosmicArtworkEye(bonus));
  await store.action('search', { locationId: 'aetherion' });
  await store.action('catch', { id: store.state.encounters.aetherion[0].id });
  const refreshed = store.state.encounters.aetherion;
  assert.equal(refreshed.length, 4);
  assert.equal(refreshed[0].spawnPath, 'Wild');
  assert.deepEqual(refreshed[3], bonus);
  await store.action('catch', { id: bonus.id, method: 'lasso' });
  const { state } = await reopen();
  assert.equal(state.horses[1].id, bonus.id);
  assert.equal(state.horses[1].specialSpawn, 'Solar');
  assert.equal(state.inventory[0].count, 3);
  assert.deepEqual(
    state.encounters.aetherion.map(h => h.id),
    refreshed.slice(0, 3).map(h => h.id)
  );
});

test('Waiting rolls survive restart, bind once to the next existing zone, cap globally and resume after sale', async t => {
  const { store, tick, reopen } = await fixture(t, () => 0.0015);
  await visit(store, 'hallowhoof');
  tick(29);
  await store.tickCosmics();
  assert.deepEqual(store.state.waitingCosmics, ['Lunar', 'Lunar']);
  tick(120);
  const loaded = await reopen();
  tick(9);
  await visit(loaded, 'hallowhoof');
  assert.equal(loaded.state.encounters.hallowhoof.length, 5);
  assert.ok(!loaded.state.waitingCosmics);
  await visit(loaded);
  await loaded.tickCosmics({ zone: 'aetherion' });
  tick(1);
  await loaded.tickCosmics();
  assert.equal(loaded.state.encounters.aetherion.length, 4);
  tick(60);
  await loaded.tickCosmics();
  assert.equal(loaded.nextBase, Infinity);
  await developer(loaded);
  await assert.rejects(loaded.action('force-cosmic'), /limit/);
  const horse = loaded.state.encounters.hallowhoof[3];
  await loaded.action('sell', { id: horse.id, tame: true, method: 'lasso' });
  assert.equal(loaded.state.sold[0].id, horse.id);
  assert.equal(loaded.state.encounters.hallowhoof.length, 4);
  tick(9);
  await loaded.tickCosmics();
  assert.equal(loaded.state.encounters.aetherion.length, 4);
  tick(1);
  await loaded.tickCosmics();
  assert.equal(loaded.state.encounters.aetherion.length, 5);
});

test('All four shoes check on activation, every five minutes and exactly once on expiry alongside ordinary rolls', async t => {
  let calls = 0;
  const { store, tick } = await fixture(t, () => {
    calls++;
    return 0.99;
  });
  await store.action('current-gold', { gold: 5000 });
  let elapsed = 0;
  for (const shoe of shoes) {
    await buy(store, shoe.id);
    const start = calls;
    await use(store, shoe.id);
    assert.equal(store.state.activeShoe.multiplier, shoe.multiplier);
    assert.equal(calls, start + 1);
    assert.equal(shoeTime(store.state.activeShoe), shoe.minutes + 'm 00s');
    tick(shoe.minutes);
    await store.tickCosmics();
    assert.equal(store.state.activeShoe, undefined);
    const ordinary = Math.floor((elapsed + shoe.minutes) / 10) - Math.floor(elapsed / 10);
    assert.equal(calls - start, 1 + shoe.minutes / 5 + ordinary);
    elapsed += shoe.minutes;
  }
});

test('Boost and ordinary checks use independent odds, no stacking, paused boost and no offline rolls', async t => {
  const rolls = [0.005, 0.5, 0.5, 0.002, 0.005];
  const { store, tick, reopen } = await fixture(t, () => rolls.shift());
  await store.action('current-gold', { gold: 2000 });
  await buy(store, iron);
  await buy(store, gold);
  await use(store, iron);
  assert.deepEqual(store.state.waitingCosmics, ['Blood Moon']);
  await assert.rejects(use(store, gold), /active/);
  assert.equal(store.state.inventory.find(i => i.id === gold).count, 1);
  tick(3);
  await store.tickCosmics({ closing: true });
  tick(1440);
  const loaded = await reopen();
  assert.equal(shoeTime(loaded.state.activeShoe), '12m 00s');
  tick(7);
  await loaded.tickCosmics();
  assert.equal(rolls.length, 2);
  tick(3);
  await loaded.tickCosmics();
  assert.deepEqual(loaded.state.waitingCosmics, ['Blood Moon', 'Lunar']);
  tick(2);
  await loaded.tickCosmics();
  assert.equal(loaded.state.activeShoe, undefined);
  assert.equal(loaded.state.waitingCosmics.length, 3);
  await assert.rejects(use(loaded, gold), /Tame/);
  assert.equal(rolls.length, 0);
});

test('Stock is weekly, checkout is atomic and neither selling nor restoring settings replenishes stock', async t => {
  const { store, reopen, tick } = await fixture(t);
  await assert.rejects(buy(store, gold), /enough gold/);
  await store.action('current-gold', { gold: 5000 });
  await buy(store, gold, 3);
  const loaded = await reopen();
  assert.equal(loaded.state.gold, 2000);
  assert.equal(weeklyStock(loaded.state, shoes[3]), 0);
  const before = loaded.snapshot();
  await assert.rejects(
    loaded.action('checkout', {
      items: [
        { id: iron, count: 1 },
        { id: gold, count: 1 }
      ]
    }),
    /stock/
  );
  assert.deepEqual(loaded.snapshot(), before);
  await loaded.action('sell-item', { id: gold, itemType: 'gear', count: 1, unitPrice: 5, total: 5 });
  await loaded.action('developer-settings', { 'cosmics.GoldStock': 3 });
  await assert.rejects(buy(loaded, gold), /stock/);
  tick(720);
  await buy(loaded, gold);
  assert.equal(weeklyStock(loaded.state, shoes[3]), 2);
  assert.equal(loaded.state.gold, 1005);
});

test('Daily, weekly and monthly claims award shoes once with configurable quantities', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('developer-settings', { 'cosmics.IronReward': 2 });
  for (const shoe of shoes) {
    const [period, group] = Object.entries(store.state.quests).find(([, q]) =>
      q.items.some(i => i.id === shoe.objective)
    );
    const quest = group.items.find(item => item.id === shoe.objective);
    quest.progress = quest.target;
    const claim = () => store.action('claim-quest', { id: quest.id, period, key: group.key });
    await claim();
    await assert.rejects(claim(), /no reward/);
  }
  assert.deepEqual(
    (await reopen()).state.inventory.slice(1).map(i => i.count),
    [2, 1, 1, 1]
  );
  assert.equal(store.state.shoePurchases, undefined);
  assert.equal((await reopen()).state.gold, 0);
});

test('Developer odds, interval, stock, duration and multiplier persist, validate and reset', async t => {
  const { store, tick, reopen } = await fixture(t, () => 0.5);
  await assert.rejects(store.action('force-cosmic'), /Enable Developer/);
  await developer(store);
  const change = {
    'cosmics.minutes': 1,
    'cosmics.IronMinutes': 1.5,
    'cosmics.IronBoost': 50,
    'cosmics.shoeInterval': 1,
    'cosmics.IronStock': 1,
    'cosmics.SolarChance': 51
  };
  await assert.rejects(store.action('developer-settings', { 'cosmics.SolarChance': 100 }), /100%/);
  await assert.rejects(store.action('developer-settings', { 'cosmics.IronMinutes': 0 }), /Invalid/);
  await store.action('developer-settings', change);
  const loaded = await reopen();
  tick(1);
  await loaded.tickCosmics();
  assert.deepEqual(loaded.state.waitingCosmics, ['Solar']);
  await loaded.action('current-gold', { gold: 120 });
  await buy(loaded, iron);
  await assert.rejects(buy(loaded, iron), /stock/);
  await use(loaded, iron);
  assert.equal(loaded.state.activeShoe.multiplier, 50);
  assert.equal(shoeTime(loaded.state.activeShoe), '1m 30s');
  await loaded.action('force-cosmic');
  assert.equal(loaded.state.waitingCosmics.length, 3);
  tick(1.5);
  await loaded.tickCosmics();
  assert.ok(!loaded.state.activeShoe);
  await loaded.action(
    'developer-settings',
    Object.fromEntries(
      developerFields(defaults)
        .filter(f => f.id in change)
        .map(f => [f.id, f.baseline])
    )
  );
  const reset = await reopen();
  assert.equal(totalChance(cosmicRates(reset.state.settings, reset.getCatalog().spawning)), 0.32);
  assert.equal(reset.state.settings.cosmics.IronMinutes, 15);
  assert.equal(reset.state.settings.cosmics.IronBoost, 2);
  assert.equal(reset.state.settings.cosmics.minutes, 10);
});

test('Previous bundled rates upgrade together, while an edited table stays intact', async t => {
  const { store, reopen, directory } = await fixture(t);
  const file = join(directory, 'config', 'spawn-settings.json');
  const settings = store.getCatalog().spawning;
  settings.cosmic[2].chance = settings.cosmic[3].chance = 0.05;
  await writeFile(file, JSON.stringify(settings));
  assert.equal(totalChance((await reopen()).getCatalog().spawning.cosmic), 0.32);
  settings.cosmic[0].chance = 0.3;
  await writeFile(file, JSON.stringify(settings));
  assert.deepEqual((await reopen()).getCatalog().spawning.cosmic, settings.cosmic);
});

test('Restoring a manual backup keeps remaining shoe time and never repeats the activation roll', async t => {
  let calls = 0;
  const { store, reopen, directory, tick } = await fixture(t, () => {
    calls++;
    return 0.5;
  });
  await store.action('current-gold', { gold: 60 });
  await buy(store, iron);
  await use(store, iron);
  tick(4);
  await store.action('backup');
  const file = (await readdir(join(directory, 'backups'))).find(name => name.startsWith('save-'));
  const backup = await readFile(join(directory, 'backups', file));
  tick(24 * 60);
  await writeFile(store.file, backup);
  const restored = await reopen();
  assert.equal(shoeTime(restored.state.activeShoe), '11m 00s');
  assert.equal(calls, 1);
  tick(1);
  await restored.tickCosmics();
  assert.equal(calls, 2);
  assert.equal(
    restored.state.inventory.find(i => i.id === iron),
    undefined
  );
});

test('A non-aligned boost rolls at expiry, and a failed bonus roll cannot cancel a simultaneous normal roll', async t => {
  const rolls = [0.99, 0.99, 0.99, 0.0005, 0.0005];
  const { store, tick } = await fixture(t, () => rolls.shift());
  await store.action('developer-settings', { 'cosmics.IronMinutes': 10.29 });
  await store.action('current-gold', { gold: 60 });
  await buy(store, iron);
  await use(store, iron);
  tick(10);
  await store.tickCosmics();
  assert.deepEqual(store.state.waitingCosmics, ['Solar']);
  tick(0.29);
  await store.tickCosmics();
  assert.deepEqual(store.state.waitingCosmics, ['Solar', 'Solar']);
  assert.equal(store.state.activeShoe, undefined);
  assert.equal(rolls.length, 0);
});
