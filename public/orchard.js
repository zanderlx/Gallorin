import { HARVESTS } from './harvest-rewards.js';
import { storeItems } from './store-items.js';
export const seeds = storeItems.filter(item => item.crop);
export function cropReward(crop = 'apple') {
  return crop === 'flower' ? HARVESTS.flower.find(item => item.id === 'daylily') : HARVESTS[crop][0];
}

export const defaultGardenRows = 2;
export function gardenPageSize(state) {
  return 5 * (state.settings?.town?.gardenRows ?? defaultGardenRows);
}
export const plotDefaults = { freePlots: 3, firstPlotPrice: 100, plotIncrement: 50 };
export function freePlots(state) {
  return state.settings?.town?.freePlots ?? plotDefaults.freePlots;
}
export function nextPlot(owned, state) {
  const { firstPlotPrice, plotIncrement } = { ...plotDefaults, ...state.settings?.town };
  let index = freePlots(state);
  while (owned.has(index)) index++;
  return { index, price: firstPlotPrice + plotIncrement * (owned.size - freePlots(state)) };
}
export function ownedPlots(state) {
  // Pre-purchase saves keep every occupied plot, even after clearing it.
  const owned = new Set(state.garden?.unlocked ?? []);
  for (let i = 0; i < freePlots(state); i++) owned.add(i);
  state.garden?.trees?.forEach((plant, i) => owned.add(plant.plot ?? i + 1));
  return owned;
}
export function growthMinutes(state, crop = 'apple') {
  return state.settings?.town?.['minutes-' + crop] ?? 15;
}
export function itemsPerHarvest(state, crop = 'apple') {
  return state.settings?.town?.['yield-' + crop] ?? 3;
}
export function cropDescription(state, crop) {
  const minutes = growthMinutes(state, crop);
  return (
    itemsPerHarvest(state, crop) +
    ' ' +
    cropReward(crop).name.toLowerCase() +
    ' every ' +
    minutes +
    (minutes === 1 ? ' minute' : ' minutes')
  );
}

// The original tree is available even in saves that predate the Garden.
export function gardenPlants(state) {
  return [{ id: 'permanent', harvestedAt: state.garden?.lastHarvest }, ...(state.garden?.trees ?? [])];
}

export function gardenPlots(state) {
  const plotsPerPage = gardenPageSize(state);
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

export function secondsToHarvest(tree, state, now = Date.now()) {
  const start = tree.harvestedAt ?? tree.plantedAt;
  return start == null ? 0 : Math.max(0, Math.ceil((start + growthMinutes(state, tree.crop) * 60000 - now) / 1000));
}
