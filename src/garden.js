import { randomUUID } from 'node:crypto';
import { appleTrees, applesPerHarvest, secondsToHarvest, seedId } from '../public/orchard.js';
import { HARVESTS } from '../public/harvest-rewards.js';
import { addItem, takeItem } from './inventory.js';

export function plantAppleTree(state) {
  takeItem(state, seedId, 'materials', 1);
  state.garden ??= {};
  state.garden.trees ??= [];
  state.garden.trees.push({ id: randomUUID(), plantedAt: Date.now() });
}

export function harvestAppleTree(state, id) {
  const tree = appleTrees(state).find(entry => entry.id === id);
  const now = Date.now();
  if (!tree || secondsToHarvest(tree, now) !== 0) throw new Error('This tree is not ready to harvest.');
  addItem(state, { ...HARVESTS.apple[0], type: 'food', count: applesPerHarvest });
  state.garden ??= {};
  if (tree.id === 'permanent') state.garden.lastHarvest = now;
  else tree.harvestedAt = now;
}
