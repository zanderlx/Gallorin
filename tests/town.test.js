import test from 'node:test';
import assert from 'node:assert/strict';
import { rm, readFile, writeFile, readdir, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { horseSalePrice } from '../public/sale-pricing.js';
import { spawnHorse } from '../src/spawning.js';
import { GameStore } from '../src/store.js';
import { generalStorePage } from '../public/general-store.js';
import { gardenPage } from '../public/garden.js';
import { gardenPlants, ownedPlots, nextPlot, seeds } from '../public/orchard.js';
import { storeItems, purchasePrice } from '../public/store-items.js';
import { developerPage } from '../public/developer-settings.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t, rng = () => 0.5) {
  const directory = createRunDirectory('gallorin-town-');
  t.after(() => rm(directory, { recursive: true, force: true }));
  const reopen = () => new GameStore(directory, catalog, defaults, { rng }).init();
  return { store: await reopen(), reopen, directory };
}

test('Town pricing, harvest overrides and running timers survive reload and reset', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { store, reopen } = await fixture(t);
  const settings = { freePlots: 6 };
  for (const [index, item] of storeItems.entries()) settings['price-' + item.id] = index;
  for (const [index, { crop }] of seeds.entries()) {
    settings['minutes-' + crop] = (index + 1) / 10;
    settings['yield-' + crop] = index + 4;
    settings['sale-' + ({ flower: 'daylily', berry: 'strawberry' }[crop] ?? crop)] = index + 12;
  }
  await store.action('town-settings', settings);
  await store.action('current-gold', { gold: 105 });
  await store.action('checkout', { items: storeItems.map(({ id }) => ({ id, count: 1 })) });
  assert.equal(store.state.gold, 0);
  assert.deepEqual(
    store.state.transactions.slice(-15).map(row => row.unitPrice),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
  );
  for (const [i, seed] of seeds.entries()) await store.action('plant-seed', { id: seed.id, plot: i + 1 });
  await store.action('harvest-all');
  const loaded = await reopen();
  assert.deepEqual(loaded.state.settings.town, settings);
  assert.match(developerPage(loaded.state), /name="yield-carrot"[^>]*value="5"/);
  for (const [index, { crop }] of seeds.entries()) {
    t.mock.timers.tick(5999);
    const id = { flower: 'daylily', berry: 'strawberry' }[crop] ?? crop;
    const plant = loaded.state.garden.trees[index];
    await assert.rejects(loaded.action('harvest-plot', { id: plant.id }), /not ready/);
    t.mock.timers.tick(1);
    await loaded.action('harvest-plot', { id: plant.id });
    assert.equal(loaded.state.inventory.find(i => i.id === id).count, index === 0 ? 8 : index + 4);
    await loaded.action('sell-food', { id, count: 1, unitPrice: index + 12 });
    assert.equal(loaded.state.transactions.at(-1).amount, index + 12);
  }
  await loaded.action('town-settings', {});
  const reset = await reopen();
  assert.match(gardenPage(reset.state), /Ready in 14:30/);
  assert.match(generalStorePage(reset.state), /60g/);
  await reset.action('sell-food', { id: 'apple', count: 1, unitPrice: 2 });
  assert.equal(ownedPlots(reset.state).size, 6);
});

test('Plot allowance changes preserve purchases, including plots inside a later free range', async t => {
  const { store, reopen } = await fixture(t);
  const prices = { firstPlotPrice: 27, plotIncrement: 13 };
  await store.action('current-gold', { gold: 67 });
  await store.action('town-settings', { ...prices, freePlots: 1 });
  for (const [plot, price] of [
    [1, 27],
    [2, 40]
  ]) {
    assert.deepEqual(nextPlot(ownedPlots(store.state), store.state), { index: plot, price });
    await store.action('buy-plot', { plot });
  }
  assert.equal(store.state.gold, 0);
  await store.action('town-settings', { freePlots: 12 });
  assert.equal(ownedPlots(store.state).size, 12);
  await store.action('town-settings', { ...prices, freePlots: 1 });
  const { state } = await reopen();
  assert.deepEqual(nextPlot(ownedPlots(state), state), { index: 3, price: 53 });
});
test('Invalid town settings leave the save untouched', async t => {
  const { store } = await fixture(t);
  const before = store.snapshot();
  for (const invalid of [
    { freePlots: 0 },
    { firstPlotPrice: -1 },
    { plotIncrement: 1.5 },
    { 'minutes-apple': 0.01 },
    { 'yield-berry': 0 },
    { 'price-soap': true },
    { 'sale-peach': null },
    { unknown: 5 },
    []
  ]) {
    await assert.rejects(store.action('town-settings', invalid), /Invalid/);
    assert.deepEqual(store.snapshot(), before);
  }
});

test('Existing players receive five ordinary lassos once, even with no inventory or gold', async t => {
  const { store, reopen, directory } = await fixture(t);
  const legacy = store.snapshot();
  delete legacy.starterLassosGranted;
  delete legacy.inventory;
  delete legacy.settings.startingLassos;
  legacy.gold = 0;
  await writeFile(store.file, JSON.stringify(legacy));

  const upgraded = await reopen();
  assert.equal(upgraded.state.gold, 0);
  assert.deepEqual(upgraded.state.inventory, [{ id: 'lasso', name: 'Lassos', type: 'gear', count: 5 }]);
  const backups = join(directory, 'backups');
  const grants = async () => (await readdir(backups)).filter(name => name.startsWith('pre-starter-lassos-'));
  const [backup] = await grants();
  assert.deepEqual(JSON.parse(await readFile(join(backups, backup), 'utf8')), legacy);

  const loaded = await reopen();
  assert.deepEqual(loaded.state.inventory, upgraded.state.inventory);
  await loaded.action('visit', { locationId: 'aetherion' });
  await loaded.action('catch', { id: loaded.state.encounters.aetherion[0].id, method: 'lasso' });
  await loaded.action('delete-item', { id: 'lasso', itemType: 'gear', count: 4 });
  const final = await reopen();
  assert.deepEqual(final.state.inventory, []);
  assert.equal(final.state.horses.length, 1);
  assert.deepEqual(await grants(), [backup]);
});

test('The one-time upgrade adds to owned lassos and preserves other items', async t => {
  const { store, reopen } = await fixture(t);
  const legacy = store.snapshot();
  delete legacy.starterLassosGranted;
  const apple = { id: 'apple', name: 'Red Apples', type: 'food', count: 2 };
  legacy.inventory.push(apple);
  await writeFile(store.file, JSON.stringify(legacy));
  const upgraded = await reopen();
  assert.deepEqual(upgraded.state.inventory, [{ ...legacy.inventory[0], count: 10 }, apple]);
  assert.deepEqual((await reopen()).state.inventory, upgraded.state.inventory);
});

test('Starting lassos follow the local configuration only when a new player is created', async t => {
  const { store, reopen, directory } = await fixture(t);
  await store.action('delete-item', { id: 'lasso', itemType: 'gear', count: 2 });
  for (const startingLassos of [9, 0, 5]) {
    await store.action('developer-settings', { startingLassos });
    const current = await reopen();
    assert.equal(current.state.settings.startingLassos, startingLassos);
    assert.equal(current.state.inventory[0].count, 3);
    // Simulate a fresh player with the same configuration without removing a save.
    const fresh = join(directory, 'fresh-' + startingLassos);
    await cp(join(directory, 'config'), join(fresh, 'config'), { recursive: true });
    const player = await new GameStore(fresh, catalog, defaults).init();
    assert.equal(player.state.settings.startingLassos, startingLassos);
    const reopened = await new GameStore(fresh, catalog, defaults).init();
    assert.deepEqual(reopened.state.inventory, player.state.inventory);
    assert.deepEqual(
      player.state.inventory,
      startingLassos ? [{ id: 'lasso', type: 'gear', name: 'Lassos', count: startingLassos }] : []
    );
  }
});

test('Custom costs persist, reject insufficient payment and charge only on successful capture', async t => {
  const { store, reopen } = await fixture(t);
  for (const changes of [
    { lassosPerTame: 0 },
    { applesPerTame: 1.5 },
    { startingLassos: -1 },
    { startingLassos: 1000001 }
  ]) {
    await assert.rejects(store.action('developer-settings', changes), /Invalid/);
  }
  await store.action('developer-settings', { lassosPerTame: 3, applesPerTame: 4 });
  await store.action('visit', { locationId: 'aetherion' });
  await store.action('harvest-all');
  const loaded = await reopen();
  const [a, b, c] = loaded.state.encounters.aetherion;
  await assert.rejects(loaded.action('catch', { id: a.id, method: 'apples' }), /4 apples/);
  await loaded.action('catch', { id: a.id, method: 'lasso' });
  assert.equal(loaded.state.inventory[0].count, 2);
  await assert.rejects(loaded.action('catch', { id: b.id, method: 'lasso' }), /3 lassos/);
  loaded.state.inventory.push({ id: 'green-apple', type: 'food', name: 'Green Apples', count: 2 });
  await loaded.action('catch', { id: b.id, method: 'apples' });
  assert.deepEqual(
    loaded.state.inventory.map(item => [item.id, item.count]),
    [
      ['lasso', 2],
      ['green-apple', 1]
    ]
  );
  await loaded.action('developer-settings', { lassosPerTame: 1, applesPerTame: 3 });
  await loaded.action('catch', { id: c.id, method: 'lasso' });
  assert.equal((await reopen()).state.inventory[0].count, 1);
});

test('Selling during taming pays once, keeps the stable unchanged and refills only the sold slot', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('visit', { locationId: 'aetherion' });
  const [a, b, c] = store.state.encounters.aetherion;
  await store.action('catch', { id: a.id, method: 'lasso' });
  await store.action('developer-settings', { stableCapacity: 1, ignoreStableLimit: false, sellOnTameEnabled: false });
  const loaded = await reopen();
  const sale = { tame: true, id: b.id, method: 'apples', name: 'Cider' };
  await assert.rejects(loaded.action('sell', sale), /disabled/);
  await loaded.action('developer-settings', { sellOnTameEnabled: defaults.sellOnTameEnabled });
  const reset = await reopen();
  const before = reset.snapshot();
  await assert.rejects(reset.action('sell', sale), /3 apples/);
  await assert.rejects(reset.action('sell', { ...sale, method: 'free' }), /enabled/);
  assert.deepEqual(reset.snapshot(), before);
  await reset.action('harvest-apple-tree', { id: 'permanent' });
  const price = horseSalePrice(b, reset.state.settings).total;
  const results = await Promise.allSettled([reset.action('sell', sale), reset.action('sell', sale)]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  const { state } = await reopen();
  assert.deepEqual(state.inventory, before.inventory);
  assert.deepEqual(state.horses, before.horses);
  assert.equal(state.gold, before.gold + price);
  assert.equal(state.sold.length, 1);
  assert.equal(state.sold[0].id, b.id);
  assert.equal(state.sold[0].name, 'Cider');
  assert.ok(state.sold[0].caughtAt);
  assert.equal(state.transactions.at(-1).amount, price);
  assert.equal(state.encounters.aetherion[0].id, before.encounters.aetherion[0].id);
  assert.notEqual(state.encounters.aetherion[1].id, b.id);
  assert.equal(state.encounters.aetherion[2].id, c.id);
  await reset.action('sell', { tame: true, id: c.id, method: 'lasso' });
  assert.equal(reset.state.inventory[0].count, 3);
  await reset.action('developer-settings', { appleTamingEnabled: false, lassoTamingEnabled: false });
  await reset.action('sell', { tame: true, id: state.encounters.aetherion[0].id, method: 'free' });
  assert.equal((await reopen()).state.inventory[0].count, 3);
});

test('Five starter lassos are granted once and only successful wild captures consume them', async t => {
  const { store, reopen } = await fixture(t);
  assert.deepEqual(store.state.inventory, [{ id: 'lasso', name: 'Lassos', type: 'gear', count: 5 }]);
  await store.action('visit', { locationId: 'aetherion' });
  const id = store.state.encounters.aetherion[0].id;
  const before = store.snapshot();
  for (const method of ['free', 'invalid', 'apples']) await assert.rejects(store.action('catch', { id, method }));
  await assert.rejects(store.action('catch', { id, method: 'lasso', name: 'x'.repeat(61) }));
  assert.deepEqual(store.snapshot(), before);
  const results = await Promise.allSettled([
    store.action('catch', { id, method: 'lasso' }),
    store.action('catch', { id, method: 'lasso' })
  ]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  assert.equal(store.state.inventory[0].count, 4);
  await store.action('sell', { id });
  assert.equal(store.state.inventory[0].count, 4);
  await store.action('delete-item', { id: 'lasso', itemType: 'gear', count: 4 });
  const loaded = await reopen();
  assert.deepEqual(loaded.state.inventory, []);
  const wild = loaded.state.encounters.aetherion[0];
  await assert.rejects(loaded.action('catch', { id: wild.id }), /1 lasso/);
  await assert.rejects(loaded.action('sell', { id: wild.id, method: 'lasso' }), /My Horses/);
  await loaded.action('harvest-apple-tree', { id: 'permanent' });
  await loaded.action('catch', { id: wild.id, method: 'apples' });
  assert.deepEqual((await reopen()).state.inventory, []);
});

test('Taming switches persist, combine apple varieties common first, and restore free taming together', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('visit', { locationId: 'aetherion' });
  const [a, b, c] = store.state.encounters.aetherion;
  store.state.inventory.push(
    ...['pink-apple', 'green-apple', 'apple'].map(id => ({ id, type: 'food', name: id, count: 2 }))
  );
  const settings = changes => store.action('settings', { ...store.state.settings, ...changes });
  await assert.rejects(settings({ appleTamingEnabled: 1 }), /Taming settings/);
  await settings({ lassoTamingEnabled: false });
  await assert.rejects(store.action('catch', { id: a.id, method: 'lasso' }), /enabled/);
  await store.action('catch', { id: a.id, method: 'apples' });
  assert.deepEqual(
    store.state.inventory.map(item => [item.id, item.count]),
    [
      ['lasso', 5],
      ['pink-apple', 2],
      ['green-apple', 1]
    ]
  );
  await store.action('catch', { id: b.id, method: 'apples' });
  assert.equal(store.state.inventory.length, 1);
  await settings({ lassoTamingEnabled: true, appleTamingEnabled: false });
  await assert.rejects(store.action('catch', { id: c.id, method: 'apples' }), /enabled/);
  await settings({ lassoTamingEnabled: false });
  const loaded = await reopen();
  await loaded.action('catch', { id: c.id, method: 'free' });
  assert.deepEqual(loaded.state.inventory, store.state.inventory);
});

test('Only the next plot can be bought. Unlocks cost more and survive reloading and clearing', async t => {
  const { store, reopen } = await fixture(t);
  const view = gardenPage(store.state);
  assert.equal((view.match(/data-lock="next"/g) || []).length, 1);
  assert.equal((view.match(/data-lock="later"/g) || []).length, 6);
  assert.match(view, /Unlock · 400g/);
  assert.doesNotMatch(view, /650g/);
  await assert.rejects(store.action('buy-plot', { plot: 3 }), /gold/);
  await store.action('current-gold', { gold: 1650 });
  await store.action('buy-item', { id: 'apple-tree-seed' });
  await assert.rejects(store.action('plant-apple-tree', { plot: 3 }), /Buy/);
  for (const plot of [0, 1, 2, 4, -1, 3.5, '3']) await assert.rejects(store.action('buy-plot', { plot }), /next/);
  const results = await Promise.allSettled([
    store.action('buy-plot', { plot: 3 }),
    store.action('buy-plot', { plot: 3 })
  ]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  assert.equal(store.state.gold, 650);
  await store.action('plant-apple-tree', { plot: 3 });
  const plantId = store.state.garden.trees[0].id;
  await store.action('clear-plot', { plot: 3, plantId });
  const loaded = await reopen();
  assert.match(gardenPage(loaded.state), /Unlock · 650g/);
  await loaded.action('buy-plot', { plot: 4, price: 0 });
  assert.equal(loaded.state.gold, 0);
  assert.match(gardenPage(loaded.state), /Unlock · 900g/);
  assert.deepEqual(
    loaded.state.transactions.slice(-2).map(t => t.amount),
    [-400, -650]
  );
});

test('Replacement protects the permanent tree, preserves old plots and only spends seeds on success', async t => {
  const { store, reopen } = await fixture(t);
  store.state.garden = {
    trees: [
      { id: 'one', plantedAt: 1 },
      { id: 'two', plantedAt: 1 },
      { id: 'three', plot: 5, plantedAt: 1 }
    ]
  };
  await store.action('current-gold', { gold: 100 });
  await store.action('buy-item', { id: 'flower-seed' });
  const before = store.snapshot();
  for (const type of ['clear-plot', 'replace-plant']) {
    await assert.rejects(store.action(type, { plot: 0, plantId: 'permanent', id: 'flower-seed' }), /permanent/);
    await assert.rejects(store.action(type, { plot: 1, plantId: 'stale', id: 'flower-seed' }), /changed/);
  }
  await assert.rejects(store.action('replace-plant', { plot: 1, plantId: 'one', id: 'carrot-seed' }), /Not enough/);
  assert.deepEqual(store.snapshot(), before);
  await store.action('replace-plant', { plot: 1, plantId: 'one', id: 'flower-seed' });
  assert.equal(store.state.inventory.find(i => i.id === 'apple').count, 3);
  assert.ok(!store.state.inventory.some(i => i.id === 'flower-seed'));
  await store.action('clear-plot', { plot: 5, plantId: 'three' });
  const loaded = await reopen();
  assert.equal(loaded.state.garden.trees.find(t => t.id === 'two').plot, 2);
  assert.equal(loaded.state.garden.trees.find(t => t.plot === 1).crop, 'flower');
  assert.ok(loaded.state.garden.unlocked.includes(5));
  assert.match(gardenPage(loaded.state), /Unlock · 650g/);
});

test('Garden rows persist and reset without moving existing plants', async t => {
  const { store, reopen } = await fixture(t);
  const key = 'town.gardenRows';
  for (const rows of [0, 1.5, 5])
    await assert.rejects(store.action('developer-settings', { [key]: rows }), /Rows per page/i);
  await store.action('developer-settings', { [key]: 3, 'town.freePlots': 12 });
  store.state.inventory.push({ id: 'apple-tree-seed', type: 'materials', count: 1 });
  await store.action('plant-apple-tree', { plot: 11 });
  const loaded = await reopen();
  assert.equal(gardenPage(loaded.state).match(/data-plot=/g).length, 15);
  const page = gardenPage(loaded.state);
  assert.match(page, /data-slot="11"[^>]*data-plot="[^"]+"[^>]*>[\s\S]*?<span class="plot-sign">Apple Tree<small/);
  assert.doesNotMatch(page, /Apple Tree · 12/);
  await loaded.action('developer-settings', { [key]: 2 });
  const reset = (await reopen()).state;
  assert.equal(gardenPage(reset).match(/data-plot=/g).length, 10);
  assert.match(gardenPage(reset), /1 \/ 2/);
  assert.equal(reset.garden.trees[0].plot, 11);
});

test('Unlocking ten plots opens another page and Harvest All includes both pages', async t => {
  const { store, reopen } = await fixture(t);
  store.state.inventory.push({ id: 'apple-tree-seed', type: 'materials', count: 6 });
  await store.action('current-gold', { gold: 15250 });
  await assert.rejects(store.action('plant-apple-tree', { plot: 12 }), /empty plot/);
  for (let plot = 3; plot < 9; plot++) await store.action('buy-plot', { plot });
  assert.doesNotMatch(gardenPage(store.state), /data-turn/);
  await store.action('buy-plot', { plot: 9 });
  assert.match(gardenPage(store.state), /1 \/ 2/);
  for (let plot = 10; plot <= 12; plot++) await store.action('buy-plot', { plot });
  for (const plot of [5, 2, 1, 3, 4, 12]) await store.action('plant-apple-tree', { plot });
  const loaded = await reopen();
  assert.match(gardenPage(loaded.state), /1 \/ 2/);
  for (const tree of loaded.state.garden.trees) tree.plantedAt -= 900000;
  await loaded.action('harvest-all');
  assert.equal(loaded.state.inventory.find(item => item.id === 'apple').count, 21);
});

test('Five seed varieties regrow into existing food stacks and can be sold', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { store, reopen } = await fixture(t);
  const ids = ['apple-tree-seed', 'carrot-seed', 'flower-seed', 'peach-tree-seed', 'berry-bush-seed'];
  await store.action('current-gold', { gold: 2980 });
  await store.action('checkout', { items: ids.map(id => ({ id, count: 1 })) });
  await assert.rejects(store.action('plant-seed', { id: 'lasso', plot: 1 }), /seed/);
  for (const plot of [3, 4, 5]) await store.action('buy-plot', { plot });
  for (const [index, id] of ids.entries()) await store.action('plant-seed', { id, plot: index + 1 });
  assert.equal(store.state.inventory.length, 1);
  const loaded = await reopen();
  const id = loaded.state.garden.trees[1].id;
  await assert.rejects(loaded.action('harvest-plot', { id }), /not ready/);
  t.mock.timers.tick(900000);
  await loaded.action('harvest-plot', { id });
  await loaded.action('harvest-all');
  const food = () =>
    Object.fromEntries(loaded.state.inventory.filter(i => i.type === 'food').map(i => [i.id, i.count]));
  assert.deepEqual(food(), { apple: 6, carrot: 3, daylily: 3, peach: 3, strawberry: 3 });
  await loaded.action('sell-food', { id: 'peach', count: 3 });
  assert.equal(loaded.state.gold, 6);
  t.mock.timers.tick(900000);
  await loaded.action('harvest-all');
  assert.deepEqual(food(), { apple: 12, carrot: 6, daylily: 6, peach: 3, strawberry: 6 });
});

test('Garden grows offline, persists each tree and credits each harvest only once', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { store, reopen } = await fixture(t);
  const harvest = (s, id = 'permanent') => s.action('harvest-apple-tree', { id });
  assert.match(gardenPage(store.state), /Ready to pick/);
  await assert.rejects(store.action('plant-apple-tree'), /Not enough/);
  await assert.rejects(harvest(store, 'unknown'), /not ready/);
  await harvest(store);
  assert.equal(store.state.inventory.find(item => item.id === 'apple').count, 3);
  await store.action('sell-food', { id: 'apple', count: 3 });
  assert.equal(store.state.gold, 6);
  await store.action('current-gold', { gold: 600 });
  await store.action('buy-item', { id: 'apple-tree-seed' });
  t.mock.timers.tick(1000);
  await assert.rejects(store.action('plant-apple-tree', { plot: 0 }), /empty plot/);
  await store.action('plant-apple-tree', { plot: 2 });
  assert.equal((gardenPage(store.state).match(/data-plot=/g) || []).length, 10);
  assert.equal((await reopen()).state.garden.trees[0].plot, 2);
  assert.ok(!store.state.inventory.some(item => item.id === 'apple-tree-seed'));
  const tree = gardenPlants(store.state)[1];
  assert.equal(tree.plantedAt, Date.now());
  assert.match(gardenPage(store.state), /Ready in 15:00/);
  t.mock.timers.tick(899000);
  const loaded = await reopen();
  await assert.rejects(harvest(loaded, tree.id), /not ready/);
  const results = await Promise.allSettled([harvest(loaded), harvest(loaded)]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  t.mock.timers.tick(1000);
  await harvest(loaded, tree.id);
  assert.equal(loaded.state.inventory.find(item => item.id === 'apple').count, 6);
  assert.equal(gardenPlants(loaded.state)[1].plantedAt, tree.plantedAt);
  await assert.rejects(harvest(loaded, tree.id), /not ready/);
  t.mock.timers.tick(900000);
  await loaded.action('harvest-all');
  assert.equal(loaded.state.inventory.find(item => item.id === 'apple').count, 12);
  await assert.rejects(loaded.action('harvest-all'), /not ready/);
  assert.equal(gardenPlants(loaded.state).length, 2);
});

test('Checkout rejects invalid lines atomically and calculates prices on the server', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('current-gold', { gold: 160 });
  const first = { id: 'lasso', count: 2, price: 0 };
  const before = store.snapshot();
  for (const line of [
    first,
    { id: 'unknown', count: 1 },
    { id: 'hose', count: 2 },
    { id: 'soap', count: -1 },
    { id: 'soap', count: 1.1 },
    null
  ]) {
    await assert.rejects(store.action('checkout', { items: [first, line] }));
    assert.deepEqual(store.snapshot(), before);
  }
  await store.action('checkout', { items: [first, { id: 'soap', count: 4 }] });
  const saved = await reopen();
  assert.equal(saved.state.gold, 0);
  assert.deepEqual(
    saved.state.inventory.map(i => i.count),
    [7, 4]
  );
  assert.deepEqual(
    saved.state.transactions.slice(-2).map(t => t.amount),
    [-120, -40]
  );
});
test('General Store sells one item at its listed price and persists purchases', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('delete-item', { id: 'lasso', itemType: 'gear', count: 5 });
  const prices = {
    lasso: 60,
    'apple-tree-seed': 600,
    'carrot-seed': 120,
    'flower-seed': 100,
    'peach-tree-seed': 90,
    'berry-bush-seed': 120,
    brush: 20,
    hose: 40,
    soap: 10,
    'good-brush': 240,
    'luxury-brush': 1200,
    shampoo: 80,
    conditioner: 360,
    'reinforced-hose': 320,
    'enchanted-hose': 1440,
    'iron-horseshoe': 60,
    'silver-horseshoe': 150,
    'crystal-horseshoe': 400,
    'gold-horseshoe': 1000
  };
  assert.equal((generalStorePage(store.state).match(/data-product=/g) || []).length, 19);
  await store.action('current-gold', { gold: 6470 });
  for (const [id, price] of Object.entries(prices)) {
    const before = store.state.gold;
    await store.action('buy-item', { id, price: 0, count: 50 });
    assert.equal(store.state.gold, before - price);
    assert.equal(store.state.inventory.at(-1).count, 1);
    assert.equal(store.state.transactions.at(-1).amount, -price);
  }
  const results = await Promise.allSettled([
    store.action('buy-item', { id: 'lasso' }),
    store.action('buy-item', { id: 'lasso' })
  ]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  assert.equal(store.state.gold, 0);
  assert.equal(store.state.inventory.length, 19);
  assert.equal(store.state.inventory[0].count, 2);
  assert.match(generalStorePage(store.state), /2 owned/);
  const saved = store.snapshot();
  await assert.rejects(store.action('buy-item', { id: 'invalid' }), /General Store/);
  await assert.rejects(store.action('buy-item', { id: 'soap' }), /enough gold/);
  assert.deepEqual((await reopen()).state.inventory, saved.inventory);
  assert.deepEqual(store.snapshot(), saved);
});
test('Berry art stays the same while each item rolls within the berry family', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  let roll = () => 0.5;
  const { store, reopen } = await fixture(t, () => roll());
  await store.action('current-gold', { gold: 120 });
  await store.action('buy-item', { id: 'berry-bush-seed' });
  await store.action('plant-seed', { id: 'berry-bush-seed', plot: 1 });
  const { id } = store.state.garden.trees[0];
  const receipt = {};
  const pick = s => s.action('harvest-plot', { id }, receipt);
  t.mock.timers.tick(900000);
  assert.match(gardenPage(store.state), /data-crop="berry"[^>]*>\s*<img[^>]+\/strawberry\.webp/);
  const rolls = [0.79, 0.81, 0.98];
  roll = () => rolls.shift() ?? 0.5;
  await pick(store);
  assert.deepEqual(receipt.harvest, [
    { id: 'strawberry', name: 'Strawberries', count: 1 },
    { id: 'mint', name: 'Mint', count: 1 },
    { id: 'pineberry', name: 'Pineberries', count: 1 }
  ]);
  const loaded = await reopen();
  for (const variant of ['strawberry', 'mint', 'pineberry']) {
    assert.equal(loaded.state.inventory.find(item => item.id === variant).count, 1);
  }
  await loaded.action('town-settings', { 'weight-pineberry': 1000 });
  const tuned = await reopen();
  t.mock.timers.tick(900000);
  await pick(tuned);
  assert.equal(tuned.state.inventory.find(item => item.id === 'pineberry').count, 4);
  await tuned.action('town-settings', {});
  const reset = await reopen();
  t.mock.timers.tick(900000);
  await pick(reset);
  assert.equal(reset.state.inventory.find(item => item.id === 'strawberry').count, 4);
});

test('Previous default prices upgrade once without rewriting active goals, transactions or worn equipment', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('current-gold', { gold: 500 });
  await store.action('buy-item', { id: 'good-brush' });
  const old = store.snapshot();
  delete old.economyVersion;
  old.settings.sellingPrice = 50;
  old.settings.saleModifiers = { traitBonus: 8, mutationBonus: 75, solarMultiplier: 10, astralMultiplier: 30 };
  old.settings.itemSalePrices = { common: 5, rare: 15, epic: 25 };
  old.settings.town = { 'price-lasso': 7, 'sale-apple': 0 };
  old.quests.weekly.items.find(i => i.id === 'dailies').target = 3;
  const brush = old.inventory.find(i => i.id === 'good-brush');
  Object.assign(brush, { price: 75, wear: 4 });
  await writeFile(store.file, JSON.stringify(old));
  const migrated = await reopen();
  for (const key of ['gold', 'transactions', 'quests']) assert.deepEqual(migrated.state[key], old[key]);
  assert.deepEqual(migrated.state.inventory.at(-1), { ...brush, price: 240 });
  assert.deepEqual(migrated.state.settings.town, old.settings.town);
  assert.deepEqual(migrated.state.settings.itemSalePrices, defaults.itemSalePrices);
  assert.equal(migrated.state.settings.sellingPrice, 20);
  assert.equal(migrated.state.settings.saleModifiers.mutation3Bonus, 160);
  await migrated.action('buy-item', { id: 'lasso' });
  assert.equal((await reopen()).state.gold, old.gold - 7);

  old.settings.saleModifiers.traitBonus = 0;
  old.settings.customItemSalePrices = true;
  await writeFile(store.file, JSON.stringify(old));
  const custom = await reopen();
  assert.equal(custom.state.settings.sellingPrice, 50);
  assert.equal(custom.state.settings.saleModifiers.traitBonus, 0);
  assert.deepEqual(custom.state.settings.itemSalePrices, old.settings.itemSalePrices);
  await custom.action('developer-settings', { 'saleModifiers.traitBonus': 8 });
  assert.equal((await reopen()).state.settings.sellingPrice, 50);
});

test('The free tree funds a first brush without spending a lasso', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('visit', { locationId: 'aetherion' });
  const horse = store.state.encounters.aetherion[0];
  const sale = horseSalePrice(horse, store.state.settings).total;
  await store.action('harvest-all');
  await store.action('sell', { tame: true, method: 'apples', id: horse.id });
  assert.equal(store.state.gold, sale);
  assert.equal(store.state.inventory.find(i => i.id === 'lasso').count, 5);
  await assert.rejects(store.action('buy-item', { id: 'lasso' }), /enough gold/);
  await store.action('buy-item', { id: 'brush' });
  const loaded = await reopen();
  assert.equal(loaded.state.gold, sale - 20);
  assert.equal(loaded.state.inventory.find(i => i.id === 'brush').count, 1);
});

test('Legacy pricing stays below lasso cost while the new tiers reward picking the best of three', async t => {
  const { store } = await fixture(t);
  const catalog = store.getCatalog();
  const { settings } = store.state;
  const cost =
    purchasePrice(
      store.state,
      storeItems.find(i => i.id === 'lasso')
    ) * settings.lassosPerTame;
  assert.equal(cost, 60);
  const legacy = {
    ...settings,
    saleModifiers: {
      mutationBonus: 8,
      solarMultiplier: 2,
      lunarMultiplier: 2.5,
      heavenlyMultiplier: 3,
      voidMultiplier: 3.5,
      astralMultiplier: 4,
      bloodMoonMultiplier: 4,
      auroraMultiplier: 4,
      prismaticMultiplier: 4
    }
  };
  let seed = 153;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  for (const zone of catalog.locations.filter(z => z.enabled)) {
    let revenue = 0; // Original mixed preview sample.
    const groups = 500;
    for (let i = 0; i < groups; i++) {
      const quotes = Array.from(
        { length: settings.horsesPerSearch },
        () => horseSalePrice(spawnHorse(catalog, zone, random), legacy).total
      );
      revenue += Math.max(...quotes);
    }
    assert.ok(revenue / groups < cost, zone.name + ' average best sale was ' + revenue / groups);
  }
  // Normal searches draw ordinary horses. Cosmic sightings have a separate timer.
  seed = 153;
  for (const zone of catalog.locations.filter(z => z.enabled)) {
    let best = 0,
      all = 0;
    const groups = 2000;
    for (let i = 0; i < groups; i++) {
      const quotes = Array.from(
        { length: settings.horsesPerSearch },
        () => horseSalePrice(spawnHorse(catalog, zone, random, null), settings).total
      );
      best += Math.max(...quotes);
      all += quotes.reduce((sum, price) => sum + price, 0);
    }
    assert.ok(best / groups > cost, zone.name);
    assert.ok(all / (groups * settings.horsesPerSearch) < cost, zone.name);
  }
});
