import { localCalendarDate } from './dates.js';

export const questDefaults = {
  dailyGold: 10,
  weeklyGold: 50,
  monthlyGold: 200,
  forageMax: 3,
  dailyGoal: 3,
  weeklyGoal: 3
};

export const questPeriods = {
  daily: { label: 'Daily', slots: 5, objectives: ['login', 'forage', 'groom', 'pet', 'feed'] },
  weekly: { label: 'Weekly', slots: 3, objectives: ['dailies', 'breed'] },
  monthly: { label: 'Monthly', slots: 3, objectives: ['weeklies', 'breed'] }
};

// Keep previews out of playable totals and reward claims. See docs/quests.md.
export const questPreviews = {
  groom: 'Grooming',
  pet: 'Petting',
  feed: 'Feeding',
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
  return Object.keys(questPeriods).some(period => state.quests?.[period]?.key !== calendar[period].key);
}

export function questGold(state, period) {
  const key = period + 'Gold';
  return state.settings.quests?.[key] ?? questDefaults[key];
}
