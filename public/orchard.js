import { HARVESTS } from './harvest-rewards.js';
import { storeItems } from './store-items.js';
export const seeds = storeItems.filter(item => item.crop);
export function cropReward(crop = 'apple') {
  return crop === 'flower' ? HARVESTS.flower.find(item => item.id === 'daylily') : HARVESTS[crop][0];
}

export const plotsPerPage = 12;
export function nextPlot(owned) {
  let index = 3;
  while (owned.has(index)) index++;
  return { index, price: 100 + 50 * (owned.size - 3) };
}
export function ownedPlots(state) {
  // Pre-purchase saves keep every occupied plot, even after clearing it.
  const owned = new Set([0, 1, 2, ...(state.garden?.unlocked ?? [])]);
  state.garden?.trees?.forEach((plant, i) => owned.add(plant.plot ?? i + 1));
  return owned;
}
export const growthMinutes = 15;
export const itemsPerHarvest = 3;

// The original tree is available even in saves that predate the Garden.
export function gardenPlants(state) {
  return [{ id: 'permanent', harvestedAt: state.garden?.lastHarvest }, ...(state.garden?.trees ?? [])];
}

export function gardenPlots(state) {
  const trees = gardenPlants(state);
  const owned = ownedPlots(state);
  let highest = 0;
  for (const plot of owned) highest = Math.max(highest, plot);
  const pages = Math.max(Math.ceil((highest + 1) / plotsPerPage), Math.floor(owned.size / plotsPerPage) + 1);
  const plots = Array(pages * plotsPerPage).fill(null);
  trees.forEach((tree, index) => {
    plots[tree.plot ?? index] = tree;
  });
  return plots;
}

export function secondsToHarvest(tree, now = Date.now()) {
  const start = tree.harvestedAt ?? tree.plantedAt;
  return start == null ? 0 : Math.max(0, Math.ceil((start + growthMinutes * 60000 - now) / 1000));
}
