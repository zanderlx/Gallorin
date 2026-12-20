import { randomUUID } from 'node:crypto';
import {
  gardenPlants,
  itemsPerHarvest,
  secondsToHarvest,
  seeds,
  cropReward,
  gardenPlots,
  ownedPlots,
  nextPlot
} from '../public/orchard.js';
import { addItem, takeItem } from './inventory.js';

export function buyPlot(state, plot) {
  const owned = ownedPlots(state);
  const { index, price: plotPrice } = nextPlot(owned);
  if (plot !== index) throw new Error('Choose the next available plot.');
  if (state.gold < plotPrice) throw new Error('Not enough gold for this plot.');
  state.garden ??= {};
  owned.add(plot);
  state.garden.unlocked = [...owned];
  state.gold -= plotPrice;
  state.transactions.push({
    id: randomUUID(),
    type: 'Garden plot purchased',
    plot: plot + 1,
    amount: -plotPrice,
    at: new Date().toISOString()
  });
}

export function clearPlot(state, plot, plantId) {
  if (plot === 0 || plantId === 'permanent') throw new Error('The permanent apple tree must stay.');
  const plant = gardenPlots(state)[plot];
  if (!Number.isInteger(plot) || !plant || plant.id !== plantId)
    throw new Error('This plant has changed. Reopen the plot.');
  if (!secondsToHarvest(plant)) harvestGarden(state, plantId);
  state.garden.unlocked = [...ownedPlots(state)];
  // Stabilize implicit positions in older saves before removing an array element.
  state.garden.trees.forEach((entry, i) => (entry.plot ??= i + 1));
  state.garden.trees = state.garden.trees.filter(entry => entry.id !== plantId);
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

export function harvestGarden(state, id, all = false) {
  const now = Date.now();
  const ready = gardenPlants(state).filter(tree => (all || tree.id === id) && secondsToHarvest(tree, now) === 0);
  if (!ready.length) throw new Error('This plot is not ready to harvest.');
  state.garden ??= {};
  for (const tree of ready) {
    addItem(state, { ...cropReward(tree.crop), type: 'food', count: itemsPerHarvest });
    if (tree.id === 'permanent') state.garden.lastHarvest = now;
    else tree.harvestedAt = now;
  }
}
