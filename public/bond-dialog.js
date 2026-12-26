import { html, raw, icon, setHTML } from './ui.js';
import { harvestIcon } from './harvest-icons.js';
import { supplyStatus } from './care-rules.js';
import { baseItems, bondItems } from './bond-items.js';
import { itemCount } from './store-items.js';
import {
  bondRules,
  relationships,
  bondProgress,
  currentOffer,
  preferences,
  preferenceXP,
  requestItems,
  progressAfter
} from './bond-rules.js';

function show(title, body) {
  const dialog = document.createElement('dialog');
  dialog.className = 'care-guide bond-dialog';
  dialog.setAttribute('aria-labelledby', 'bond-heading');
  setHTML(dialog, html`<h2 id="bond-heading">${title}</h2>${body}`);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
  return dialog;
}
const nameOf = (id, state) => bondItems(state).find(i => i.id === id)?.name;
export function relationshipDialog(horse, state) {
  const p = preferences(horse);
  const { level, maxed } = bondProgress(horse.skills.bond, state);
  const name = horse.name || horse.species;
  const facts = [
    ['Favorite treat', p.favorite, 2],
    ['Also likes', p.liked, 4],
    ['Dislikes', p.disliked, 4],
    ['Favorite activity', p.activity, 4],
    ['Preferred supply', p.tool, 4]
  ];
  show(
    name + ' · ' + relationships[level],
    html`
 <p>Bond level ${level}${maxed ? ' · Maximum' : ''}</p>
 <dl>${facts.map(([label, id, required]) => html`<div><dt>${label}</dt><dd>${level >= required ? (label === 'Favorite activity' ? activityNames[id] : nameOf(id, state)) : 'Unlocks at Lv. ' + required}</dd></div>`)}</dl>
 <p>Look for bubbles in My Horses. Requests are optional and separate from daily Care. Bond never decreases.</p>
 <p>Gifts begin at level 5. Rare gifts become possible at level 9.</p>
 <form method="dialog"><button class="button secondary">Close</button></form>`
  );
}
const activityNames = { brush: 'Brushing', hose: 'Rinsing', soap: 'Pampering' };
const titles = { brush: 'wants brushing', hose: 'wants a rinse', soap: 'wants a wash' };
function sources(item) {
  const garden = item.custom ? item.garden : item.type === 'food';
  const forage = item.custom ? item.foraging : item.type === 'food';
  const shop = item.custom ? item.shop : item.type === 'gear';
  return html`<div class="bond-sources">${garden ? html`<a href="#town/garden">Garden</a>` : ''}${forage ? html`<a href="#activities/foraging">Foraging</a>` : ''}${shop ? html`<a href="#town/store" ${item.type === 'gear' ? raw('data-care-shop') : ''}>General Store</a>` : ''}</div>`;
}
export function openRequest(button, state, { actionWithResult, notify, redraw }) {
  const id = button.dataset.id;
  const horse = state.horses.find(h => h.id === id),
    offer = currentOffer(state, id);
  if (!horse || !offer) {
    redraw();
    notify('This request has expired.');
    return;
  }
  const name = horse.name || horse.species;
  const choices = offer.gift ? [baseItems.find(i => i.id === offer.item)] : requestItems(state, offer);
  if (!choices.length) return;
  const owned = i => itemCount(state, i.id, i.type);
  const skill = bondProgress(horse.skills.bond, state);
  const title = offer.gift ? name + ' brought a gift' : name + ' ' + (titles[offer.item] ?? 'wants a treat');
  const dialog = show(
    title,
    html`
 <p>${relationships[skill.level]} · Bond Lv. ${skill.level} · ${skill.maxed ? 'MAX' : skill.xp + ' / ' + skill.xpNeeded + ' XP'}</p>
 ${choices.length > 1 ? html`<label class="zone-field">Choose a supply<select>${choices.map(i => html`<option value="${i.id}">${i.name} · ${owned(i)} owned</option>`)}</select></label>` : ''}
 <div data-offer aria-live="polite"></div>
 <p class="bond-expiry">Available until ${new Date(offer.expires).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</p>
 <form method="dialog" class="form-actions"><button class="button secondary" autofocus>Maybe later</button><button type="button" class="button primary" data-give></button></form>`
  );
  const select = dialog.querySelector('select'),
    give = dialog.querySelector('[data-give]');
  if (select)
    select.value = (
      choices.find(i => i.id === state.careEquipment?.[offer.item] && owned(i)) ??
      choices.find(i => supplyStatus(state, i, true).available) ??
      choices[0]
    ).id;
  const chosen = () => choices.find(i => i.id === select?.value) ?? choices[0];
  function update() {
    const item = chosen();
    const { xp } = progressAfter(horse.skills.bond, state, preferenceXP(horse, item, state));
    const gear = item.type === 'gear' ? supplyStatus(state, item, true) : null;
    const available = gear ? gear.available : !!owned(item);
    const detail = gear
      ? gear.count
        ? (gear.low ? 'Low · ' : '') +
          gear.text +
          ' durability' +
          (gear.cost ? ' · Uses ' + gear.cost : '') +
          (!gear.available ? ' · Not enough uses' : '')
        : 'None owned'
      : 'Uses 1 · ' + owned(item) + ' owned';
    setHTML(
      dialog.querySelector('[data-offer]'),
      html`<div class="bond-offer">${harvestIcon(item.art)}
 <div>${select ? '' : html`<strong>${item.name}</strong>`}<p data-low="${!!gear?.low}">${offer.gift ? 'Receive 1' : detail}</p>
 ${offer.gift ? '' : html`<b>+${xp} Bond XP</b>`}</div></div>
 ${!offer.gift && !available ? sources(item) : ''}`
    );
    give.textContent = offer.gift ? 'Accept gift' : item.type === 'food' ? 'Give treat' : 'Fulfill request';
    give.disabled = !offer.gift && !available;
  }
  update();
  if (select) select.onchange = update;
  dialog.onclick = e => {
    if (e.target.closest('a')) dialog.close();
  };
  give.onclick = async () => {
    give.disabled = true;
    if (select) select.disabled = true;
    try {
      const { bond } = await actionWithResult('fulfill-bond', { id, token: offer.token, item: chosen().id });
      dialog.close();
      redraw(id);
      notify(
        bond.gift
          ? name + ' gave you ' + bond.gift + ' × 1.'
          : name +
              ' · +' +
              bond.xp +
              ' Bond XP' +
              (bond.level > skill.level ? ' · ' + relationships[bond.level] + '!' : '')
      );
    } catch (error) {
      dialog.close();
      notify(error.message, true);
      redraw();
    }
  };
}

export function celebrateBond(root, id) {
  const target = [...root.querySelectorAll('.horse-card-open')].find(
    b => b.dataset.id === id && b.getClientRects().length
  );
  (target ?? root.querySelector('.stable-filter-button'))?.focus({ preventScroll: true });
  if (!target) return;
  const heart = document.createElement('span');
  heart.className = 'bond-celebration';
  setHTML(heart, raw(icon('heart')));
  target.closest('.horse-card').querySelector('.card-picture').append(heart);
  setTimeout(() => heart.remove(), 1100);
}

export function watchRequests(main, { getState, actionWithResult, notify, redraw }) {
  const grid = main.querySelector('#collection-grid');
  const refresh = id => {
    if (!grid.isConnected) return;
    redraw();
    if (id) celebrateBond(main, id);
  };
  grid.addEventListener('click', e => {
    const button = e.target.closest('[data-bond-request]');
    if (button) openRequest(button, getState(), { actionWithResult, notify, redraw: refresh });
  });
  let busy = false;
  const timer = setInterval(async () => {
    const state = getState();
    if (busy || document.hidden || document.querySelector('dialog[open]') || !state.horses.length) return;
    const board = state.bonds;
    const now = Date.now();
    if (
      board &&
      now < board.at + bondRules(state).interval * 60000 &&
      !Object.values(board.offers).some(o => o.expires <= now)
    )
      return;
    busy = true;
    try {
      await actionWithResult('refresh-bonds');
      if (JSON.stringify(board?.offers) !== JSON.stringify(getState().bonds?.offers)) refresh();
    } catch (error) {
      notify(error.message, true);
    } finally {
      busy = false;
    }
  }, 15000);
  return () => clearInterval(timer);
}
