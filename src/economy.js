import { expandMutationRate } from '../public/sale-pricing.js';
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

const v153Modifiers = {
  mutationBonus: 8,
  skillLevelBonus: 8,
  wingLevelBonus: 8,
  solarMultiplier: 2,
  lunarMultiplier: 2.5,
  heavenlyMultiplier: 3,
  voidMultiplier: 3.5,
  astralMultiplier: 4,
  bloodMoonMultiplier: 4,
  auroraMultiplier: 4,
  prismaticMultiplier: 4
};

export function updateEconomyDefaults(state) {
  const legacy = state.economyVersion == null;
  if (legacy) upgradeLegacyPrices(state);
  else if (state.economyVersion !== 1) return;
  const modifiers = state.settings.saleModifiers;
  if (modifiers) {
    // Drop only copied defaults before inheriting the new table. Keep overrides, including zero.
    if (!legacy) {
      for (const [key, value] of Object.entries(v153Modifiers)) if (modifiers[key] === value) delete modifiers[key];
    }
    state.settings.saleModifiers = expandMutationRate(modifiers);
  }
  state.economyVersion = 2;
}

// Old saves copied the complete price tables. Only release known bundled values
// to inherit the new defaults. Keep mixed/custom tables and all Town overrides.
function upgradeLegacyPrices(state) {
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
}
