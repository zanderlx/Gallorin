import { localCalendarDate } from './dates.js';

export const questDefaults = {
  dailyGold: 8,
  weeklyGold: 100,
  monthlyGold: 400,
  forageMax: 3,
  groomMin: 1,
  groomMax: 2,
  feedMin: 1,
  feedMax: 3,
  petGoal: 1,
  distinctHorses: true,
  dailyGoal: 15,
  weeklyGoal: 3
};

export const questPeriods = {
  daily: { label: 'Daily', slots: 5, objectives: ['login', 'forage', 'groom', 'pet', 'feed'] },
  weekly: { label: 'Weekly', slots: 3, objectives: ['dailies', 'breed'] },
  monthly: { label: 'Monthly', slots: 3, objectives: ['weeklies', 'breed'] }
};

export const careObjectives = ['groom', 'pet', 'feed'];
// Keep previews out of playable totals and reward claims. See docs/quests.md.
export const questPreviews = {
  breed: 'Breeding'
};

export function questCalendar(now = new Date()) {
  const y = now.getFullYear(),
    m = now.getMonth(),
    d = now.getDate();
  const monday = d - ((now.getDay() + 6) % 7);
  // Construct each local midnight independently, including on 23- and 25-hour days.
  const window = (start, end) => ({ key: localCalendarDate(start), end });
  return {
    daily: window(now, new Date(y, m, d + 1)),
    weekly: window(new Date(y, m, monday), new Date(y, m, monday + 7)),
    monthly: window(new Date(y, m, 1), new Date(y, m + 1, 1))
  };
}

export function questsDue(state, calendar = questCalendar()) {
  return (
    state.quests?.daily?.items?.some(item => careObjectives.includes(item.id) && !item.horseIds) ||
    Object.keys(questPeriods).some(period => state.quests?.[period]?.key !== calendar[period].key)
  );
}

export function questGold(state, period) {
  const key = period + 'Gold';
  return state.settings.quests?.[key] ?? questDefaults[key];
}
