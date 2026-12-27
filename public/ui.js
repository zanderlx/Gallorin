import { equipment } from './bond-items.js';
import { currentOffer, relationships } from './bond-rules.js';
import { horseGenderIcon } from './gender-icon.js';
import { horseArt, horseHeadArt } from './art.js';
import { horseCardRank } from './horse-rank.js';
import { raritySettings } from './rarity-settings.js';
import { locationsFor } from './zones.js';
import { inventorySections } from './inventory-sections.js';

export const escapeHTML = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
// Markup that is already safe: html`` results, or trusted fragments wrapped with raw().
class SafeHTML {
  constructor(value) {
    this.value = value;
  }
  toString() {
    return this.value;
  }
}
/** Marks trusted markup (icons, generated art, other renderers' output) so html`` keeps it as is. */
export const raw = value => new SafeHTML(String(value ?? ''));
export function setHTML(target, markup) {
  if (!(markup instanceof SafeHTML)) throw new Error('Use html or raw for trusted markup.');
  target.innerHTML = String(markup);
}
export function appendHTML(target, markup) {
  if (!(markup instanceof SafeHTML)) throw new Error('Use html or raw for trusted markup.');
  target.insertAdjacentHTML('beforeend', String(markup));
}
const htmlPart = value =>
  value instanceof SafeHTML ? value.value : Array.isArray(value) ? value.map(htmlPart).join('') : escapeHTML(value);
/**
 * Tagged template that escapes every interpolated value unless it is html`` output or raw().
 * Arrays are joined and null or undefined render nothing, like a plain template would print
 * them through escapeHTML. Call String() on the result when returning it from a renderer.
 */
export const html = (strings, ...values) =>
  new SafeHTML(strings.reduce((out, text, i) => out + text + (i < values.length ? htmlPart(values[i]) : ''), ''));
export const number = value => Number(value).toLocaleString();
export const icons = {
  question: '<path d="M7 8a5 5 0 0 1 10 0c0 4-5 4-5 8"/><circle cx="12" cy="20" r="1"/>',
  grooming:
    '<rect x="3" y="7" width="18" height="8" rx="3"/><path d="M7 7a5 4 0 0 1 10 0M5 15v5m3-5v5m4-5v5m4-5v5m3-5v5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/>',
  home: '<path d="m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
  cog: '<path d="M10 2h4l.6 2.6 2 .9 2.4-1.3 2 3.5-2 1.9v4.8l2 1.9-2 3.5-2.4-1.3-2 .9L14 22h-4l-.6-2.6-2-.9L5 19.8l-2-3.5 2-1.9V9.6L3 7.7l2-3.5 2.4 1.3 2-.9Z"/><circle cx="12" cy="12" r="3.5"/>',
  gear: '<path d="M6 4c-2 4-3 7-3 10a9 8 0 0 0 18 0c0-3-1-6-3-10l-4 1c2 4 3 7 3 9a5 4 0 0 1-10 0c0-2 1-5 3-9Z"/><path d="M5 13h.1M19 13h.1M8 18.5h.1M16 18.5h.1"/>',
  potions: '<path d="M8 3h8M9 3v6a7 7 0 1 0 6 0V3M5 15q3-2 7 0t7 0M9 6h6"/>',
  materials: '<path d="m3 10 5-6h8l5 6-9 11ZM3 10h18M12 4l-4 6 4 11 4-11Z"/>',
  equipment: '<path d="M12 2 3 6v5q0 6 9 11 9-5 9-11V6ZM12 6v11M8 10h8"/>',
  pets: '<ellipse cx="4" cy="10" rx="2" ry="2.5"/><ellipse cx="9" cy="6" rx="2" ry="3"/><ellipse cx="15" cy="6" rx="2" ry="3"/><ellipse cx="20" cy="10" rx="2" ry="2.5"/><path d="M6 17q6-11 12 0c2 6-4 3-6 3s-8 3-6-3Z"/>',
  keeper: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  palette:
    '<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.5 1.5 0 0 1 1-2.8h2A4 4 0 0 0 21 11a9 9 0 0 0-9-8Z"/><circle cx="7" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/><circle cx="17" cy="11" r="1"/>',
  more: '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>',
  music: '<path d="M9 18V5l12-2v13M9 8l12-2"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  agility: '<path d="m13 2-9 12h7l-1 8 10-13h-8Z"/>',
  strength: '<path d="M7 12h10M3 8v8m4-10v12m10-12v12m4-10v8M3 12h4m10 0h4"/>',
  jump: '<path d="M12 20V4m-6 6 6-6 6 6M4 20h16"/>',
  wing: '<path d="M3 19C3 8 13 3 21 3c-1 9-5 17-14 17H3Zm0 0L17 7m-9 8v-5m4 1 5 1"/>',
  filter: '<path d="M3 4h18l-7 9v6l-4 2v-8Z"/>',
  doubleChevron: '<path d="m6 5 6 6 6-6M6 13l6 6 6-6"/>',
  folderPlus:
    '<path d="M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z M12 10v7m-3.5-3.5h7"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  edit: '<path d="m15 4 5 5M4 20l4-1L20 7a2 2 0 0 0-5-5L3 14l-1 7Z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  stable: '<path d="m3 10 9-7 9 7v11H3Z M9 21v-9h6v9M3 10h18M9 12l6 9m0-9-6 9"/>',
  town: '<path d="M3 21V9l4-3 4 3v12m2 0V3h7v18M1 21h22M6 12h2m-2 4h2m8-10h1m-1 4h1m-1 4h1"/>',
  bag: '<path d="M5 8h14l2 13H3ZM8 8V6a4 4 0 0 1 8 0v2"/>',
  heart: '<path d="M20.5 4.8a5 5 0 0 0-7 0L12 6.3l-1.5-1.5a5 5 0 0 0-7 7L12 21l8.5-9.2a5 5 0 0 0 0-7Z"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
  spark: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Zm7 0v4m-2-2h4"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  reroll:
    '<path d="M20.5 8A9 9 0 0 0 5 5L3 7m0-4v4h4m-3.5 9A9 9 0 0 0 19 19l2-2m0 4v-4h-4"/><rect x="8" y="8" width="8" height="8" rx="1.5"/><path d="M10.5 10.5h.01M13.5 13.5h.01M12 12h.01" stroke-width="2.5"/>',
  shuffle: '<path d="m16 3 4 4-4 4m0 2 4 4-4 4M4 7h3c4 0 6 10 10 10h3M4 17h3c2 0 3-2 5-5m2-3c1-1 2-2 3-2h3"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1"/>',
  gift: '<path d="M12 8C6 9 3 6 5 3c2-3 6 0 7 5Zm0 0c6 1 9-2 7-5-2-3-6 0-7 5Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path stroke="none" fill="currentColor" d="M2 9h20v4H2zM4 14h7v8H4zm9 0h7v8h-7z"/>',
  coin: '<g stroke="none"><circle cx="12" cy="13" r="10.7" fill="#90420c"/><circle cx="12" cy="11" r="10.5" fill="#f6aa21"/><path fill="#fff0a5" d="M2 14A10.5 10.5 0 0 1 21 5.7L4 17Z"/><circle cx="12" cy="11.3" r="8.4" fill="#ffdf69"/><circle cx="12" cy="10.8" r="7.8" fill="#a85612"/><circle cx="12" cy="11.6" r="7" fill="#ef9215"/><path fill="#ffca39" d="M5 12A7 7 0 0 1 18 8L7 16Z"/><path fill="#a5530b" d="m12 5 4.7 6.5L12 18l-4.7-6.5Z"/><path fill="#fff5b0" d="m12 5 4 5.5-4 5.5-4-5.5Z"/><path fill="#ffcd39" d="m12 5 4 5.5-4 5.5Z"/></g>',
  leaf: '<path d="M20 3C8 2 2 8 5 15s17 6 15-12ZM5 20 16 9"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  book: '<path d="M12 7v14M12 7C9 4 5 3 3 3v14c3 0 6 1 9 4 3-3 6-4 9-4V3c-2 0-6 1-9 4Z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'
};
const careTools = new Set(['brush', 'hose', 'soap', ...equipment.map(item => item.art)]);
export const icon = name => {
  if (careTools.has(name)) {
    return String(html`<img class="icon" src="/assets/harvest/${name}.webp" alt="" draggable="false">`);
  }
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.spark}</svg>`;
};
export const groups = [
  {
    title: 'Stables',
    icon: 'stable',
    open: true,
    items: [
      ['stable/all', 'My Horses'],
      ['stable/breeding', 'Breeding']
    ]
  },
  {
    title: 'Inventory',
    icon: 'bag',
    items: inventorySections
  },
  {
    title: 'Wilds',
    icon: 'compass',
    open: true,
    items: [
      ['wilds/aetherion', 'Aetherion Wilds'],
      ['wilds/hallowhoof', 'Hallowhoof']
    ]
  },
  {
    title: 'Activities',
    icon: 'leaf',
    items: [['activities/foraging', 'Wilds Foraging']]
  },
  {
    title: 'Town',
    icon: 'town',
    items: [
      ['town/garden', 'Garden'],
      ['town/store', 'General Store'],
      ['town/quests', 'Quest Board'],
      ['town/gacha', 'Gacha Machine'],
      ['town/spirit', 'Spirit Tame'],
      ['town/plush', 'Plush Machine'],
      ['town/cave', 'Ancient Cave'],
      ['town/digsite', 'Digsite']
    ]
  },
  {
    title: 'Developer Settings',
    icon: 'settings',
    items: [
      ['dev/settings', 'Encounter & Stable Settings'],
      ['dev/economy', 'Economy Settings'],
      ['dev/species', 'Species'],
      ['dev/colors', 'Colors & Palettes'],
      ['dev/mutations', 'Mutations'],
      ['dev/items', 'Inventory & Items'],
      ['dev/locations', 'Events & Locations']
    ]
  }
];
const workbench = groups.find(g => g.title === 'Developer Settings');
workbench.items = [
  ['dev/settings', 'Workspace'],
  ['dev/activities', 'Activities'],
  ['dev/economy', 'Economy'],
  ['dev/town', 'Garden']
];
groups.push(
  {
    title: 'Compendium',
    icon: 'book',
    items: [
      ['dev/trait-gallery', 'Trait Gallery'],
      ['dev/species', 'Species'],
      ['dev/colors', 'Palettes'],
      ['dev/eyes', 'Eye Colors'],
      ['dev/personalities', 'Personalities'],
      ['dev/mutations', 'Mutations'],
      ['dev/rarities', 'Rarities'],
      ['dev/locations', 'Zones'],
      ['dev/items', 'Items & Potions'],
      ['dev/care-items', 'Care Items'],
      ['dev/themes', 'Item Themes']
    ]
  },
  {
    title: 'User Interface',
    label: 'Preferences',
    icon: 'spark',
    items: [
      ['dev/appearance', 'Appearance & Themes'],
      ['dev/saves', 'Save Management'],
      ['dev/music', 'Music & Sound Effects']
    ]
  }
);
groups.splice(groups.indexOf(workbench), 1);
groups.push(workbench);
for (const group of groups)
  if (!['Stables', 'Inventory'].includes(group.title)) group.items.sort((a, b) => a[1].localeCompare(b[1]));
export function navigationSection(route) {
  if (route === 'dev/profile') return { title: 'Gallorin', icon: 'keeper' };
  return (
    groups.find(group => group.items.some(([path]) => path === route)) ||
    (route.startsWith('wilds/')
      ? groups.find(group => group.title === 'Wilds')
      : { title: 'Gallorin', icon: 'compass' })
  );
}
export function sidebar(route, state, openGroups, catalog, appVersion = '') {
  const locations = catalog ? locationsFor(catalog, state) : [{ id: 'hallowhoof', event: true }];
  const navigation = groups
    .filter(group => group.title !== 'Developer Settings' || state.settings?.developerSettingsVisible === true)
    .map(group =>
      group.title === 'Wilds' && catalog
        ? { ...group, items: locations.filter(l => l.enabled).map(l => [`wilds/${l.id}`, l.name]) }
        : group
    )
    .map(group => ({
      ...group,
      items: ['Stables', 'Inventory'].includes(group.title)
        ? group.items
        : [...group.items].sort((a, b) => a[1].localeCompare(b[1]))
    }));
  const header = html`<div class="sidebar-header">
    <a href="#wilds/aetherion" class="icon-button sidebar-home" title="Home" aria-label="Home">${raw(icon('home'))}</a>
    <div class="sidebar-version">
      <span>Gallorin${appVersion ? ` v${appVersion}` : ''}</span><span aria-hidden="true">|</span>
      <button type="button" id="sidebar-changelog" aria-haspopup="dialog">Changelog</button>
    </div>
  </div>`;
  return `${header}<nav>${navigation
    .map(group =>
      group.title === 'Developer Settings'
        ? String(
            html`<a class="nav-section-link" href="#dev/settings" ${navigationSection(route) === workbench ? raw('aria-current="page"') : ''}>${raw(icon(group.icon))}<span>Developer Settings</span></a>`
          )
        : group.title === 'Inventory'
          ? String(
              html`<a class="nav-section-link" href="#inventory/all" ${route.startsWith('inventory/') ? raw('aria-current="location"') : ''}>${raw(icon(group.icon))}<span>Inventory</span></a>`
            )
          : `<details data-group="${group.title}" ${openGroups.has(group.title) ? 'open' : ''}>
      <summary>${group.title === 'Wilds' ? `<a class="nav-group-home" href="#wilds/aetherion" data-action="wilds-home">${icon(group.icon)}<span>Wilds</span></a>` : `${icon(group.icon)}<span>${group.label || group.title}</span>`}<span class="chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></summary>
      <div class="nav-items">${group.items.map(([path, label]) => `<a href="#${path}" ${route === path ? 'aria-current="page"' : ''}><span>${escapeHTML(label)}</span></a>`).join('')}</div>
    </details>`
    )
    .join('')}</nav>`;
}
export function collectionInvitation(stable) {
  const scene = stable
    ? html`<path d="M26 32 52 12l26 20v24H26zM20 32 52 7l32 25M40 56V34h24v22M40 34l24 22m0-22L40 56M48 23h8"/>`
    : html`<path d="M29 25q0-5 6-5h34q6 0 6 5v26q0 5-6 5H35q-6 0-6-5zM42 20a10 10 0 0 1 20 0M29 28q23 21 46 0M48 36h8v9h-8z"/>`;
  return html`<div class="collection-invitation">
    <svg aria-hidden="true" viewBox="0 0 104 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M5 56h94M13 56v-9l-6-5m6 7 7-8m70 15V43l6-6m-6 14-6-6M13 15v10m-5-5h10M88 7v8m-4-4h8" opacity=".6"/>${scene}
    </svg>
    ${stable ? html`<p>Meet your first horse in the Wilds.</p>` : html`<p class="inventory-empty" role="status">Inventory is empty</p>`}
    ${stable ? html`<a class="button primary" href="#wilds/aetherion">Explore the Wilds</a>` : html`<a class="button primary" href="#activities/foraging">Go foraging</a>`}
  </div>`;
}
export function card(horse, state, mode = 'wild', catalog) {
  const title = horse.name || horse.species;
  const characters = Array.from(title);
  const cardTitle = characters.length > 13 ? `${characters.slice(0, 13).join('')}…` : title;
  const collected = mode === 'stable';
  const offer = collected && currentOffer(state, horse.id);
  const art =
    offer &&
    (state.bondItems?.find(i => i.id === offer.item)?.art ??
      equipment.find(i => i.id === offer.item)?.art ??
      offer.item);
  const level = horse.skills?.bond?.level ?? 0;
  const greeting =
    collected && level
      ? html`<span class="bond-greeting" data-level="${level}" aria-hidden="true">${level === 10 ? '✦ ' : ''}${relationships[level]}</span>`
      : '';
  const bubble = offer
    ? html`<button class="bond-bubble" type="button" data-bond-request data-id="${horse.id}" aria-haspopup="dialog" aria-label="${offer.gift ? 'Gift from' : 'Bond request from'} ${title}">${offer.gift ? raw(icon('bag')) : html`<img src="/assets/harvest/${art}.webp" alt="" draggable="false">`}</button>`
    : '';
  const rank = horseCardRank(horse, catalog);
  const appearance = raritySettings(catalog),
    rankColor = appearance.colors[rank.key];
  const female = horse.gender === 'Female';

  return String(html`<article class="horse-card" data-card-rank="${rankColor ? rank.key : 'none'}" ${rankColor && appearance.glow[rank.key] ? raw('data-rarity-glow') : ''} ${rankColor ? html`style="--horse-rank-color:${rankColor}"` : ''} aria-label="${title} · ${rank.label}">
    <div class="card-picture">${raw(mode === 'wild' ? horseArt(horse) : horseHeadArt(horse))}
    ${greeting}${bubble}${collected ? html`<button class="favorite ${horse.favorite ? 'is-favorite' : ''}" data-action="favorite" data-id="${horse.id}" aria-label="${horse.favorite ? 'Unfavorite' : 'Favorite'} ${title}" aria-pressed="${horse.favorite}">${raw(icon('heart'))}</button>` : ''}</div>
    <div class="card-body"><div class="card-title"><span class="gender ${female ? 'gender-female' : 'gender-male'}" role="img" aria-label="${female ? 'Female' : 'Male'}">${raw(horseGenderIcon(horse.gender))}</span><h3><button class="horse-card-open" data-action="inspect" data-id="${horse.id}" title="${title}" aria-label="View ${title}">${cardTitle}</button></h3></div></div></article>`);
}
export function emptyState(title, description, link, linkLabel, symbol = 'stable') {
  return `<div class="empty-state"><div class="empty-symbol">${icon(symbol)}</div><h2>${title}</h2>${description ? `<p>${description}</p>` : ''}${link ? `<a class="button primary" href="#${link}">${linkLabel} ${icon('arrow')}</a>` : ''}</div>`;
}
export function heading(kicker, title, description, extra = '') {
  return `<div class="page-heading"><div>${kicker ? `<span class="eyebrow">${kicker}</span>` : ''}<h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</div>${extra}</div>`;
}
