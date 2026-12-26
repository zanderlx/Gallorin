import { localCalendarDate } from './dates.js';

import { bondItems } from './bond-items.js';
import { HARVESTS } from './harvest-rewards.js';
export const careFoods = [...HARVESTS.apple, ...HARVESTS.carrot, ...HARVESTS.berry, ...HARVESTS.peach];
export const careSections = {
  Grooming: [
    { key: 'brushRequired', label: 'Require a brush', value: true, hint: 'Both grooming methods.' },
    { key: 'hoseRequired', label: 'Require a hose', value: true, hint: 'Full Wash only.' },
    {
      key: 'infiniteDurability',
      label: 'Infinite equipment durability',
      value: false,
      hint: 'Pauses wear in grooming and Bond requests. Existing wear is kept.'
    },
    {
      key: 'equipmentResale',
      label: 'Equipment resale value (%)',
      value: 50,
      max: 100,
      hint: 'Based on the current store price and remaining durability.'
    },
    { key: 'wearWarning', label: 'Low durability warning (%)', value: 20, max: 100 },
    { key: 'brushWear', label: 'Brush wear per grooming', value: 1, min: 1, max: 100 },
    { key: 'hoseWear', label: 'Hose wear per wash', value: 1, min: 1, max: 100 },
    { key: 'requestWear', label: 'Wear per Bond request', value: 1, min: 1, max: 100 },
    { key: 'rareBonus', label: 'Rare grooming bonus (%)', value: 50, max: 500 },
    { key: 'epicBonus', label: 'Epic grooming bonus (%)', value: 100, max: 500 },
    { key: 'consumeBrush', label: 'Use up the required brush', value: false },
    { key: 'consumeHose', label: 'Use up the required hose', value: false },
    { key: 'soapCost', label: 'Soap wear per wash', value: 1, max: 100, hint: 'Zero removes the soap requirement.' },
    { key: 'brushSpots', label: 'Spots to brush', value: 9, min: 1, max: 9 },
    { key: 'washSpots', label: 'Spots per wash stage', value: 9, min: 1, max: 9, hint: 'Wet, lather and rinse.' }
  ],
  Petting: [
    {
      key: 'petSeconds',
      label: 'Seconds of stroking',
      value: 5,
      min: 1,
      max: 60,
      hint: 'Active time on the horse or holding Space.'
    }
  ],
  Feeding: [
    {
      key: 'feedCost',
      label: 'Items per feeding',
      value: 1,
      min: 1,
      max: 100,
      hint: 'Taken from the selected stack only.'
    },
    ...careFoods.map(({ id, name }) => ({ key: 'allow-' + id, label: 'Allow ' + name, value: true }))
  ],
  Bond: [
    { key: 'commonXP', label: 'Common treat XP', value: 5 },
    { key: 'rareXP', label: 'Rare treat XP', value: 10 },
    { key: 'epicXP', label: 'Epic treat XP', value: 15 },
    { key: 'petXP', label: 'Petting XP', value: 5 },
    { key: 'brushXP', label: 'Quick Brush XP', value: 10 },
    { key: 'washXP', label: 'Full Wash XP', value: 20 }
  ],
  Limits: ['groom', 'pet', 'feed'].flatMap((id, i) => {
    const label = ['Grooming', 'Petting', 'Feeding'][i];
    return [
      {
        key: id + 'Limit',
        label: label + ' rewards per day',
        value: 1,
        min: 1,
        max: 100,
        hint: 'Per horse. Resets at local midnight.' + (id === 'pet' ? ' Extra pets are always free.' : '')
      },
      {
        key: id + 'Cooldown',
        label: label + ' cooldown (minutes)',
        value: 0,
        max: 1440,
        hint: 'Minimum time between rewards, even across midnight. Zero disables the wait.'
      }
    ];
  })
};
export const careDefaults = Object.fromEntries(
  Object.values(careSections)
    .flat()
    .map(row => [row.key, row.value])
);
export function careRules(state) {
  return { ...careDefaults, ...state.settings.care };
}
export function careStatus(horse, id, rules, now = Date.now()) {
  const key = localCalendarDate(now);
  const last = horse.care?.[id];
  const count = last?.key === key ? last.count : 0;
  const minutes = last ? Math.max(0, Math.ceil((last.at - now) / 60000 + rules[id + 'Cooldown'])) : 0;
  const blocked = count >= rules[id + 'Limit'] ? 'Done for today' : minutes ? 'Ready in ' + minutes + ' min' : '';
  return { key, count, blocked };
}
export const coatSpots = [
  [154, 108],
  [176, 140],
  [209, 146],
  [242, 143],
  [274, 139],
  [306, 132],
  [323, 163],
  [261, 168],
  [201, 172]
];
export function groomStages(wash, rules) {
  const stages = wash ? ['Wet', 'Lather', 'Rinse', 'Brush'] : ['Brush'];
  return stages.map(label => ({
    label,
    tool: label === 'Brush' ? 'brush' : label === 'Lather' ? 'soap' : 'hose',
    required: label === 'Brush' ? rules.brushSpots : rules.washSpots
  }));
}
export function condition(item, rules) {
  const left = item.durability - (item.wear ?? 0);
  return {
    left,
    low: !rules.infiniteDurability && 100 * left <= rules.wearWarning * item.durability,
    text: rules.infiniteDurability ? 'Unlimited' : left + '/' + item.durability
  };
}
export function supplyStatus(state, item, request = false) {
  const rules = careRules(state);
  const stack = state.inventory?.find(s => s.id === item.id && s.type === 'gear');
  const { left, low, text } = condition(stack ?? item, rules);
  const discard =
    !request && ((item.family === 'brush' && rules.consumeBrush) || (item.family === 'hose' && rules.consumeHose));
  const cost = rules.infiniteDurability
    ? 0
    : request
      ? rules.requestWear
      : discard
        ? left
        : item.family === 'soap'
          ? rules.soapCost
          : rules[item.family + 'Wear'];
  const count = stack?.count ?? 0;
  return { left, low, text, cost, count, available: count > 0 && left + (count - 1) * item.durability >= cost };
}
export function supplies(wash, rules, state) {
  const gear = bondItems(state).filter(i => i.type === 'gear');
  const needed = [];
  if (rules.brushRequired) needed.push('brush');
  if (wash && rules.hoseRequired) needed.push('hose');
  if (wash && rules.soapCost) needed.push('soap');
  return needed.map(family => {
    const choices = gear.filter(i => i.family === family).map(i => ({ ...i, ...supplyStatus(state, i) }));
    const selected =
      choices.find(i => i.id === state.careEquipment?.[family] && i.count) ||
      choices.find(i => i.available) ||
      choices.find(i => i.count) ||
      choices[0];
    return { ...selected, choices };
  });
}
export function groomingXP(wash, rules, items) {
  const base = wash ? rules.washXP : rules.brushXP;
  const bonus = items.reduce((n, i) => n + (i.count ? (rules[i.rarity + 'Bonus'] ?? 0) : 0), 0);
  return Math.round(base * (1 + bonus / (100 * Math.max(items.length, 1))));
}
