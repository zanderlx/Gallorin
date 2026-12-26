import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { GameStore } from '../src/store.js';
import { useSupply } from '../src/equipment.js';
import { equipment, bondItems } from '../public/bond-items.js';
import { careRules, groomStages, groomingXP, supplies, supplyStatus } from '../public/care-rules.js';
import { inventorySalePrice, inventorySaleTotal } from '../public/item-sales.js';
import { harvestIcon } from '../public/harvest-icons.js';
import { storeMatches } from '../public/general-store.js';
import { inventoryCards } from '../public/inventory.js';
const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t) {
  const dir = createRunDirectory('care-tools-');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const reopen = () => new GameStore(dir, catalog, defaults, { rng: () => 0.1 }).init();
  const store = await reopen();
  const state = await store.action('visit', { locationId: 'aetherion' });
  await store.action('catch', { id: state.encounters.aetherion[0].id });
  await store.action('current-gold', { gold: 3000 });
  return { store, dir, reopen };
}
function groom(store, wash) {
  const h = store.state.horses[0];
  const rules = careRules(store.state);
  return {
    id: h.id,
    revision: h.revision,
    key: store.state.quests.daily.key,
    wash,
    stages: groomStages(wash, rules).map(s => Array.from({ length: s.required }, (_, i) => i)),
    tools: supplies(wash, rules, store.state).map(i => i.id)
  };
}
const stack = (s, id) => s.inventory.find(i => i.id === id);
test('All nine equipment icons are distinct transparent 256px WebPs with matching cursors', async () => {
  assert.equal(equipment.length, 9);
  const artwork = new Set();
  for (const item of equipment) {
    const path = '../public/assets/harvest/' + item.art;
    const bytes = await readFile(new URL(path + '.webp', import.meta.url));
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8L');
    const header = bytes.readUInt32LE(21);
    assert.equal((header & 16383) + 1, 256);
    assert.equal(((header >>> 14) & 16383) + 1, 256);
    assert.ok(header & (1 << 28));
    artwork.add(bytes.toString('base64'));
    const cursor = await readFile(new URL(path + '-cursor.png', import.meta.url));
    assert.equal(cursor.readUInt32BE(16), 32);
    assert.equal(cursor.readUInt32BE(20), 32);
    assert.ok(String(harvestIcon(item.id)).includes(item.art + '.webp'));
  }
  assert.equal(artwork.size, 9);
});
test('All tiers use the same rules in requests and grooming, retain one partial copy, then break', () => {
  for (const item of equipment) {
    const state = { inventory: [{ ...item, count: 2 }], settings: {} };
    for (let i = 0; i < item.durability * 2; i++) {
      const status = supplyStatus(state, item);
      assert.equal(status.count, i < item.durability ? 2 : 1);
      assert.equal(status.left, item.durability - (i % item.durability));
      assert.equal(status.low, status.left <= item.durability * 0.2);
      useSupply(state, item, i % 2 === 0);
    }
    assert.equal(state.inventory.length, 0);
    assert.throws(() => useSupply(state, item), /supplies/);
  }
});
test('Equipped tier, mixed wash, daily limit, stale tool rejection and saved wear', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('checkout', { items: equipment.map(i => ({ id: i.id, count: 1 })) });
  assert.equal(store.state.gold, 2315);
  const stale = groom(store, true);
  await assert.rejects(store.action('equip-care', { family: 'brush', id: 'hose' }));
  for (const [family, id] of [
    ['brush', 'good-brush'],
    ['soap', 'conditioner']
  ])
    await store.action('equip-care', { family, id });
  const game = await reopen();
  const before = game.snapshot();
  await assert.rejects(game.action('care-groom', stale), /changed/);
  assert.deepEqual(game.state, before);
  const receipt = groom(game, true);
  assert.deepEqual(receipt.tools, ['good-brush', 'hose', 'conditioner']);
  await game.action('care-groom', receipt);
  await assert.rejects(game.action('care-groom', groom(game, false)), /today/);
  const state = (await reopen()).state;
  assert.equal(state.horses[0].skills.bond.xp, 30);
  for (const item of equipment) assert.equal(stack(state, item.id).wear ?? 0, Number(receipt.tools.includes(item.id)));
});
test('Capacity edits rescale wear, restoring a definition syncs inventory, and the global switch pauses wear', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('buy-item', { id: 'brush' });
  await store.action('developer-settings', {
    'care.groomLimit': 5,
    'care.brushWear': 2,
    'care.wearWarning': 80,
    'care.rareBonus': 80
  });
  await store.action('care-groom', groom(store, false));
  assert.equal(supplyStatus(store.state, equipment[0]).low, true);
  const edit = {
    id: 'brush',
    name: 'Sable Brush',
    art: 'royal-brush',
    durability: 20,
    rarity: 'rare',
    xp: 123,
    weight: 3,
    enabled: true
  };
  await assert.rejects(store.action('save-bond-item', { ...edit, durability: 0 }));
  await store.action('save-bond-item', edit);
  const game = await reopen();
  assert.equal(stack(game.state, 'brush').wear, 4);
  assert.equal(stack(game.state, 'brush').name, edit.name);
  const rules = careRules(game.state);
  assert.equal(groomingXP(false, rules, supplies(false, rules, game.state)), 18);
  await game.action('developer-settings', { 'care.infiniteDurability': true });
  const saved = await reopen();
  await saved.action('care-groom', groom(saved, false));
  useSupply(
    saved.state,
    bondItems(saved.state).find(i => i.id === 'brush'),
    true
  );
  assert.equal(stack(saved.state, 'brush').wear, 4);
  await saved.action('save-bond-item', { id: 'brush', reset: true });
  await saved.action('developer-settings', {
    'care.infiniteDurability': false,
    'care.brushWear': 1,
    'care.wearWarning': 20,
    'care.rareBonus': 50
  });
  const reset = await reopen();
  assert.equal(stack(reset.state, 'brush').wear, 2);
  assert.equal(stack(reset.state, 'brush').durability, 10);
  assert.equal(stack(reset.state, 'brush').name, 'Stable Brush');
  await reset.action('care-groom', groom(reset, false));
  assert.equal(stack(reset.state, 'brush').wear, 3);
});
test('Worn sales use the actual first copy value and full spare values, including rollback and restocking', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('buy-item', { id: 'brush' });
  await store.action('care-groom', groom(store, false));
  await store.action('checkout', { items: [{ id: 'brush', count: 2 }] });
  const item = stack(store.state, 'brush');
  assert.equal(item.count, 3);
  assert.equal(item.wear, 1);
  assert.equal(inventorySalePrice(item), 9);
  assert.equal(inventorySaleTotal(item, {}, 2), 19);
  assert.match(String(inventoryCards([item], 'gear')), /Durability 9\/10/);
  const sale = { id: 'brush', itemType: 'gear', count: 2, unitPrice: 9, total: 19 };
  await assert.rejects(store.action('sell-item', { ...sale, total: 18 }), /changed/);
  const before = store.state.gold;
  await store.action('sell-item', sale);
  const loaded = await reopen();
  assert.equal(loaded.state.gold, before + 19);
  assert.equal(stack(loaded.state, 'brush').count, 1);
  assert.equal(inventorySalePrice(stack(loaded.state, 'brush')), 10);
});
test('Pre-tier equipment migration keeps all quantities and preferences, converts kits once and makes a backup', async t => {
  const { store, reopen, dir } = await fixture(t);
  const old = store.snapshot();
  delete old.equipmentVersion;
  old.inventory = [
    { id: 'grooming-kit', name: 'Luxury Grooming Kit', count: 2, type: 'gear' },
    { id: 'conditioner', name: 'Mane Conditioner', count: 2, type: 'gear' },
    { id: 'good-brush', name: 'Good Brush', count: 4, type: 'gear' }
  ];
  old.bondItems = [
    {
      id: 'good-brush',
      type: 'gear',
      name: 'Good Brush',
      weight: 11,
      enabled: true,
      xp: 250,
      art: 'brush',
      consumed: false
    }
  ];
  old.settings.town = { 'price-good-brush': 57 };
  await writeFile(store.file, JSON.stringify(old));
  const game = await reopen();
  assert.equal(stack(game.state, 'conditioner').count, 6);
  assert.equal(stack(game.state, 'good-brush').count, 4);
  assert.equal(stack(game.state, 'good-brush').durability, 30);
  assert.ok(!stack(game.state, 'grooming-kit'));
  assert.equal(bondItems(game.state).find(i => i.id === 'good-brush').xp, 250);
  assert.equal(game.state.settings.town['price-good-brush'], 57);
  assert.deepEqual((await reopen()).state.inventory, game.state.inventory);
  assert.equal((await readdir(dir + '/backups')).filter(f => f.startsWith('pre-equipment-')).length, 1);
});

test('Custom equipment uses the selected activity independently of artwork. Prices, overrides and resets persist', async t => {
  const { store, reopen } = await fixture(t);
  const custom = {
    type: 'gear',
    name: 'Travel Brush',
    family: 'brush',
    art: 'royal-brush',
    rarity: 'epic',
    price: 110,
    durability: 5,
    xp: 92,
    weight: 20,
    enabled: true,
    shop: true
  };
  await store.action('save-bond-item', custom);
  const id = store.state.bondItems.at(-1).id;
  await store.action('buy-item', { id });
  await store.action('equip-care', { id, family: 'brush' });
  await store.action('developer-settings', {
    'care.equipmentResale': 40,
    'care.requestWear': 2,
    'care.epicBonus': 150
  });
  const saved = await reopen();
  await saved.action('care-groom', groom(saved, false));
  assert.equal(saved.state.horses[0].skills.bond.xp, 25);
  assert.equal(inventorySalePrice(stack(saved.state, id), saved.state.settings), 35);
  assert.equal(supplyStatus(saved.state, stack(saved.state, id), true).cost, 2);
  await saved.action('developer-settings', {
    'care.equipmentResale': 50,
    'care.requestWear': 1,
    'care.epicBonus': 100
  });
  const reset = await reopen();
  assert.equal(inventorySalePrice(stack(reset.state, id), reset.state.settings), 44);
  assert.equal(supplyStatus(reset.state, stack(reset.state, id), true).cost, 1);
});

test('Store search combines tier, item name, category and activity without case sensitivity', () => {
  for (const item of equipment) assert.ok(storeMatches(item, item.rarity.toUpperCase() + '   ' + item.family));
  assert.deepEqual(
    equipment.filter(i => storeMatches(i, 'epic brush')).map(i => i.name),
    ['Royal Brush']
  );
  assert.equal(equipment.filter(i => storeMatches(i, 'horse care')).length, 9);
  assert.equal(equipment.filter(i => storeMatches(i, 'unknown')).length, 0);
});
