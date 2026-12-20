export const plotsPerPage = 6;
export const growthMinutes = 15;
export const applesPerHarvest = 3;
export const seedId = 'apple-tree-seed';

// The original tree is available even in saves that predate the Garden.
export function appleTrees(state) {
  return [{ id: 'permanent', harvestedAt: state.garden?.lastHarvest }, ...(state.garden?.trees ?? [])];
}

export function gardenPlots(state) {
  const trees = appleTrees(state);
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
