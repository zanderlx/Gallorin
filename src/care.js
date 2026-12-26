import { takeItem } from './inventory.js';
import { useSupply } from './equipment.js';
import {
  careFoods,
  careRules,
  careStatus,
  coatSpots,
  groomStages,
  supplies,
  groomingXP
} from '../public/care-rules.js';
import { progressAfter, preferenceXP } from '../public/bond-rules.js';

// Called only on the queued store's private snapshot. The activity checks its
// own completion and pays its costs before the reward and history are recorded.
export function completeCare(state, payload, id, perform, now = Date.now()) {
  const horse = state.horses.find(h => h.id === payload.id);
  if (!horse) throw new Error('Choose a horse currently in My Horses.');
  const rules = careRules(state);
  const { key, count, blocked } = careStatus(horse, id, rules, now);
  // Each success increments the horse revision during persistence. Replaying the
  // same interaction cannot charge again, even with a higher daily limit.
  if (payload.key !== key || payload.revision !== horse.revision)
    throw new Error('This horse or day has changed. Reopen Care.');
  if (blocked) throw new Error(blocked);
  const reward = perform(state, payload, rules);
  const { value, xp } = progressAfter(horse.skills.bond, state, reward);
  horse.skills.bond = value;
  horse.care ??= {};
  horse.care[id] = { key, count: count + 1, at: now, xp };
}
export function feed(state, { food, count, id }, rules) {
  const treat = [...careFoods, ...(state.bondItems ?? []).filter(i => i.custom && i.type === 'food')].find(
    f => f.id === food
  );
  if (!treat || rules['allow-' + food] === false || count !== rules.feedCost)
    throw new Error('Select an available treat and quantity.');
  takeItem(state, food, 'food', rules.feedCost);
  return preferenceXP(
    state.horses.find(h => h.id === id),
    treat,
    state,
    rules[treat.rarity + 'XP']
  );
}
export function pet(state, { duration }, rules) {
  if (duration !== rules.petSeconds * 1000) throw new Error('Finish petting the horse.');
  return rules.petXP;
}
export function groom(state, { wash, stages, tools }, rules) {
  if (typeof wash !== 'boolean' || !Array.isArray(stages)) throw new Error('Choose a grooming method.');
  const expected = groomStages(wash, rules);
  if (
    stages.length !== expected.length ||
    expected.some(({ required }, i) => {
      const spots = stages[i];
      return (
        !Array.isArray(spots) ||
        spots.length !== required ||
        new Set(spots).size !== required ||
        spots.some(n => !Number.isInteger(n) || n < 0 || n >= coatSpots.length)
      );
    })
  )
    throw new Error('Finish every grooming stage.');
  const items = supplies(wash, rules, state);
  if (tools !== undefined && JSON.stringify(tools) !== JSON.stringify(items.map(i => i.id)))
    throw Error('Grooming supplies changed. Reopen Care.');
  for (const item of items) useSupply(state, item);
  return groomingXP(wash, rules, items);
}
