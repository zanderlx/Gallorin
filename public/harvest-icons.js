import { shoeById } from './cosmic-rules.js';
import { html } from './ui.js';
import { storeItems } from './store-items.js';
import { harvestItems } from './harvest-rewards.js';

const artworkIds = new Set([
  ...harvestItems.map(item => item.id),
  'berry',
  ...storeItems.filter(item => !item.crop).map(item => item.art ?? item.id)
]);
// A folded paper packet with a crop stamp and loose seeds, even at inventory size.
const stamps = {
  apple: html`<path fill="#b93732" d="M40 36C18 24 24 62 40 56C56 62 62 24 40 36Z"/><path fill="#48632c" d="M40 35Q39 25 52 26Q49 34 40 35"/>`,
  carrot: html`<path fill="#ce5c1b" d="M29 58L38 33Q51 31 52 43Z"/><path fill="#496831" d="M46 36L42 25L50 30L57 26L54 34L60 38Z"/>`,
  flower: html`<path fill="#ab4271" d="M40 34C30 18 20 38 31 42C14 47 30 62 36 51C38 68 54 57 48 48C64 52 60 32 49 38C55 22 39 23 40 34Z"/><circle cx="40" cy="42" r="6" fill="#ffc85a"/>`,
  peach: html`<path fill="#e47851" d="M40 33Q19 30 28 48Q31 55 40 58Q54 53 54 41Q54 29 40 33"/><path d="M40 34Q48 42 40 53" fill="none" stroke="#a44832" stroke-width="2"/><path fill="#5e792b" d="M39 33Q26 34 25 25Q36 23 39 33"/>`,
  berry: html`<path fill="#48632c" d="M40 36Q24 38 24 26Q33 24 40 33Q48 23 56 26Q55 37 40 36"/><g fill="#51468c" stroke="#ffe1a2"><circle cx="33" cy="41" r="8"/><circle cx="47" cy="41" r="8"/><circle cx="40" cy="51" r="8"/></g>`
};

function seedPacket(crop) {
  return html`<svg class="harvest-art seed-packet" viewBox="0 0 96 96" aria-hidden="true">
    <g transform="rotate(-7 42 46)">
      <rect x="12" y="7" width="57" height="78" rx="4" fill="#784929" stroke="#40291e" stroke-width="3"/>
      <rect x="12" y="5" width="55" height="76" rx="3" fill="#e4b671" stroke="#ffde99" stroke-width="2"/>
      <path fill="#b17a46" d="M13 10H66V19H13ZM13 68H66V77H13Z"/>
      <path stroke="#714326" stroke-width="2" stroke-dasharray="4 3" d="M15 15H64M15 73H64"/>
      <circle cx="40" cy="43" r="21" fill="#fff0bf" stroke="#965d30" stroke-width="2"/>
      ${stamps[crop]}
    </g>
    <g stroke="#4a2b18" stroke-width="2.5" fill="#ae6832" stroke-linejoin="round">
      <path d="M74 53Q52 58 60 70Q75 78 74 53Z"/>
      <path d="M91 69Q86 89 72 82Q65 69 91 69Z"/>
      <path d="M44 81Q63 71 66 86Q57 98 44 81Z"/>
    </g>
    <path d="M69 59L63 66M84 73L76 77M52 82L60 85" stroke="#ffcc76" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

function horseshoeArt(tier) {
  const [metal, rim, stones] = {
    Iron: ['#888783', '#d0cabe', 0],
    Silver: ['#b0c4d5', '#f9ffff', 1],
    Crystal: ['#9676db', '#a3f3fb', 2],
    Gold: ['#e6a137', '#fff0a4', 3]
  }[tier];
  return html`<svg class="harvest-art" viewBox="0 0 80 80" aria-hidden="true">
    <path d="M9 12L27 9L29 20L24 22C9 72 71 72 56 22L51 20L53 9L71 12L73 22L70 23C89 91 -9 91 10 23L7 22Z" fill="${metal}" stroke="#382617" stroke-width="4" stroke-linejoin="round"/>
    <path d="M12 15L24 13M56 13L68 15M14 24C-2 84 82 84 66 24" stroke="${rim}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M17 26C6 77 74 77 63 26" stroke="#493829" stroke-width="5" stroke-dasharray="4 9" fill="none"/>
    ${[40, 25, 55].slice(0, stones).map(x => html`<path transform="translate(${x} ${x === 40 ? 62 : 56})" d="M0 -8L6 0L0 8L-6 0Z" fill="${rim}" stroke="#634530" stroke-width="1.5"/>`)}
  </svg>`;
}
export function harvestIcon(id) {
  const shoe = shoeById(id);
  if (shoe) return horseshoeArt(shoe.tier);
  const product = storeItems.find(item => item.id === id);
  if (product?.art) id = product.art;
  if (product?.crop) return seedPacket(product.crop);
  if (id === 'flower') id = 'daylily';
  if (!artworkIds.has(id)) return null;
  return html`<img class="harvest-art" src="/assets/harvest/${id}.webp" alt="" draggable="false">`;
}
