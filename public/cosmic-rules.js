import { questCalendar } from './quest-rules.js';
import { defaultSpawnSettings } from './spawn-config.js';

export const shoes = [
  ['Iron', 2, 15, 60, 10, 'forage', 'Daily foraging'],
  ['Silver', 4, 20, 150, 7, 'feed', 'Daily feeding'],
  ['Crystal', 8, 30, 400, 5, 'dailies', 'Weekly completion'],
  ['Gold', 16, 45, 1000, 3, 'weeklies', 'Monthly completion']
].map(([tier, multiplier, minutes, price, stock, objective, reward]) => ({
  id: tier.toLowerCase() + '-horseshoe',
  type: 'gear',
  name: tier + ' Horseshoe',
  tier,
  multiplier,
  minutes,
  price,
  stock,
  objective,
  reward
}));

export const shoeById = id => shoes.find(item => item.id === id);
export function shoeRules(settings, shoe) {
  const rules = settings?.cosmics;
  return {
    multiplier: rules?.[shoe.tier + 'Boost'] ?? shoe.multiplier,
    minutes: rules?.[shoe.tier + 'Minutes'] ?? shoe.minutes,
    interval: rules?.shoeInterval ?? 5,
    stock: rules?.[shoe.tier + 'Stock'] ?? shoe.stock,
    reward: rules?.[shoe.tier + 'Reward'] ?? 1
  };
}

export function shoeReward(state, objective) {
  const shoe = shoes.find(item => item.objective === objective);
  if (!shoe) return;
  const count = shoeRules(state.settings, shoe).reward;
  if (count) return { ...shoe, count };
}

export function weeklyStock(state, shoe, week = questCalendar().weekly.key) {
  const purchased = state.shoePurchases?.week === week ? (state.shoePurchases[shoe.id] ?? 0) : 0;
  return Math.max(0, shoeRules(state.settings, shoe).stock - purchased);
}

export const rateKey = name => name.replaceAll(' ', '') + 'Chance';
export function cosmicRates(settings, spawning = defaultSpawnSettings) {
  return spawning.cosmic.map(entry => ({ ...entry, chance: settings?.cosmics?.[rateKey(entry.name)] ?? entry.chance }));
}
export const totalChance = rates => Number(rates.reduce((sum, item) => sum + item.chance, 0).toFixed(12));
export const cosmicSections = {
  Spawns: [
    {
      key: 'minutes',
      label: 'Minutes between Cosmic rolls',
      value: 10,
      min: 0.01,
      step: 0.01,
      hint: 'One hidden timer for all zones. Changing this interval or reopening Gallorin restarts it.'
    },
    {
      key: 'limit',
      label: 'Maximum waiting or wild Cosmics',
      value: 3,
      min: 1,
      max: 30,
      hint: 'Includes all zones. Lowering the limit keeps existing horses.'
    },
    ...defaultSpawnSettings.cosmic.map(({ name, chance }) => ({
      key: rateKey(name),
      label: name + ' chance (%)',
      group: 'Chance per roll',
      value: chance,
      max: 100,
      step: 0.001
    }))
  ],
  Horseshoes: [
    {
      key: 'shoeInterval',
      label: 'Minutes between bonus rolls',
      value: 5,
      min: 0.01,
      step: 0.01,
      hint: 'Also rolls on use and at expiry. Timing and boosts apply to the next shoe used.'
    },
    ...shoes.flatMap(shoe => [
      { key: shoe.tier + 'Boost', group: shoe.name, label: shoe.tier + ' multiplier', min: 1, value: shoe.multiplier },
      {
        key: shoe.tier + 'Minutes',
        group: shoe.name,
        label: shoe.tier + ' duration (minutes)',
        min: 0.01,
        step: 0.01,
        max: 1000000000,
        value: shoe.minutes
      }
    ])
  ],
  Supply: shoes.flatMap(shoe => [
    {
      key: shoe.tier + 'Stock',
      group: shoe.name,
      label: shoe.tier + ' weekly stock',
      value: shoe.stock,
      hint: 'Restocks on Monday at midnight.'
    },
    {
      key: shoe.tier + 'Reward',
      group: shoe.name,
      label: shoe.reward + ' reward',
      value: 1,
      hint: 'Horseshoes per claim. Set to zero to award gold instead.'
    }
  ])
};

export function shoeTime(shoe, now = Date.now()) {
  const seconds = Math.ceil((shoe.endsAt - now) / 1000);
  if (seconds <= 0) return '';
  const minutes = Math.floor(seconds / 60);
  if (minutes >= 1440) return Math.floor(minutes / 1440) + 'd ' + Math.floor((minutes % 1440) / 60) + 'h';
  return minutes + 'm ' + String(seconds % 60).padStart(2, '0') + 's';
}
