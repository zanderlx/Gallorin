import { localCalendarDate } from './dates.js';

export const careSections = {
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
