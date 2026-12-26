import { shoes } from './cosmic-rules.js';
import { equipment, bondItems } from './bond-items.js';
export const storeItems = [
  { id: 'lasso', name: 'Lasso', type: 'gear', price: 60 },
  { id: 'apple-tree-seed', name: 'Apple Tree Seed', type: 'materials', price: 600, crop: 'apple' },
  { id: 'carrot-seed', name: 'Carrot Seed', type: 'materials', price: 120, crop: 'carrot' },
  { id: 'flower-seed', name: 'Flower Seed', type: 'materials', price: 100, crop: 'flower' },
  { id: 'peach-tree-seed', name: 'Peach Tree Seed', type: 'materials', price: 90, crop: 'peach' },
  { id: 'berry-bush-seed', name: 'Berry Bush Seed', type: 'materials', price: 120, crop: 'berry' },
  ...equipment
];
export function shopItems(state) {
  const items = bondItems(state);
  return [
    ...storeItems.filter(i => !i.family),
    ...shoes,
    ...items.filter(i => (i.custom ? i.shop : i.type === 'gear'))
  ];
}
export function purchasePrice(state, item) {
  return state.settings?.town?.['price-' + item.id] ?? item.price;
}
export const freeItemLimit = 1000000;
export function itemCount(state, id, type) {
  return state.inventory?.find(item => item.id === id && item.type === type)?.count ?? 0;
}
