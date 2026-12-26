import { shoeById, weeklyStock } from '../public/cosmic-rules.js';
import { questCalendar } from '../public/quest-rules.js';
import { randomUUID } from 'node:crypto';
import { shopItems, purchasePrice, freeItemLimit } from '../public/store-items.js';
import { tamingOptions } from '../public/taming.js';

export function addItem(state, { id, name, type, count, rarity, art, durability, family, price }) {
  state.inventory ??= [];
  const stack = state.inventory.find(item => item.id === id && item.type === type);
  const total = (stack?.count ?? 0) + count;
  if (!Number.isSafeInteger(total)) throw new Error('Inventory is full.');
  const item = {
    id,
    name,
    type,
    count: total,
    ...(durability && { durability, family, price }),
    ...(art && { art }),
    ...(rarity && { rarity })
  };
  if (stack) Object.assign(stack, item);
  else state.inventory.push(item);
}

export function takeItem(state, id, type, count) {
  const index = state.inventory?.findIndex(item => item.id === id && item.type === type);
  const stack = state.inventory?.[index];
  if (!stack || !Number.isSafeInteger(stack.count) || stack.count < count)
    throw new Error('Not enough items in your inventory.');
  stack.count -= count;
  if (stack.durability) delete stack.wear;
  if (!stack.count) state.inventory.splice(index, 1);
}

export function payForTaming(state, method) {
  const options = tamingOptions(state);
  if (!options.length && (method === undefined || method === 'free')) return;
  // Existing clients send just the horse ID. They still need to spend a lasso.
  const option = options.find(entry => entry.id === (method === undefined ? 'lasso' : method));
  if (!option) throw new Error('Choose an enabled taming method.');
  if (!option.available) throw new Error('You need ' + option.label + ' to tame this horse.');
  for (const item of option.payment) takeItem(state, item.id, item.type, item.count);
}

export function checkout(state, items) {
  if (!Array.isArray(items) || !items.length || items.length > shopItems(state).length)
    throw new Error('Choose items for your basket.');
  const seen = new Set();
  for (const entry of items) {
    if (!Number.isSafeInteger(entry?.count) || entry.count < 1 || seen.has(entry.id))
      throw new Error('Choose valid basket quantities.');
    seen.add(entry.id);
    buyItem(state, entry.id, entry.count);
  }
}

export function buyItem(state, id, count = 1) {
  const item = shopItems(state).find(entry => entry.id === id);
  if (!item) throw new Error('Choose an item from the General Store.');
  const unitPrice = purchasePrice(state, item);
  if (!unitPrice && count > freeItemLimit) throw new Error('Choose a smaller quantity.');
  const total = unitPrice * count;
  if (!Number.isSafeInteger(total) || state.gold < total) throw new Error('You don’t have enough gold.');
  if (shoeById(id)) {
    const week = questCalendar().weekly.key;
    if (count > weeklyStock(state, item, week)) throw Error('Not enough weekly stock. Horseshoes restock on Monday.');
    if (state.shoePurchases?.week !== week) state.shoePurchases = { week };
    state.shoePurchases[id] = (state.shoePurchases[id] ?? 0) + count;
  }
  addItem(state, { ...item, name: id === 'lasso' ? 'Lassos' : item.name, count });
  state.gold -= total;
  state.transactions.push({
    id: randomUUID(),
    type: 'Item purchased',
    itemType: item.type,
    itemId: id,
    itemName: item.name,
    count,
    unitPrice,
    amount: -total,
    at: new Date().toISOString()
  });
}
