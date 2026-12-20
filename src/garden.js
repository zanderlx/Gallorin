import { randomUUID } from 'node:crypto';
import { appleTrees, applesPerHarvest, secondsToHarvest, seedId, gardenPlots } from '../public/orchard.js';
import { HARVESTS } from '../public/harvest-rewards.js';
import { addItem, takeItem } from './inventory.js';

export function plantAppleTree(state, plot) {
  const plots = gardenPlots(state);
  if (plot === undefined) plot = plots.indexOf(null);
  if (!Number.isInteger(plot) || plots[plot] !== null) throw new Error('Choose an empty plot.');
  takeItem(state, seedId, 'materials', 1);
  state.garden ??= {};
  state.garden.trees ??= [];
  state.garden.trees.push({ id: randomUUID(), plot, plantedAt: Date.now() });
}

export function harvestAppleTree(state, id, all = false) {
  const now = Date.now();
  const ready = appleTrees(state).filter(tree => (all || tree.id === id) && secondsToHarvest(tree, now) === 0);
  if (!ready.length) throw new Error('This tree is not ready to harvest.');
  addItem(state, { ...HARVESTS.apple[0], type: 'food', count: applesPerHarvest * ready.length });
  state.garden ??= {};
  for (const tree of ready) {
    if (tree.id === 'permanent') state.garden.lastHarvest = now;
    else tree.harvestedAt = now;
  }
}
