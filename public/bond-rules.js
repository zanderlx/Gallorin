import { baseItems, bondItems } from './bond-items.js';
import { skillProgress, skillXPRequirements } from './skill-progress.js';

export const relationships = [
  'Stranger',
  'Acquainted',
  'Familiar',
  'Friendly',
  'Comfortable',
  'Trusted',
  'Affectionate',
  'Devoted',
  'Loyal',
  'Cherished',
  'Soulbound'
];
const thresholds = [125, 300, 525, 850, 1250, 1700, 2200, 2650, 3100, 3500];
const field = (key, label, value, min = 0, max = 100) => ({ key, label, value, min, max });
export const bondSections = {
  Requests: [
    field('interval', 'Minutes between opportunities', 30, 1, 1440),
    field('chance', 'Request chance per horse (%)', 25),
    field('active', 'Active requests across My Horses', 5, 1, 100),
    field('limit', 'Requests per horse each day', 3, 1, 100),
    field('duration', 'Minutes before expiration', 240, 1, 1440),
    field('food', 'Food requests (%)', 65),
    field('personality', 'Personality influence (percentage points)', 10, 0, 30),
    field('gift', 'Gift chance from level 5 (%)', 10),
    field('rareGift', 'Rare gift chance from level 9 (%)', 20)
  ],
  Preferences: [
    field('favorite', 'Favorite treat bonus (%)', 100, 0, 500),
    field('liked', 'Liked treat bonus (%)', 50, 0, 500),
    field('activity', 'Favorite activity bonus (%)', 50, 0, 500),
    field('tool', 'Preferred supply bonus (%)', 50, 0, 500),
    field('disliked', 'Disliked treat penalty (%)', 50)
  ],
  Progression: thresholds.map((xp, i) =>
    field(
      'level' + (i + 1),
      'XP to reach level ' + (i + 1) + ' · ' + relationships[i + 1],
      xp,
      1,
      skillXPRequirements[i]
    )
  )
};
const defaults = Object.fromEntries(
  Object.values(bondSections)
    .flat()
    .map(f => [f.key, f.value])
);
export const bondRules = state => ({ ...defaults, ...state?.settings?.bond });
export function bondProgress(value, state) {
  const { level, xp } = value;
  // Keep the existing final skill bar and all progress already earned within level 10.
  if (level >= 10) return skillProgress(value);

  const xpNeeded = bondRules(state)['level' + (level + 1)];
  return { level, xp, maxed: false, xpNeeded, percent: Math.min(100, Math.floor((100 * xp) / xpNeeded)) };
}
// Deterministic assignment gives existing horses preferences without rewriting their saves.
export function preferences(horse, legacy = false) {
  let seed = 2166136261;
  for (const ch of horse.id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  function take(list) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return list.splice(seed % list.length, 1)[0];
  }
  const foods = baseItems.filter(i => i.type === 'food').map(i => i.id);
  return {
    favorite: take(foods),
    liked: take(foods),
    disliked: take(foods),
    activity: take(['brush', 'hose', 'soap']),
    tool:
      horse.preferredSupply ??
      (legacy
        ? take(['brush', 'hose', 'soap', 'good-brush', 'luxury-brush', 'shampoo', 'conditioner', 'conditioner'])
        : take(baseItems.filter(i => i.type === 'gear').map(i => i.id)))
  };
}
export function preferenceXP(horse, item, state, base = item.xp) {
  const p = preferences(horse),
    r = bondRules(state),
    level = horse.skills.bond.level;
  let bonus = 0;
  if (level >= 2 && p.favorite === item.id) bonus = r.favorite;
  if (level >= 4) {
    if (p.liked === item.id) bonus = r.liked;
    if (p.disliked === item.id) bonus = -r.disliked;
    if (item.type === 'gear' && p.activity === item.family) bonus += r.activity;
    if (item.id === p.tool) bonus += r.tool;
  }
  return Math.round((base * (100 + bonus)) / 100);
}
export function requestItems(state, offer) {
  return bondItems(state).filter(
    i =>
      i.enabled &&
      (i.type === 'food'
        ? i.id === offer.item && state.settings.care?.['allow-' + i.id] !== false
        : i.family === offer.item)
  );
}
export function currentOffer(state, id, now = Date.now()) {
  const offer = state.bonds?.offers?.[id];
  return offer?.expires > now ? offer : null;
}
export function progressAfter(value, state, amount) {
  const rules = bondRules(state);
  let { level, xp } = value;
  if (bondProgress(value, state).maxed) return { value, xp: 0 };
  xp += amount;
  while (level < 10 && xp >= rules['level' + (level + 1)]) {
    xp -= rules['level' + (level + 1)];
    level++;
  }
  const overflow = level === 10 ? Math.max(0, xp - skillXPRequirements[10]) : 0;
  return { value: { level, xp: xp - overflow }, xp: Math.max(0, amount - overflow) };
}
