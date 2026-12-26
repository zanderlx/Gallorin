import { localCalendarDate } from './dates.js';

import { baseItems } from './bond-items.js';
import { HARVESTS } from './harvest-rewards.js';
export const careFoods = [...HARVESTS.apple, ...HARVESTS.carrot, ...HARVESTS.berry, ...HARVESTS.peach];
export const careSections = {
  Grooming: [
    { key: 'brushRequired', label: 'Require a brush', value: true, hint: 'Both grooming methods.' },
    { key: 'hoseRequired', label: 'Require a hose', value: true, hint: 'Full Wash only.' },
    { key: 'consumeBrush', label: 'Use up the required brush', value: false },
    { key: 'consumeHose', label: 'Use up the required hose', value: false },
    { key: 'soapCost', label: 'Soap per full wash', value: 1, max: 100, hint: 'Zero removes the soap requirement.' },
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
export function supplies(wash, rules, state) {
  const items = [];
  if (rules.brushRequired) {
    const brushes = baseItems.filter(i => i.art === 'brush');
    const { id, name } =
      brushes.find(brush => state?.inventory?.some(i => i.type === 'gear' && i.id === brush.id && i.count > 0)) ??
      brushes[0];
    items.push({ id, name, cost: Number(rules.consumeBrush) });
  }
  if (wash && rules.hoseRequired) items.push({ id: 'hose', name: 'Hose', cost: Number(rules.consumeHose) });
  if (wash && rules.soapCost) items.push({ id: 'soap', name: 'Soap', cost: rules.soapCost });
  return items;
}
