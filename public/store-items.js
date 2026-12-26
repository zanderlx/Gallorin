import { upgrades } from './bond-items.js';
export const storeItems = [
  { id: 'lasso', name: 'Lasso', type: 'gear', price: 90 },
  { id: 'apple-tree-seed', name: 'Apple Tree Seed', type: 'materials', price: 50, crop: 'apple' },
  { id: 'carrot-seed', name: 'Carrot Seed', type: 'materials', price: 50, crop: 'carrot' },
  { id: 'flower-seed', name: 'Flower Seed', type: 'materials', price: 50, crop: 'flower' },
  { id: 'peach-tree-seed', name: 'Peach Tree Seed', type: 'materials', price: 50, crop: 'peach' },
  { id: 'berry-bush-seed', name: 'Berry Bush Seed', type: 'materials', price: 50, crop: 'berry' },
  ...upgrades,
  { id: 'brush', name: 'Brush', type: 'gear', price: 20 },
  { id: 'hose', name: 'Hose', type: 'gear', price: 30 },
  { id: 'soap', name: 'Soap', type: 'gear', price: 5 }
];
export function shopItems(state) {
  return [...storeItems, ...(state.bondItems ?? []).filter(i => i.custom && i.shop)];
}
export function purchasePrice(state, item) {
  return state.settings?.town?.['price-' + item.id] ?? item.price;
}
export const freeItemLimit = 1000000;
export function itemCount(state, id, type) {
  return state.inventory?.find(item => item.id === id && item.type === type)?.count ?? 0;
}
