import { html, raw, number } from './ui.js';
import { storeItems, itemCount } from './store-items.js';
import { harvestIcon } from './harvest-icons.js';

function offer(item, state) {
  const owned = itemCount(state, item.id, item.type);
  const use =
    item.id === 'lasso'
      ? 'Tames any wild horse'
      : item.crop === 'apple'
        ? 'Plant in the Garden'
        : item.crop
          ? 'Not yet plantable'
          : 'Hygiene · No use yet';
  return html`<article class="inventory-card panel">
    <div class="inventory-item-icon" aria-hidden="true">${harvestIcon(item.id)}</div>
    <div class="inventory-item-details">
      <h2>${item.name}</h2>
      <span class="inventory-item-meta">${use}</span>
      <span class="inventory-item-count">${number(owned)} owned</span>
    </div>
    <button type="button" class="button primary store-buy" data-action="buy-item" data-id="${item.id}"
      aria-label="Buy ${item.name} for ${item.price} gold" ${state.gold < item.price ? raw('disabled') : ''}>Buy · ${item.price}g</button>
  </article>`;
}

export function generalStorePage(state) {
  return String(html`<div class="page-heading"><h1>General Store</h1><a class="button secondary" href="#inventory/all">Inventory</a></div>
    <div class="inventory-grid">${storeItems.map(item => offer(item, state))}</div>`);
}
