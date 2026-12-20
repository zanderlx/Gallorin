import { html } from './ui.js';
import { harvestItems } from './harvest-rewards.js';

const artworkIds = new Set([...harvestItems.map(item => item.id), 'berry', 'lasso']);
export function harvestIcon(id) {
  if (id === 'flower') id = 'daylily';
  if (!artworkIds.has(id)) return null;
  return html`<img class="harvest-art" src="/assets/harvest/${id}.webp" alt="" draggable="false">`;
}
