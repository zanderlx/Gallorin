import { HARVESTS } from './harvest-rewards.js';

export const careCrops = ['apple', 'carrot', 'berry', 'peach'];
export const upgrades = [
  ['good-brush', 'Good Brush', 50, 125, 'brush'],
  ['luxury-brush', 'Luxury Brush', 100, 500, 'brush'],
  ['shampoo', 'Scented Shampoo', 75, 25, 'soap'],
  ['conditioner', 'Mane Conditioner', 100, 40, 'soap'],
  ['grooming-kit', 'Luxury Grooming Kit', 200, 100, 'soap']
].map(([id, name, xp, price, art]) => ({ id, name, xp, price, art, type: 'gear' }));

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
  ...['brush', 'hose', 'soap'].map(id => ({
    id,
    name: id[0].toUpperCase() + id.slice(1),
    art: id,
    type: 'gear',
    xp: id === 'soap' ? 40 : 25
  })),
  ...upgrades
].map(i => ({
  ...i,
  enabled: true,
  consumed: i.type === 'food' || i.art === 'soap',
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
  const { xp, weight, enabled, consumed } = payload;
  const number = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  if (
    !number(xp, 1, 100000) ||
    !number(weight, 1, 1000) ||
    typeof enabled !== 'boolean' ||
    typeof consumed !== 'boolean'
  )
    throw Error('Check the Bond XP, weight and item options.');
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
    for (const stack of state.inventory ?? [])
      if (stack.id === id) Object.assign(stack, { name: item.name, rarity, art });
  }
  state.bondItems = [...others, { ...item, xp, weight, enabled, consumed: item.type === 'food' || consumed }];
}
