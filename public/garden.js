import { html, raw, number } from './ui.js';
import { itemCount } from './store-items.js';
import { appleTrees, applesPerHarvest, growthMinutes, secondsToHarvest, seedId } from './orchard.js';
import { harvestIcon } from './harvest-icons.js';
import { foodSalePrice } from './item-sales.js';

function treeArt() {
  return html`<svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true">
    <ellipse cx="40" cy="70" rx="23" ry="3" fill="var(--gold-soft)" opacity=".45"/>
    <path fill="var(--green)" d="M12 35Q5 19 24 17C31 1 52 3 56 17Q73 17 69 33C82 52 57 59 42 51Q25 60 19 52C5 52 3 39 12 35Z"/>
    <path fill="var(--gold-soft)" stroke="var(--panel-deep)" d="M29 70Q39 66 37 50L22 33L37 43L41 20L44 44L61 32L44 51Q43 65 52 70Z"/>
    <g class="tree-fruit" fill="var(--burgundy)" stroke="var(--primary-ink)">
      <circle cx="23" cy="29" r="5"/><circle cx="48" cy="18" r="5"/><circle cx="59" cy="42" r="5"/>
    </g>
  </svg>`;
}

function statusText(seconds) {
  if (!seconds) return 'Ready to pick';
  return `Ready in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function treeCard(tree, index) {
  const seconds = secondsToHarvest(tree);
  const title = index ? 'Apple Tree ' + number(index) : 'Permanent Apple Tree';
  return html`<article class="inventory-card panel">
    <div class="inventory-item-icon">${treeArt()}</div>
    <div class="inventory-item-details"><h2>${title}</h2>
      <span class="inventory-item-count" data-tree-status>${statusText(seconds)}</span>
    </div>
    <button type="button" class="button primary store-buy" data-action="harvest-apple-tree" data-id="${tree.id}"
      aria-label="Harvest ${applesPerHarvest} apples from ${title}" ${seconds ? raw('disabled') : ''}>Harvest ${applesPerHarvest} apples</button>
  </article>`;
}

export function gardenPage(state) {
  const seeds = itemCount(state, seedId, 'materials');
  const price = foodSalePrice({ type: 'food', rarity: 'common' }, state.settings);
  return String(html`<div class="page-heading"><div><h1>Garden</h1>
    <p>Each tree grows ${applesPerHarvest} apples every ${growthMinutes} minutes, even while you’re away. Pick them to start the next crop.</p>
    <p>${number(itemCount(state, 'apple', 'food'))} red apples owned · Sell in Inventory for ${number(price)}g each.</p></div>
    <a class="button secondary" href="#inventory/food">Food</a></div>
    <div class="inventory-grid garden-trees">
      ${appleTrees(state).map(treeCard)}
      <article class="inventory-card panel">
        <div class="inventory-item-icon">${harvestIcon(seedId)}</div>
        <div class="inventory-item-details"><h2>Apple Tree Seed</h2><span class="inventory-item-count">${number(seeds)} owned</span></div>
        ${seeds ? html`<button type="button" class="button primary store-buy" data-action="plant-apple-tree">Plant 1 seed</button>` : html`<a class="button secondary store-buy" href="#town/store">General Store</a>`}
      </article>
    </div>`);
}

export function bindGarden(root, state) {
  const trees = appleTrees(state);
  const growing = [...root.querySelectorAll('.garden-trees [data-tree-status]')]
    .map((status, index) => ({
      tree: trees[index],
      status,
      button: status.closest('article').querySelector('button')
    }))
    .filter(entry => entry.button.disabled);
  if (!growing.length) return () => {};
  const timer = setInterval(() => {
    for (const { tree, status, button } of growing) {
      if (!button.disabled) continue;
      const seconds = secondsToHarvest(tree);
      status.textContent = statusText(seconds);
      button.disabled = seconds > 0;
    }
    if (growing.every(entry => !entry.button.disabled)) clearInterval(timer);
  }, 1000);
  return () => clearInterval(timer);
}
