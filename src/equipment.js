import { bondItems, equipment, baseItems } from '../public/bond-items.js';
import { preferences } from '../public/bond-rules.js';
import { supplyStatus } from '../public/care-rules.js';
import { addItem } from './inventory.js';

// Only one copy in a stack can be worn. All remaining copies are pristine.
export function useSupply(state, item, request = false) {
  const { available, cost } = supplyStatus(state, item, request);
  if (!available) throw Error('Missing grooming supplies or insufficient durability.');
  if (!cost) return;
  const index = state.inventory.findIndex(i => i.id === item.id && i.type === 'gear');
  const stack = state.inventory[index];
  const damage = (stack.wear ?? 0) + cost;
  stack.count -= Math.floor(damage / item.durability);
  stack.wear = damage % item.durability;
  if (!stack.count) state.inventory.splice(index, 1);
}

export function equip(state, { family, id }) {
  const item = bondItems(state).find(i => i.type === 'gear' && i.family === family && i.id === id);
  if (!item || !supplyStatus(state, item).count) throw Error('Select an owned grooming supply.');
  (state.careEquipment ??= {})[family] = id;
}

export function syncEquipment(state) {
  const items = bondItems(state);
  for (const stack of state.inventory ?? []) {
    const item = items.find(i => i.id === stack.id && i.type === stack.type);
    if (!item) continue;
    if (item.custom) Object.assign(stack, { name: item.name, art: item.art, rarity: item.rarity });
    if (item.type !== 'gear') continue;
    const { name, art, rarity, durability, family, price } = item;
    // Rescale partial items without repairing them when capacity is edited.
    if (stack.wear && stack.durability !== durability)
      stack.wear = Math.min(durability - 1, Math.ceil((stack.wear * durability) / stack.durability));
    Object.assign(stack, { name, art, rarity, durability, family, price });
  }
}
export function migrateEquipment(state) {
  if (state.equipmentVersion === 1) return false;
  state.equipmentVersion = 1;
  // Preserve the old deterministic tool choice. Retired kits map to Moonflower Soap.
  if (state.bonds || state.bondItems)
    for (const horse of state.horses) horse.preferredSupply = preferences(horse, true).tool;
  const kit = state.inventory?.find(i => i.id === 'grooming-kit' && i.type === 'gear');
  if (kit) {
    state.inventory.splice(state.inventory.indexOf(kit), 1);
    addItem(state, { ...equipment.find(i => i.id === 'conditioner'), count: kit.count * 2 });
  }
  if (state.bondItems)
    state.bondItems = state.bondItems
      .filter(i => i.id !== 'grooming-kit')
      .map(i => {
        if (i.type !== 'gear' || i.durability) return i;
        const base = baseItems.find(b => b.id === i.id);
        if (base) return { ...base, enabled: i.enabled, weight: i.weight, xp: i.xp };
        const tool = equipment.find(t => t.id === i.art) ?? equipment[0];
        return {
          ...i,
          family: tool.family,
          art: tool.art,
          durability: i.consumed ? 1 : tool.durability,
          consumed: false
        };
      });
  syncEquipment(state);
  return true;
}
