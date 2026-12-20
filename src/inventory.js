import { randomUUID } from 'node:crypto';
import { storeItems } from '../public/store-items.js';
import { tamingOptions } from '../public/taming.js';

export function addItem(state, { id, name, type, count, rarity }) {
  state.inventory ??= [];
  const stack = state.inventory.find(item => item.id === id && item.type === type);
  const total = (stack?.count ?? 0) + count;
  if (!Number.isSafeInteger(total)) throw new Error('Inventory is full.');
  const item = { id, name, type, count: total, ...(rarity && { rarity }) };
  if (stack) Object.assign(stack, item);
  else state.inventory.push(item);
}

export function takeItem(state, id, type, count) {
  const index = state.inventory?.findIndex(item => item.id === id && item.type === type);
  const stack = state.inventory?.[index];
  if (!stack || !Number.isSafeInteger(stack.count) || stack.count < count)
    throw new Error('Not enough items in your inventory.');
  stack.count -= count;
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

export function buyItem(state, id) {
  const item = storeItems.find(entry => entry.id === id);
  if (!item) throw new Error('Choose an item from the General Store.');
  if (state.gold < item.price) throw new Error('You don’t have enough gold.');
  addItem(state, { ...item, name: id === 'lasso' ? 'Lassos' : item.name, count: 1 });
  state.gold -= item.price;
  state.transactions.push({
    id: randomUUID(),
    type: 'Item purchased',
    itemType: item.type,
    itemId: id,
    itemName: item.name,
    count: 1,
    unitPrice: item.price,
    amount: -item.price,
    at: new Date().toISOString()
  });
}
