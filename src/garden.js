import { randomUUID } from 'node:crypto';
import {
  freePlots,
  gardenPlants,
  itemsPerHarvest,
  secondsToHarvest,
  seeds,
  gardenPlots,
  ownedPlots,
  nextPlot
} from '../public/orchard.js';
import { HARVESTS } from '../public/harvest-rewards.js';
import { pickWeighted } from './spawning.js';
import { extraHarvest } from '../public/bond-items.js';
import { addItem, takeItem } from './inventory.js';

// Older saves included free slots in unlocked. Keep purchases and occupied plots.
export function rememberPlots(state) {
  if (!state.garden) return;
  const unlocked = new Set(state.garden.unlocked);
  if (!state.settings.town) {
    for (let i = 0; i < freePlots(state); i++) unlocked.delete(i);
  }
  for (const plot of ownedPlots(state)) if (plot >= freePlots(state)) unlocked.add(plot);
  state.garden.unlocked = [...unlocked];
}

export function buyPlot(state, plot) {
  const owned = ownedPlots(state);
  const { index, price: plotPrice } = nextPlot(owned, state);
  if (plot !== index) throw new Error('Choose the next available plot.');
  if (state.gold < plotPrice) throw new Error('Not enough gold for this plot.');
  state.garden ??= {};
  rememberPlots(state);
  state.garden.unlocked.push(plot);
  state.gold -= plotPrice;
  state.transactions.push({
    id: randomUUID(),
    type: 'Garden plot purchased',
    plot: plot + 1,
    amount: -plotPrice,
    at: new Date().toISOString()
  });
}

export function clearPlot(state, plot, plantId, rng) {
  if (plot === 0 || plantId === 'permanent') throw new Error('The permanent apple tree must stay.');
  const plant = gardenPlots(state)[plot];
  if (!Number.isInteger(plot) || !plant || plant.id !== plantId)
    throw new Error('This plant has changed. Reopen the plot.');
  const harvest = secondsToHarvest(plant, state) ? [] : harvestGarden(state, plantId, false, rng);
  rememberPlots(state);
  // Stabilize implicit positions in older saves before removing an array element.
  state.garden.trees.forEach((entry, i) => (entry.plot ??= i + 1));
  state.garden.trees = state.garden.trees.filter(entry => entry.id !== plantId);
  return harvest;
}

export function plantSeed(state, plot, seedId) {
  const seed = seeds.find(item => item.id === seedId);
  if (!seed) throw new Error('Choose a garden seed.');
  const plots = gardenPlots(state);
  const owned = ownedPlots(state);
  if (plot === undefined) plot = plots.findIndex((entry, i) => !entry && owned.has(i));
  if (!Number.isInteger(plot) || plots[plot] !== null) throw new Error('Choose an empty plot.');
  if (!owned.has(plot)) throw new Error('Buy this plot before planting.');
  takeItem(state, seedId, 'materials', 1);
  state.garden ??= {};
  state.garden.trees ??= [];
  state.garden.trees.push({ id: randomUUID(), plot, crop: seed.crop, plantedAt: Date.now() });
}

export function harvestGarden(state, id, all = false, rng = Math.random) {
  const now = Date.now();
  const ready = gardenPlants(state).filter(tree => (all || tree.id === id) && secondsToHarvest(tree, state, now) === 0);
  if (!ready.length) throw new Error('This plot is not ready to harvest.');
  state.garden ??= {};
  const counts = new Map();
  for (const tree of ready) {
    const crop = tree.crop ?? 'apple';
    const pool = [...HARVESTS[crop], ...extraHarvest(state, crop, 'garden')];
    const quantity = itemsPerHarvest(state, tree.crop);
    const weight = item =>
      item.custom ? item.weight : (state.settings.town?.['weight-' + item.id] ?? Math.round(item.chance * 100));
    for (let i = 0; i < quantity; i++) {
      const item = pickWeighted(pool, weight, rng);
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    if (tree.id === 'permanent') state.garden.lastHarvest = now;
    else tree.harvestedAt = now;
  }
  const harvest = [];
  for (const [item, count] of counts) {
    addItem(state, { ...item, type: 'food', count });
    harvest.push({ id: item.id, name: item.name, count, ...(item.custom && { art: item.art }) });
  }
  return harvest;
}
