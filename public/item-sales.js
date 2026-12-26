export const defaultItemSalePrices = { common: 5, rare: 15, epic: 25 };
export function itemSalePrices(settings = {}) {
  if (
    settings.itemSalePrices != null &&
    (typeof settings.itemSalePrices !== 'object' || Array.isArray(settings.itemSalePrices))
  )
    throw new Error('Invalid item sale prices.');
  const prices = { ...defaultItemSalePrices, ...settings.itemSalePrices };
  if (
    Object.keys(prices).some(key => !Object.hasOwn(defaultItemSalePrices, key)) ||
    Object.values(prices).some(value => !Number.isSafeInteger(value) || value < 0 || value > 1000000)
  )
    throw new Error('Item prices must be whole numbers from 0 to 1,000,000.');
  return prices;
}
export function foodSalePrice(item, settings = {}) {
  if (item?.type !== 'food') throw new Error('Only food can be sold.');
  const price = itemSalePrices(settings)[item.rarity || 'common'];
  if (price === undefined) throw new Error('This food rarity has no sale price.');
  return settings.town?.['sale-' + item.id] ?? price;
}

const categoryBasePrices = { gear: 5, potions: 8, materials: 2, equipment: 15, pets: 25 };
const rarityMultipliers = { common: 1, uncommon: 2, rare: 5, epic: 15, legendary: 40, cosmic: 100 };

export function inventorySalePrice(item, settings = {}) {
  const rarity = item.rarity || 'common';
  if (item.type === 'food' && Object.hasOwn(defaultItemSalePrices, rarity)) return foodSalePrice(item, settings);
  if (item.type === 'gear' && item.durability) {
    const price = settings.town?.['price-' + item.id] ?? item.price;
    const full = Math.floor((price * (settings.care?.equipmentResale ?? 50)) / 100);
    return Math.floor((full * (item.durability - (item.wear ?? 0))) / item.durability);
  }
  const base = item.type === 'food' ? 1 : categoryBasePrices[item.type];
  if (!Number.isSafeInteger(base)) throw new Error('This inventory category has no sale price.');
  return base * (Object.hasOwn(rarityMultipliers, rarity) ? rarityMultipliers[rarity] : 1);
}

export function inventorySaleTotal(item, settings, count) {
  const first = inventorySalePrice(item, settings);
  return first + (count - 1) * (item.wear ? inventorySalePrice({ ...item, wear: 0 }, settings) : first);
}
