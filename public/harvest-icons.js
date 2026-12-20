import { html, icon, raw } from './ui.js';
import { storeItems } from './store-items.js';
import { harvestItems } from './harvest-rewards.js';

const artworkIds = new Set([...harvestItems.map(item => item.id), 'berry', 'lasso']);
export function harvestIcon(id) {
  const product = storeItems.find(item => item.id === id);
  if (product?.crop) id = product.crop;
  else if (product && id !== 'lasso') return raw(icon(id));
  if (id === 'flower') id = 'daylily';
  if (!artworkIds.has(id)) return null;
  return html`<img class="harvest-art" src="/assets/harvest/${id}.webp" alt="" draggable="false">`;
}
