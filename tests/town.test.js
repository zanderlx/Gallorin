import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { GameStore } from '../src/store.js';
import { generalStorePage } from '../public/general-store.js';
import { gardenPage } from '../public/garden.js';
import { appleTrees } from '../public/orchard.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'gallorin-town-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const reopen = () => new GameStore(directory, catalog, defaults).init();
  return { store: await reopen(), reopen };
}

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
  assert.equal(store.state.gold, 15);
  await store.action('current-gold', { gold: 50 });
  await store.action('buy-item', { id: 'apple-tree-seed' });
  t.mock.timers.tick(1000);
  await store.action('plant-apple-tree');
  assert.ok(!store.state.inventory.some(item => item.id === 'apple-tree-seed'));
  const tree = appleTrees(store.state)[1];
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
  assert.equal(appleTrees(loaded.state)[1].plantedAt, tree.plantedAt);
  await assert.rejects(harvest(loaded, tree.id), /not ready/);
  t.mock.timers.tick(900000);
  await harvest(loaded, tree.id);
  assert.equal(appleTrees(loaded.state).length, 2);
});

test('General Store sells one item at its listed price and persists purchases', async t => {
  const { store, reopen } = await fixture(t);
  const prices = {
    lasso: 90,
    'apple-tree-seed': 50,
    'carrot-seed': 50,
    'flower-seed': 50,
    'peach-tree-seed': 50,
    'berry-bush-seed': 50,
    brush: 20,
    hose: 30,
    soap: 5
  };
  assert.equal((generalStorePage(store.state).match(/disabled/g) || []).length, 9);
  await store.action('current-gold', { gold: 485 });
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
  assert.equal(store.state.inventory.length, 9);
  assert.equal(store.state.inventory[0].count, 2);
  assert.match(generalStorePage(store.state), /2 owned/);
  const saved = store.snapshot();
  await assert.rejects(store.action('buy-item', { id: 'invalid' }), /General Store/);
  await assert.rejects(store.action('buy-item', { id: 'soap' }), /enough gold/);
  assert.deepEqual((await reopen()).state.inventory, saved.inventory);
  assert.deepEqual(store.snapshot(), saved);
});
