import { HARVESTS } from './harvest-rewards.js';
import { storeItems } from './store-items.js';
export const seeds = storeItems.filter(item => item.crop);
export function cropReward(crop = 'apple') {
  return crop === 'flower' ? HARVESTS.flower.find(item => item.id === 'daylily') : HARVESTS[crop][0];
}

export const plotsPerPage = 6;
export const growthMinutes = 15;
export const itemsPerHarvest = 3;

// The original tree is available even in saves that predate the Garden.
export function gardenPlants(state) {
  return [{ id: 'permanent', harvestedAt: state.garden?.lastHarvest }, ...(state.garden?.trees ?? [])];
}

export function gardenPlots(state) {
  const trees = gardenPlants(state);
  const plots = Array((Math.floor(trees.length / plotsPerPage) + 1) * plotsPerPage).fill(null);
  trees.forEach((tree, index) => {
    plots[tree.plot ?? index] = tree;
  });
  return plots;
}

export function secondsToHarvest(tree, now = Date.now()) {
  const start = tree.harvestedAt ?? tree.plantedAt;
  return start == null ? 0 : Math.max(0, Math.ceil((start + growthMinutes * 60000 - now) / 1000));
}
