import { cosmicSections } from './cosmic-rules.js';
import { activitySettings } from './foraging-engine.js';
import { defaultSaleModifiers, saleModifierFields, saleModifierLimit } from './sale-pricing.js';
import { defaultItemSalePrices } from './item-sales.js';
import { questDefaults } from './quest-rules.js';
import { bondSections } from './bond-rules.js';
import { careSections } from './care-rules.js';
import { townSections } from './town-settings.js';

// Keys are also the allowlist for the atomic developer-settings action.
// A missing town sale override means "inherit", distinct from a zero price.
export function developerFields(defaults = {}) {
  const fields = [];
  function add(category, tab, scope, rows, keywords = '') {
    for (const row of rows) {
      const { key, label, hint = '', value, min = 0, max = 1000000, step = 1, group = '', aliases = '' } = row;
      const id = scope ? scope + '.' + key : key;
      const baseline = scope === 'balance' ? null : ((scope ? defaults[scope]?.[key] : defaults[key]) ?? value);
      fields.push({
        id,
        key,
        scope,
        category,
        tab,
        group,
        label,
        hint,
        min,
        max,
        step,
        baseline,
        terms: [category, tab, group, label, hint, keywords, aliases, key.replace(/([a-z])([A-Z])/g, '$1 $2')]
          .join(' ')
          .toLowerCase()
      });
    }
  }
  add(
    'Activities',
    'Wilds Foraging',
    'activities',
    [
      { key: 'gridSize', label: 'Grid Size', hint: 'Rows and columns on the board.', min: 4, max: 16 },
      {
        key: 'secondsPerItem',
        label: 'Time per Match',
        hint: 'Seconds restored per match, in 0.25-second steps.',
        max: 60,
        step: 0.25
      },
      {
        key: 'totalSeconds',
        label: 'Timer Total',
        hint: 'Starting time and maximum refill in seconds.',
        min: 1,
        max: 3600
      },
      { key: 'noTimer', label: 'No Timer', hint: 'End the round with Finish Foraging.' },
      { key: 'foodCount', label: 'Foods per Round', hint: 'Number of ingredient types on the board.', min: 1, max: 5 }
    ].map(row => ({ ...row, value: activitySettings()[row.key] })),
    'forage minigame'
  );
  add(
    'Encounters',
    '',
    '',
    [
      {
        key: 'horsesPerSearch',
        label: 'Horses Per Search',
        hint: 'Horses in each new clearing.',
        min: 1,
        max: 12,
        value: 3
      },
      {
        key: 'searchCooldownEnabled',
        label: 'Enable Search Cooldown',
        hint: 'Wait between searches. Tamed horses are still replaced.',
        value: true
      },
      {
        key: 'searchCooldownSeconds',
        label: 'Search Cooldown (Seconds)',
        hint: 'Delay between searches across all zones.',
        min: 1,
        max: 86400,
        value: 90
      }
    ],
    'wilds spawn respawn'
  );
  for (const [tab, rows] of Object.entries(cosmicSections))
    add('Cosmics', tab, 'cosmics', rows, 'wilds spawn horseshoes boost');
  add('Stables', '', '', [
    {
      key: 'stableCapacity',
      label: 'Stable Capacity',
      hint: 'Maximum horses when the limit is enabled.',
      min: 1,
      max: 10000,
      value: 50
    },
    {
      key: 'ignoreStableLimit',
      label: 'Ignore Stable Capacity',
      hint: 'Allow new horses beyond the stable limit.',
      value: true
    },
    {
      key: 'horseUpdatesEnabled',
      label: 'Override Horse Data',
      hint: 'Enable the Edit tab in My Horses.',
      value: false
    },
    {
      key: 'providedHorseArtwork',
      label: 'Use Provided SVG Artwork',
      hint: 'Turn off to use trait-based horse artwork.',
      value: true
    }
  ]);
  add(
    'Taming',
    '',
    '',
    [
      {
        key: 'lassoTamingEnabled',
        label: 'Tame with Lassos',
        hint: 'Allow lassos for any wild horse.',
        value: true
      },
      {
        key: 'lassosPerTame',
        label: 'Lassos per Tame',
        min: 1,
        value: 1
      },
      {
        key: 'appleTamingEnabled',
        label: 'Tame with Apples',
        hint: 'Turn both methods off to tame for free.',
        value: true
      },
      {
        key: 'applesPerTame',
        label: 'Apples per Tame',
        hint: 'Common apples are used first.',
        min: 1,
        value: 3
      },
      {
        key: 'sellOnTameEnabled',
        label: 'Sell During Taming',
        hint: 'Offer a sale in the naming dialog for every taming method.',
        value: true
      },
      {
        key: 'startingLassos',
        label: 'Starting Lassos',
        hint: 'Granted once to new players on this device. Existing inventories stay unchanged.',
        value: 5
      }
    ],
    'capture encounter & stable settings required cost'
  );
  add(
    'Economy',
    'Gold',
    'balance',
    [
      { key: 'gold', label: 'Current Gold', hint: 'Changes your saved balance. Excluded from resets.', max: 1000000000 }
    ],
    'money currency coins'
  );
  add(
    'Economy',
    'Horse Sales',
    '',
    [{ key: 'sellingPrice', label: 'Base Horse Price', hint: 'Gold before bonuses and multipliers.', value: 20 }],
    'money sell'
  );
  add(
    'Economy',
    'Horse Sales',
    'saleModifiers',
    saleModifierFields.map(([key, label, hint]) => {
      const bonus = key.endsWith('Bonus');
      return {
        key,
        label,
        hint,
        value: defaultSaleModifiers[key],
        group: key.startsWith('mutation') ? 'Mutation Bonuses' : bonus ? 'Sale Bonuses' : 'Cosmic Multipliers',
        max: saleModifierLimit(key),
        step: bonus ? 1 : 0.1
      };
    }),
    'money horse price sell'
  );
  add(
    'Economy',
    'Item Sales',
    'itemSalePrices',
    Object.entries(defaultItemSalePrices).map(([key, value]) => ({
      key,
      label: key[0].toUpperCase() + key.slice(1) + ' Food Sale Price',
      value,
      hint: 'Gold earned per item.'
    })),
    'money sell'
  );
  add(
    'Quest Board',
    'Rewards',
    'quests',
    ['daily', 'weekly', 'monthly'].map(period => ({
      key: period + 'Gold',
      label: period[0].toUpperCase() + period.slice(1) + ' Gold per Quest',
      value: questDefaults[period + 'Gold'],
      min: 1,
      hint: 'Paid when the quest has no horseshoe reward.'
    })),
    'quest gold payout'
  );
  add(
    'Quest Board',
    'Objectives',
    'quests',
    [
      {
        key: 'forageMax',
        label: 'Maximum Foraging Rounds',
        min: 1,
        max: 100,
        value: questDefaults.forageMax,
        hint: 'From the next daily reset, draw a target between one and this many rounds.'
      },
      {
        key: 'distinctHorses',
        label: 'Require different horses',
        value: questDefaults.distinctHorses,
        hint: 'From the next daily reset. When off, repeated rewarded care can count up to the daily limit.'
      },
      ...['groom', 'feed'].flatMap(id =>
        ['Min', 'Max'].map(bound => ({
          key: id + bound,
          label: (bound === 'Min' ? 'Minimum' : 'Maximum') + ' horses to ' + id,
          min: 1,
          max: 100,
          value: questDefaults[id + bound],
          hint: 'From the next daily reset. The draw accounts for the number of horses owned.'
        }))
      ),
      {
        key: 'petGoal',
        label: 'Horses to pet',
        min: 1,
        max: 100,
        value: questDefaults.petGoal,
        hint: 'From the next daily reset. Limited by the size of your stable.'
      },
      {
        key: 'dailyGoal',
        label: 'Daily Quests Required Each Week',
        min: 1,
        max: 35,
        value: questDefaults.dailyGoal,
        hint: 'Daily completions required from next Monday. Five are playable each day.'
      },
      {
        key: 'weeklyGoal',
        label: 'Weekly Quests Required Each Month',
        min: 1,
        max: 4,
        value: questDefaults.weeklyGoal,
        hint: 'Weekly completions required from next month. One is playable each week.'
      }
    ],
    'quest targets missions'
  );
  for (const [tab, rows] of Object.entries(bondSections)) add('Bond', tab, 'bond', rows, 'requests horse friendship');
  for (const [tab, rows] of Object.entries(careSections)) add('Horse Care', tab, 'care', rows, 'horse care');
  for (const [section, rows] of townSections) {
    const store = section === 'General Store Prices';
    const produce = section === 'Produce Sale Prices';
    add(
      store ? 'General Store' : produce ? 'Economy' : 'Garden',
      store ? 'Prices' : produce ? 'Produce Sales' : section,
      'town',
      rows,
      store
        ? 'shop buy cost gold money'
        : produce
          ? 'garden sell gold money price forage'
          : 'plant crops harvest growth plots'
    );
  }
  return fields;
}

export function readDeveloperValue(state, field) {
  const { scope, key, baseline } = field;
  if (scope === 'balance') return state.gold;
  if (scope === 'activities') return activitySettings(state.settings.activities)[key] ?? baseline;
  return (scope ? state.settings[scope]?.[key] : state.settings[key]) ?? baseline;
}

export function findSettings(fields, query) {
  const words = query.toLowerCase().trim().split(/\s+/);
  return fields.filter(field => words.every(word => field.terms.includes(word)));
}

export function validateDeveloperChanges(changes, defaults) {
  const index = new Map(developerFields(defaults).map(field => [field.id, field]));
  if (!changes || typeof changes !== 'object' || Array.isArray(changes) || !Object.keys(changes).length)
    throw new Error('Choose settings to save.');
  return Object.entries(changes).map(([id, value]) => {
    const field = index.get(id);
    if (!field) throw new Error('Unknown developer setting.');
    const { baseline, min, max, step, label } = field;
    const valid =
      typeof baseline === 'boolean'
        ? typeof value === 'boolean'
        : (baseline === '' && value === '') ||
          (Number.isFinite(value) &&
            value >= min &&
            value <= max &&
            Math.round(value * (1 / step)) / (1 / step) === value);
    if (!valid) throw new Error('Invalid value for ' + label + '.');
    return { ...field, value };
  });
}
