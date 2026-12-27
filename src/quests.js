import { shoeReward } from '../public/cosmic-rules.js';
import { addItem } from './inventory.js';
import { randomUUID } from 'node:crypto';
import { careRules } from '../public/care-rules.js';
import {
  careObjectives,
  questCalendar,
  questDefaults,
  questGold,
  questPeriods,
  questPreviews
} from '../public/quest-rules.js';

function draw(period, settings, random) {
  const { slots, objectives } = questPeriods[period];
  const pool = objectives.filter(id => id !== 'login');
  const selected = period === 'daily' ? ['login'] : [];
  while (pool.length && selected.length < slots) {
    selected.push(...pool.splice(Math.floor(random() * pool.length), 1));
  }
  // Keep the playable notices above previews, preserving draw order within each group.
  selected.sort((a, b) => Number(!!questPreviews[a]) - Number(!!questPreviews[b]));
  const betweenOneAnd = max => 1 + Math.floor(random() * max);
  const targets = {
    login: () => 1,
    forage: () => betweenOneAnd(settings.forageMax),
    groom: () => settings.groomMin + betweenOneAnd(settings.groomMax - settings.groomMin + 1) - 1,
    pet: () => settings.petGoal,
    feed: () => settings.feedMin + betweenOneAnd(settings.feedMax - settings.feedMin + 1) - 1,
    dailies: () => settings.dailyGoal,
    weeklies: () => settings.weeklyGoal,
    breed: () => (period === 'weekly' ? 25 : 100)
  };
  return selected.map(id => ({ id, target: targets[id](), progress: 0, claimed: false }));
}

function advance(quests, period, id) {
  const item = quests[period].items.find(q => q.id === id);
  if (!item || questPreviews[id] || item.progress >= item.target) return;
  item.progress++;
  if (item.progress !== item.target) return;
  if (period === 'daily') advance(quests, 'weekly', 'dailies');
  if (period === 'weekly') advance(quests, 'monthly', 'weeklies');
}

export function refreshQuests(state, now = new Date(), random = Math.random) {
  const calendar = questCalendar(now);
  const quests = (state.quests ??= {});
  let changed = false;
  for (const [period, { key }] of Object.entries(calendar)) {
    if (quests[period]?.key === key) continue;
    quests[period] = { key, items: draw(period, { ...questDefaults, ...state.settings.quests }, random) };
    changed = true;
  }
  // Only today's login counts. Reset all expired periods before crediting it.
  if (changed) advance(quests, 'daily', 'login');
  // Initialize each fresh draw or old preview once. Later sales, settings edits
  // and reloads must not reroll today's targets or undo a completion.
  for (const item of quests.daily.items) {
    if (!careObjectives.includes(item.id) || item.horseIds) continue;
    item.distinct = state.settings.quests?.distinctHorses ?? questDefaults.distinctHorses;
    item.horseIds = [];
    const limit = item.distinct ? 1 : careRules(state)[item.id + 'Limit'];
    if (!item.claimed && !item.progress)
      item.target = Math.min(item.target, Math.max(1, (state.horses?.length ?? 0) * limit));
    changed = true;
  }
  return changed;
}

export function resetQuestProgress(state) {
  for (const { items } of Object.values(state.quests)) {
    for (const item of items) {
      item.progress = 0;
      item.claimed = false;
      if (careObjectives.includes(item.id)) item.horseIds = [];
    }
  }
  advance(state.quests, 'daily', 'login');
}

export function recordCare(state, id, horseId) {
  const item = state.quests.daily.items.find(q => q.id === id);
  if (!item || item.progress >= item.target || (item.distinct && item.horseIds.includes(horseId))) return;
  item.horseIds.push(horseId);
  advance(state.quests, 'daily', id);
}

export function recordForaging(state, counts) {
  // A completed round with at least one match counts once, even below the item payout threshold.
  if (Object.values(counts).some(n => n >= 3)) advance(state.quests, 'daily', 'forage');
}

export function claimQuest(state, { period, key, id }) {
  if (!Object.hasOwn(questPeriods, period) || state.quests[period].key !== key)
    throw new Error('These quests have reset. Check the new board.');
  const item = state.quests[period].items.find(q => q.id === id);
  if (!item || questPreviews[id] || item.progress !== item.target || item.claimed)
    throw new Error('This quest has no reward to claim.');
  const reward = shoeReward(state, id);
  const amount = reward ? 0 : questGold(state, period);
  if (reward) addItem(state, reward);
  else {
    if (!Number.isSafeInteger(amount) || amount < 1 || !Number.isSafeInteger(state.gold + amount))
      throw new Error('This reward would exceed the supported gold balance.');
    state.gold += amount;
  }
  item.claimed = true;
  state.transactions.push({
    id: randomUUID(),
    type: 'Quest reward',
    period,
    key,
    quest: id,
    ...(reward && { itemId: reward.id, count: reward.count }),
    amount,
    at: new Date().toISOString()
  });
}
