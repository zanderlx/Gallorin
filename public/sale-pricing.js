import { readHorseSkills } from './skill-progress.js';
import { cosmicNames } from './cosmic-types.js';
const multiplierKey = name => (name === 'Blood Moon' ? 'bloodMoonMultiplier' : `${name.toLowerCase()}Multiplier`);

export const defaultSaleModifiers = {
  traitBonus: 2,
  skillLevelBonus: 15,
  wingLevelBonus: 25,
  mutation1Bonus: 10,
  mutation2Bonus: 40,
  mutation3Bonus: 160,
  mutation4Bonus: 460,
  solarMultiplier: 6,
  lunarMultiplier: 6,
  heavenlyMultiplier: 15,
  voidMultiplier: 15,
  astralMultiplier: 10,
  bloodMoonMultiplier: 10,
  auroraMultiplier: 10,
  prismaticMultiplier: 10
};
const mutationTiers = ['mutation1Bonus', 'mutation2Bonus', 'mutation3Bonus', 'mutation4Bonus'];

export const saleModifierFields = [
  ['traitBonus', 'Gold Per Trait', 'Excludes Mane, Tail, and Eye Color'],
  ['skillLevelBonus', 'Gold Per Skill Level', 'Adds gold for each Agility, Strength, Jump, and Bond level above 0.'],
  ['wingLevelBonus', 'Gold Per Wing Level', 'Adds gold for each Wing level above 0.'],
  ...mutationTiers.map((key, i) => [
    key,
    i === 0 ? '1 Mutation' : i === 3 ? '4+ Mutations' : i + 1 + ' Mutations',
    'Total gold bonus for this count, including Cosmic mutations.'
  ]),
  ...cosmicNames.map(name => [
    multiplierKey(name),
    `${name} Multiplier`,
    'Applied after the base price and all bonuses.'
  ])
];

// Preserve the full range of legacy per-mutation rates when converting them to totals.
export function saleModifierLimit(key) {
  if (key.endsWith('Multiplier')) return 1000;
  return Math.max(1, mutationTiers.indexOf(key) + 1) * 1000000;
}

export function expandMutationRate(input) {
  if (!Object.hasOwn(input, 'mutationBonus')) return input;
  const { mutationBonus, ...rest } = input;
  if (!Number.isInteger(mutationBonus) || mutationBonus < 0 || mutationBonus > 1000000)
    throw new Error('Invalid gold per mutation.');
  return { ...Object.fromEntries(mutationTiers.map((key, i) => [key, (i + 1) * mutationBonus])), ...rest };
}

export function validateSaleModifiers(input, current = defaultSaleModifiers) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid sale modifiers.');
  const changes = expandMutationRate(input);
  if (Object.keys(changes).some(key => !Object.hasOwn(defaultSaleModifiers, key)))
    throw new Error('Invalid sale modifiers.');
  const result = { ...current, ...changes };
  for (const [key, value] of Object.entries(result)) {
    const bonus = key.endsWith('Bonus');
    if (!Number.isFinite(value) || value < 0 || value > saleModifierLimit(key) || (bonus && !Number.isInteger(value)))
      throw new Error(
        bonus
          ? 'Sale bonuses must be whole numbers from 0 to ' + saleModifierLimit(key).toLocaleString('en-US') + '.'
          : 'Sale multipliers must be numbers from 0 to 1,000.'
      );
  }
  return result;
}

const featureName = value =>
  String(value || '')
    .trim()
    .toLowerCase();
const isAssigned = value =>
  typeof value === 'string' &&
  value.trim() &&
  !/^(none|no mutation|unassigned|awaiting species data)$/i.test(value.trim());

export function horseSalePrice(horse, settings) {
  const modifiers = validateSaleModifiers(settings.saleModifiers ?? {});
  const traitCount = Object.entries(horse.traits || {}).reduce((count, [category, values]) => {
    if (['mane', 'tail', 'eyecolor', 'eyecolors', 'eye', 'eyes'].includes(featureName(category).replace(/[\s_-]/g, '')))
      return count;
    return count + (Array.isArray(values) ? values.filter(isAssigned).length : 0);
  }, 0);
  const mutations = (horse.mutations || []).filter(m => isAssigned(typeof m === 'string' ? m : m?.name));
  const mutationCount = mutations.length;
  // Cosmic spawns normally have one special type. Imported records may have more;
  // use the strongest applicable multiplier once, without double-counting its name.
  const names = new Set([
    featureName(horse.specialSpawn),
    ...mutations.map(m => featureName(typeof m === 'string' ? m : m.name))
  ]);
  const specials = cosmicNames.filter(name => names.has(name.toLowerCase()));
  const special = specials.sort((a, b) => modifiers[multiplierKey(b)] - modifiers[multiplierKey(a)])[0] || null;
  const multiplier = special ? modifiers[multiplierKey(special)] : 1;
  const basePrice = settings.sellingPrice;
  const traitBonus = traitCount * modifiers.traitBonus;
  const mutationBonus = mutationCount ? modifiers[mutationTiers[Math.min(mutationCount, mutationTiers.length) - 1]] : 0;
  const skills = readHorseSkills(horse.skills);
  const skillLevels = ['agility', 'strength', 'jump', 'bond'].reduce((sum, name) => sum + skills[name].level, 0);
  const wingLevels = skills.wing.level;
  const skillLevelBonus = skillLevels * modifiers.skillLevelBonus;
  const wingLevelBonus = wingLevels * modifiers.wingLevelBonus;
  const subtotal = basePrice + traitBonus + mutationBonus + skillLevelBonus + wingLevelBonus;
  const total = Math.round(subtotal * multiplier);
  if (!Number.isSafeInteger(total) || total < 0)
    throw new Error('The calculated sale price is too large. Reduce the sale modifiers.');
  return {
    basePrice,
    traitCount,
    mutationCount,
    traitBonus,
    mutationBonus,
    skillLevels,
    wingLevels,
    skillLevelBonus,
    wingLevelBonus,
    subtotal,
    special,
    multiplier,
    total,
    modifiers
  };
}
