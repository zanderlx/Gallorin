import { equipment } from '../public/bond-items.js';

const previousModifiers = {
  traitBonus: 8,
  mutationBonus: 75,
  skillLevelBonus: 8,
  wingLevelBonus: 8,
  solarMultiplier: 10,
  lunarMultiplier: 15,
  heavenlyMultiplier: 20,
  voidMultiplier: 25,
  astralMultiplier: 30,
  bloodMoonMultiplier: 30,
  auroraMultiplier: 30,
  prismaticMultiplier: 30
};

// Old saves copied the complete price tables. Only release known bundled values
// to inherit the new defaults. Keep mixed/custom tables and all Town overrides.
export function updateEconomyDefaults(state) {
  if (state.economyVersion != null) return;
  const { settings } = state;
  const prices = settings.itemSalePrices;
  if (
    !settings.customItemSalePrices &&
    prices &&
    Object.keys(prices).length === 3 &&
    ((prices.common === 1 && prices.rare === 5 && prices.epic === 15) ||
      (prices.common === 5 && prices.rare === 15 && prices.epic === 25))
  )
    delete settings.itemSalePrices;
  if (
    settings.sellingPrice === 50 &&
    Object.entries(settings.saleModifiers ?? {}).every(([key, value]) => previousModifiers[key] === value)
  ) {
    delete settings.sellingPrice;
    delete settings.saleModifiers;
  }

  // Built-in gear caches its catalog price for resale and Compendium edits.
  for (const item of [...(state.bondItems ?? []), ...(state.inventory ?? [])]) {
    if (item.type !== 'gear' || item.custom) continue;
    const base = equipment.find(entry => entry.id === item.id);
    if (base) item.price = base.price;
  }
  state.economyVersion = 1;
}
