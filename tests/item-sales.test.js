import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { GameStore } from '../src/store.js';
import { harvestItems } from '../public/harvest-rewards.js';
import { foodSalePrice, itemSalePrices } from '../public/item-sales.js';
import { economyPage, economyHistory } from '../public/economy-settings.js';
import { inventoryPage } from '../public/inventory.js';
const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'gallorin-item-sales-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = await new GameStore(directory, catalog, defaults).init();
  store.state.inventory = [
    { id: 'apple', name: 'Red Apples', type: 'food', rarity: 'common', count: 10 },
    { id: 'green-apple', name: 'Green Apples', type: 'food', rarity: 'rare', count: 3 },
    { id: 'pink-apple', name: 'Pink Apples', type: 'food', rarity: 'epic', count: 2 },
    { id: 'lasso', name: 'Lassos', type: 'gear', count: 5 }
  ];
  await store.persist(store.state);
  return { store, directory };
}
test('food defaults to type and food sale prices validate', () => {
  assert.match(inventoryPage('inventory/food', { inventory: [] }), /value="type" selected/);
  for (const [rarity, price] of Object.entries({ common: 5, rare: 15, epic: 25 }))
    assert.equal(foodSalePrice({ type: 'food', rarity }), price);
  assert.throws(() => foodSalePrice({ type: 'gear' }));
  for (const value of [-1, 1.5, Infinity, '5', 1000001])
    assert.throws(() => itemSalePrices({ itemSalePrices: { rare: value } }));
});
test('food sales persist quantity, gold, history and custom prices together', async t => {
  const { store, directory } = await fixture(t);
  const gold = store.state.gold;
  await store.action('sell-food', { id: 'apple', count: 4 });
  await store.action('sell-food', { id: 'green-apple', count: 3 });
  await store.action('sell-food', { id: 'pink-apple', count: 1 });
  assert.equal(store.state.gold, gold + 4 * 5 + 3 * 15 + 25);
  assert.equal(store.state.inventory.find(item => item.id === 'apple').count, 6);
  assert.ok(!store.state.inventory.some(item => item.id === 'green-apple'));
  assert.equal(store.state.transactions.filter(t => t.type === 'Food sold').length, 3);
  await store.action('item-sale-settings', { prices: { common: 2, rare: 6, epic: 20 } });
  await store.action('sell-food', { id: 'apple', count: 1 });
  const reopened = await new GameStore(directory, catalog, defaults).init();
  assert.equal(reopened.state.gold, gold + 92);
  assert.equal(reopened.state.settings.itemSalePrices.epic, 20);
  assert.equal(reopened.state.inventory.find(item => item.id === 'lasso').count, 5);
  const balance = reopened.state.gold;
  await reopened.action('economy-settings', { sellingPrice: 90 });
  assert.equal(reopened.state.gold, balance);
});
test('invalid or repeated food sales cannot spend unavailable inventory or change gold', async t => {
  const { store } = await fixture(t);
  for (const payload of [
    { id: 'apple', count: 0 },
    { id: 'apple', count: 11 },
    { id: 'apple', count: 1.5 },
    { id: 'lasso', count: 1 }
  ]) {
    const before = store.snapshot();
    await assert.rejects(store.action('sell-food', payload));
    assert.deepEqual(store.snapshot(), before);
  }
  const results = await Promise.allSettled([
    store.action('sell-food', { id: 'apple', count: 10 }),
    store.action('sell-food', { id: 'apple', count: 10 })
  ]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
});
test('economy starts collapsed, separates gold and paginates food and horse history', () => {
  const state = {
    settings: defaults,
    gold: 123,
    sold: [],
    transactions: Array.from({ length: 23 }, (_, i) => ({
      type: 'Food sold',
      itemName: 'Red Apples',
      count: i + 1,
      amount: i + 1,
      at: new Date(2026, 0, i + 1).toISOString()
    }))
  };
  const page = economyPage(state);
  assert.ok(page.indexOf('id="gold-form"') < page.indexOf('Horse Sale Settings'));
  assert.ok(page.indexOf('Horse Sale Settings') < page.indexOf('Item Sale Settings'));
  assert.ok(page.indexOf('Item Sale Settings') < page.indexOf('Sale History'));
  assert.doesNotMatch(page, /<details[^>]* open/);
  assert.match(page, /data-economy-show-all/);
  assert.equal((page.match(/data-child-label="sections">Expand sections/g) || []).length, 2);
  assert.doesNotMatch(page.slice(page.indexOf('Sale History')), /data-music-toggle-folder/);
  const history = String(economyHistory(state, 3));
  assert.equal((history.match(/<tr>/g) || []).length, 4);
  assert.match(history, /Page 3 of 3/);
});

test('gear sales and deletion persist without affecting another category', async t => {
  const { store, directory } = await fixture(t);
  const gold = store.state.gold;
  const lasso = { id: 'lasso', itemType: 'gear' };
  await assert.rejects(store.action('sell-item', { ...lasso, count: 1, unitPrice: 1 }), /price changed/);
  await assert.rejects(store.action('delete-item', { ...lasso, itemType: 'food', count: 1 }));
  await store.action('sell-item', { ...lasso, count: 2, unitPrice: 5 });
  await store.action('delete-item', { ...lasso, count: 3 });
  const { state } = await new GameStore(directory, catalog, defaults).init();
  assert.equal(state.gold, gold + 10);
  assert.equal(
    state.inventory.some(item => item.id === lasso.id),
    false
  );
  assert.equal(state.inventory.find(item => item.id === 'apple').count, 10);
  assert.equal(state.transactions.filter(t => t.type === 'Item sold').length, 1);
  assert.match(String(economyHistory(state)), /Lassos ×2.*Gear/);
});

test('all harvest variants show and pay the correct unit price', async t => {
  const { store } = await fixture(t);
  const expected = {
    apple: 5,
    'green-apple': 15,
    'pink-apple': 25,
    carrot: 5,
    'white-carrot': 15,
    'purple-carrot': 25,
    pansy: 5,
    daylily: 5,
    'vibrant-daylily': 15,
    'bright-pansy': 15,
    peach: 5,
    'white-peach': 25,
    strawberry: 5,
    mint: 15,
    pineberry: 25
  };
  store.state.inventory = harvestItems.map(({ id, name, rarity }) => ({ id, name, rarity, type: 'food', count: 2 }));
  for (const [id, unitPrice] of Object.entries(expected)) {
    const item = store.state.inventory.find(entry => entry.id === id);
    assert.ok(item, id);
    const page = inventoryPage('inventory/food', { inventory: [item], settings: store.state.settings });
    assert.ok(page.includes(`<span class="inventory-price">${unitPrice} gold each</span>`), id);
    assert.ok(page.includes('<span aria-hidden="true">$</span>Sell'));
    const before = store.state.gold;
    await store.action('sell-item', { id, itemType: 'food', count: 2, unitPrice });
    assert.equal(store.state.gold, before + 2 * unitPrice, id);
    assert.equal(store.state.transactions.at(-1).unitPrice, unitPrice);
  }
});

test('old default prices upgrade while explicit price choices survive reopening', async t => {
  const { store, directory } = await fixture(t);
  const old = { common: 1, rare: 5, epic: 15 };
  store.state.settings.itemSalePrices = old;
  await store.persist(store.state);
  const upgraded = await new GameStore(directory, catalog, defaults).init();
  assert.deepEqual(upgraded.state.settings.itemSalePrices, { common: 5, rare: 15, epic: 25 });
  await upgraded.action('item-sale-settings', { prices: old });
  const reopened = await new GameStore(directory, catalog, defaults).init();
  assert.deepEqual(reopened.state.settings.itemSalePrices, old);
});
