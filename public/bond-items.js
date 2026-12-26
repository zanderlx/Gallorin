import { HARVESTS } from './harvest-rewards.js';

export const careCrops = ['apple', 'carrot', 'berry', 'peach'];
// Keep stable item IDs for existing purchases, prices, preferences and saves.
export const equipment = [
  ['brush', 'Stable Brush', 'brush', 'common', 20, 10, 25],
  ['good-brush', 'Rosewood Brush', 'brush', 'rare', 240, 30, 50],
  ['luxury-brush', 'Royal Brush', 'brush', 'epic', 1200, 60, 100],
  ['soap', 'Oatmeal Soap', 'soap', 'common', 10, 3, 25],
  ['shampoo', 'Honey Soap', 'soap', 'rare', 80, 10, 50],
  ['conditioner', 'Moonflower Soap', 'soap', 'epic', 360, 20, 100],
  ['hose', 'Garden Hose', 'hose', 'common', 40, 20, 25],
  ['reinforced-hose', 'Reinforced Hose', 'hose', 'rare', 320, 50, 50],
  ['enchanted-hose', 'Enchanted Hose', 'hose', 'epic', 1440, 100, 100]
].map(([id, name, family, rarity, price, durability, xp]) => ({
  id,
  name,
  family,
  rarity,
  price,
  durability,
  xp,
  type: 'gear',
  art: name.toLowerCase().replace(' ', '-')
}));
export const families = ['brush', 'soap', 'hose'];

export const baseItems = [
  ...careCrops.flatMap(crop =>
    HARVESTS[crop].map(({ id, name, rarity }) => ({
      id,
      name,
      rarity,
      art: id,
      type: 'food',
      crop,
      xp: id === 'strawberry' ? 30 : { common: 25, rare: 50, epic: 100 }[rarity]
    }))
  ),
  ...equipment
].map(i => ({
  ...i,
  enabled: true,
  consumed: i.type === 'food',
  weight: { rare: 3, epic: 1 }[i.rarity] ?? 10
}));

export function bondItems(state) {
  const edits = state.bondItems ?? [];
  return [...baseItems.map(i => edits.find(e => e.id === i.id) ?? i), ...edits.filter(e => e.custom)];
}
export function extraHarvest(state, crop, source) {
  return (state.bondItems ?? []).filter(i => i.custom && i.type === 'food' && i.crop === crop && i[source]);
}
export function saveBondItem(state, payload, newId) {
  const edits = state.bondItems ?? [];
  const old = bondItems(state).find(i => i.id === payload.id);
  if (payload.id && !old) throw Error('Choose an existing item.');
  const id = old?.id ?? newId;
  const base = baseItems.find(i => i.id === id);
  const others = edits.filter(i => i.id !== id);
  if (payload.reset && base) {
    state.bondItems = others;
    return;
  }
  const { xp, weight, enabled } = payload;
  const number = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  if (!number(xp, 1, 100000) || !number(weight, 1, 1000) || typeof enabled !== 'boolean')
    throw Error('Check the Bond XP, weight and request options.');
  let item = base;
  if (!base) {
    const { name, art, rarity, price, crop, garden, foraging, shop } = payload;
    const type = old?.type ?? payload.type;
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 40 ||
      bondItems(state).some(i => i.id !== id && i.name.toLowerCase() === name.trim().toLowerCase())
    )
      throw Error('Choose a unique item name up to 40 characters.');
    if (
      !baseItems.some(i => i.art === art && i.type === type) ||
      !['common', 'rare', 'epic'].includes(rarity) ||
      !number(price, 0, 1000000) ||
      typeof shop !== 'boolean'
    )
      throw Error('Check the artwork, rarity and price.');
    const food = type === 'food';
    if (food && (!careCrops.includes(crop) || typeof garden !== 'boolean' || typeof foraging !== 'boolean'))
      throw Error('Choose a crop family.');
    if (!shop && !(food && (garden || foraging))) throw Error('Choose at least one source for this item.');
    item = {
      custom: true,
      id,
      type,
      art,
      name: name.trim(),
      price,
      shop,
      rarity,
      ...(food ? { crop, garden, foraging } : {})
    };
  }
  if (item.type === 'gear') {
    const { name = item.name, art = item.art, rarity = item.rarity, durability = item.durability ?? 10 } = payload;
    const family = base?.family ?? payload.family ?? old?.family ?? equipment.find(i => i.art === art)?.family;
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 40 ||
      bondItems(state).some(i => i.id !== id && i.name.toLowerCase() === name.trim().toLowerCase())
    )
      throw Error('Choose a unique name up to 40 characters.');
    if (
      !families.includes(family) ||
      !equipment.some(i => i.art === art) ||
      !['common', 'rare', 'epic'].includes(rarity) ||
      !number(durability, 1, 100000)
    )
      throw Error('Check the equipment artwork, tier and durability.');
    item = { ...item, name: name.trim(), family, art, rarity, durability };
  }
  state.bondItems = [...others, { ...item, xp, weight, enabled, consumed: item.type === 'food' }];
}
