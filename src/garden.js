import { randomUUID } from 'node:crypto';
import { gardenPlants, itemsPerHarvest, secondsToHarvest, seeds, cropReward, gardenPlots } from '../public/orchard.js';
import { addItem, takeItem } from './inventory.js';

export function plantSeed(state, plot, seedId) {
  const seed = seeds.find(item => item.id === seedId);
  if (!seed) throw new Error('Choose a garden seed.');
  const plots = gardenPlots(state);
  if (plot === undefined) plot = plots.indexOf(null);
  if (!Number.isInteger(plot) || plots[plot] !== null) throw new Error('Choose an empty plot.');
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
