import { shoes } from './cosmic-rules.js';
import { html } from './ui.js';
import { storeItems } from './store-items.js';
import { harvestItems } from './harvest-rewards.js';

const artworkIds = new Set([
  ...harvestItems.map(item => item.id),
  'berry',
  ...storeItems.map(item => item.art ?? item.id),
  ...shoes.map(item => item.id)
]);
export function harvestIcon(id) {
  const product = storeItems.find(item => item.id === id);
  if (product?.art) id = product.art;
  if (id === 'flower') id = 'daylily';
  if (!artworkIds.has(id)) return null;
  return html`<img class="harvest-art" src="/assets/harvest/${id}.webp" alt="" draggable="false">`;
}
