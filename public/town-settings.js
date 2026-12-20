import { storeItems } from './store-items.js';
import { defaultGardenRows, plotDefaults, seeds, cropReward, growthMinutes, itemsPerHarvest } from './orchard.js';

export const townSections = [
  [
    'Garden Plots',
    [
      {
        key: 'gardenRows',
        label: 'Rows per page',
        hint: 'Each row holds five plots. Changing pages keeps all plants and purchases.',
        min: 1,
        max: 4,
        value: defaultGardenRows
      },
      {
        key: 'freePlots',
        label: 'Free Plots',
        hint: 'Includes the permanent apple tree. Purchased and planted plots stay available.',
        min: 1,
        max: 1200,
        value: plotDefaults.freePlots
      },
      { key: 'firstPlotPrice', label: 'First Plot Price (g)', value: plotDefaults.firstPlotPrice },
      {
        key: 'plotIncrement',
        label: 'Price Increase (g)',
        hint: 'Added for each plot owned beyond the free allowance.',
        value: plotDefaults.plotIncrement
      }
    ]
  ],
  [
    'Growth Time',
    seeds.map(({ crop, name }) => ({
      key: 'minutes-' + crop,
      label: name.replace(' Seed', '') + ' (minutes)',
      value: growthMinutes({}, crop),
      min: 0.1,
      max: 525600,
      step: 0.1
    }))
  ],
  [
    'Items per Harvest',
    seeds.map(({ crop }) => ({
      key: 'yield-' + crop,
      label: cropReward(crop).name,
      value: itemsPerHarvest({}, crop),
      min: 1
    }))
  ],
  [
    'General Store Prices',
    storeItems.map(({ id, name, price }) => ({ key: 'price-' + id, label: name + ' (g)', value: price }))
  ],
  [
    'Produce Sale Prices',
    seeds.map(({ crop }) => {
      const { id, name } = cropReward(crop);
      return { key: 'sale-' + id, label: name + ' (g)', value: '' };
    })
  ]
];
const fields = townSections.flatMap(([, rows]) => rows);
export const townDefaults = Object.fromEntries(fields.map(({ key, value }) => [key, value]));

export function validateTownSettings(values) {
  if (
    !values ||
    typeof values !== 'object' ||
    Array.isArray(values) ||
    Object.keys(values).some(key => !Object.hasOwn(townDefaults, key))
  )
    throw new Error('Invalid Garden or General Store settings.');
  for (const { key, label, min = 0, max = 1000000, step = 1 } of fields) {
    if (!Object.hasOwn(values, key)) continue;
    const value = values[key];
    if (!Number.isFinite(value) || value < min || value > max || !Number.isInteger(value * (1 / step)))
      throw new Error('Invalid setting for ' + label + '.');
  }
  return { ...values };
}
