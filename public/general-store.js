import { questCalendar } from './quest-rules.js';
import { shoeById, shoeRules, weeklyStock } from './cosmic-rules.js';
import { careRules, condition } from './care-rules.js';
import { tamingOptions } from './taming.js';
import { cropDescription } from './orchard.js';
import { html, raw, number, icon, setHTML } from './ui.js';
import { families } from './bond-items.js';
import { shopItems, itemCount, purchasePrice, freeItemLimit } from './store-items.js';
import { harvestIcon } from './harvest-icons.js';
import { inventorySalePrice } from './item-sales.js';

const basket = new Map();
const sections = {
  all: 'All',
  care: 'Horse Care',
  garden: 'Gardening',
  taming: 'Taming',
  shoes: 'Horseshoes',
  food: 'Treats'
};
const labels = { brush: 'Brushes', soap: 'Soaps', hose: 'Hoses' };
const view = { category: 'all', buy: '', sell: '', selling: false };
export function browseCareSupplies() {
  view.category = 'care';
  view.selling = false;
  view.buy = '';
}
const tier = i => i.rarity[0].toUpperCase() + i.rarity.slice(1);
function category(i) {
  if (shoeById(i.id)) return 'shoes';
  return i.family ? 'care' : i.type === 'food' ? 'food' : i.crop ? 'garden' : 'taming';
}
export function storeMatches(i, query) {
  const terms = [
    i.name,
    i.rarity,
    i.family,
    labels[i.family],
    sections[category(i)],
    i.type,
    i.crop,
    i.family ? 'grooming' : ''
  ]
    .join(' ')
    .toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every(word => terms.includes(word));
}

function basketTotal(state) {
  return shopItems(state).reduce((sum, item) => sum + purchasePrice(state, item) * (basket.get(item.id) || 0), 0);
}

const productArt = item => harvestIcon(item.art ?? item.id) || raw(icon('leaf'));

function product(item, state, selling = false) {
  const count = itemCount(state, item.id, item.type);
  const price = selling ? inventorySalePrice(item, state.settings) : purchasePrice(state, item);
  const reserved = !selling && basket.get(item.id);
  return html`<button class="shop-product" data-product="${item.id}" aria-haspopup="dialog">
    <span class="shop-art">${productArt(item)}</span>
    <strong data-tier="${item.family ? item.rarity : ''}">${item.name}</strong>
    ${item.family ? html`<small>${tier(item)} · ${state.settings?.care?.infiniteDurability ? 'Unlimited' : item.durability + ' uses'}</small>` : ''}
    ${shoeById(item.id) ? html`<small>${shoeRules(state.settings, item).multiplier}× · ${shoeRules(state.settings, item).minutes} min</small><small>${weeklyStock(state, item)} left this week</small>` : ''}
    <span class="shop-price">${raw(icon('coin'))}${number(price)}g</span>
    <small>${number(count)} owned${reserved ? ' · ' + number(reserved) + ' in basket' : ''}</small>
  </button>`;
}

function shelf(label, items, state, selling = false, kind = '') {
  if (!items.length) return '';
  return html`<section class="shop-shelf" data-kind="${kind}" data-stock-count="${items.length}"><h2>${label}</h2>
 <div class="shop-stock">${items.map(i => product(i, state, selling))}</div></section>`;
}
function noResults() {
  return html`<div class="panel shop-empty"><p role="status">No matching items.</p><button class="button secondary" data-reset-search>Clear filters</button></div>`;
}
function shelves(state) {
  const items = shopItems(state).filter(
    i => (view.category === 'all' || category(i) === view.category) && storeMatches(i, view.buy)
  );
  if (!items.length) return noResults();
  const care = families.filter(f => items.some(i => i.family === f));
  const other = ['taming', 'garden', 'shoes', 'food'].filter(c => items.some(i => category(i) === c));
  const rank = ['common', 'rare', 'epic'];
  return html`<div class="shop-display">
 ${
   care.length
     ? html`<div class="shop-care-row" data-columns="${care.length}">${care.map(f =>
         shelf(
           labels[f],
           items.filter(i => i.family === f).sort((a, b) => rank.indexOf(a.rarity) - rank.indexOf(b.rarity)),
           state,
           false,
           f
         )
       )}</div>`
     : ''
 }
 ${
   other.length
     ? html`<div class="shop-other-row">${other.map(c =>
         shelf(
           sections[c],
           items.filter(i => category(i) === c),
           state,
           false,
           c
         )
       )}</div>`
     : ''
 }
 </div>`;
}
function produce(state) {
  const owned = state.inventory?.filter(i => i.type === 'food' && i.count > 0) ?? [];
  if (!owned.length)
    return html`<div class="panel shop-empty">${harvestIcon('apple')}<h2>No produce to sell</h2><a class="button secondary" href="#town/garden">Visit the Garden</a></div>`;
  const matching = owned.filter(i => storeMatches(i, view.sell));
  return matching.length ? shelf('Produce', matching, state, true) : noResults();
}

function basketLabel(state) {
  const count = [...basket.values()].reduce((sum, n) => sum + n, 0);
  return html`${raw(icon('bag'))} Basket (${number(count)}) · ${number(basketTotal(state))}g`;
}

export function generalStorePage(state) {
  for (const id of basket.keys()) if (!shopItems(state).some(i => i.id === id)) basket.delete(id);
  const items = shopItems(state);
  if (!items.some(i => category(i) === view.category)) view.category = 'all';
  return String(html`<div class="storefront">
 <div class="shop-toolbar">
 <div class="page-heading"><h1>General Store</h1><button class="button secondary" data-basket aria-haspopup="dialog">${basketLabel(state)}</button></div>
 <div class="shop-tabs" role="group" aria-label="Trade">
 <button type="button" data-counter="buy" aria-pressed="${!view.selling}">Buy</button><button type="button" data-counter="sell" aria-pressed="${view.selling}">Sell Produce</button>
 <a href="#inventory/all">Inventory ${raw(icon('arrow'))}</a></div>
 <div class="shop-filters"><div role="group" data-categories aria-label="Browse categories" ${view.selling ? raw('hidden') : ''}>
 ${Object.entries(sections)
   .filter(([id]) => id === 'all' || items.some(i => category(i) === id))
   .map(
     ([id, label]) =>
       html`<button type="button" data-category-id="${id}" aria-pressed="${view.category === id}">${label}</button>`
   )}
 </div>
 <input type="search" data-store-search aria-label="Search by name, type or rarity" placeholder="Name, type or rarity" value="${view.selling ? view.sell : view.buy}">
 </div></div>
 <div data-shelves>${view.selling ? produce(state) : shelves(state)}</div>
 </div><dialog class="panel inventory-operation shop-dialog" aria-labelledby="shop-title"></dialog>`);
}

function description(item, state) {
  if (shoeById(item.id)) {
    const { multiplier, minutes, interval } = shoeRules(state.settings, item);
    return (
      multiplier +
      '× Cosmic odds for ' +
      minutes +
      ' min. Rolls on use, every ' +
      interval +
      ' min and at expiry. Use one at a time from Inventory → Gear. ' +
      weeklyStock(state, item) +
      ' left until Monday.'
    );
  }
  if (item.id === 'lasso') {
    const option = tamingOptions(state).find(method => method.id === 'lasso');
    return option
      ? 'Use ' + option.label + ' to tame any wild horse.'
      : 'Lasso taming is disabled in Developer Settings.';
  }
  if (item.family) {
    const rules = careRules(state);
    const owned = state.inventory?.find(i => i.id === item.id && i.type === 'gear');
    const usage = item.family === 'brush' ? 'Quick Brush and Full Wash' : 'Full Wash';
    const status = owned ? ' Current durability is ' + condition(owned, rules).text + '.' : '';
    const xp = item.enabled ? ' +' + item.xp + ' base Bond XP per request.' : '';
    const bonus = rules[item.rarity + 'Bonus'] ?? 0;
    return (
      tier(item) +
      ' · ' +
      (rules.infiniteDurability ? 'Unlimited durability' : item.durability + ' durability') +
      '. ' +
      usage +
      '.' +
      xp +
      (bonus ? ' +' + bonus + '% grooming bonus, averaged across tools.' : '') +
      status
    );
  }
  if (item.type === 'food')
    return 'Offer as a treat in Horse Care.' + (item.enabled ? ' +' + item.xp + ' base Bond XP per request.' : '');
  return 'Grow ' + cropDescription(state, item.crop) + ' in the Garden.';
}

function purchaseForm(state, item, owned, price, selling) {
  const quantity = selling ? 1 : basket.get(item.id) || 1;
  return html`<form>
    <div class="inventory-operation-heading"><div class="inventory-item-icon">${productArt(item)}</div>
      <div><h2 id="shop-title">${item.name}</h2><span class="inventory-price">${number(price)}g each · ${number(owned)} owned</span></div></div>
    ${selling ? '' : html`<p>${description(item, state)}</p>`}
    <div class="inventory-quantity"><label class="zone-field">Quantity<input type="number" name="quantity" min="1" step="1" value="${quantity}" required autofocus></label>
    <button type="button" class="button secondary" data-max>${selling ? 'All' : 'Max'}</button></div>
    <p role="status"></p>
    <div class="form-actions"><button type="submit" class="button primary">${selling ? 'Sell' : basket.has(item.id) ? 'Update basket' : 'Add to basket'}</button>
      <button type="button" class="button secondary" data-dismiss>Cancel</button></div></form>`;
}

function receipt(state) {
  const total = basketTotal(state);
  const lines = shopItems(state).filter(item => basket.has(item.id));
  return html`<form><h2 id="shop-title">Shopping basket</h2>
    ${
      lines.length
        ? html`${lines.map(
            item => html`<div class="basket-line"><button type="button" class="text-button" data-edit="${item.id}">${productArt(item)}<span>${item.name} × ${number(basket.get(item.id))}</span></button><strong>${number(basket.get(item.id) * purchasePrice(state, item))}g</strong>
    <button type="button" class="icon-button" data-remove="${item.id}" aria-label="Remove ${item.name}">${raw(icon('trash'))}</button></div>`
          )}
    <p role="status">Total ${number(total)}g · ${total <= state.gold ? number(state.gold - total) + 'g left' : 'Need ' + number(total - state.gold) + 'g more'}</p>`
        : html`<p>Your basket is empty.</p>`
    }
    <div class="form-actions">${lines.length ? html`<button type="submit" class="button primary" ${total > state.gold ? raw('disabled') : ''}>Check out</button>` : ''}
    <button type="button" class="button secondary" data-dismiss autofocus>Keep shopping</button></div></form>`;
}

export function bindStore(root, state, { action, render, notify }) {
  const dialog = root.querySelector('.shop-dialog');
  const counter = root.querySelector('[data-shelves]');
  const cart = root.querySelector('[data-basket]');
  const search = root.querySelector('[data-store-search]');
  const categories = root.querySelector('[data-categories]');
  let selling = view.selling,
    busy = false;

  function refresh() {
    categories.hidden = selling;
    for (const b of categories.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.dataset.categoryId === view.category));
    setHTML(cart, basketLabel(state));
    setHTML(counter, selling ? produce(state) : shelves(state));
    for (const button of root.querySelectorAll('[data-counter]'))
      button.setAttribute('aria-pressed', String((button.dataset.counter === 'sell') === selling));
  }
  function open(content) {
    setHTML(dialog, content);
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[autofocus]').focus();
    dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
    return dialog.querySelector('form');
  }
  async function trade(type, payload) {
    if (busy) return;
    busy = true;
    const controls = [...dialog.querySelectorAll('button,input')];
    controls.forEach(control => (control.disabled = true));
    try {
      const next = await action(type, payload);
      if (type === 'checkout') basket.clear();
      const change = next.gold - state.gold;
      if (dialog.isConnected) {
        dialog.close();
        render();
        const focus = root.querySelector(type === 'checkout' ? '[data-basket]' : '[data-counter="sell"]');
        focus.focus();
      }
      notify(type === 'checkout' ? 'Purchased for ' + number(-change) + 'g.' : 'Sold for ' + number(change) + 'g.');
    } catch (error) {
      dialog.querySelector('[role="status"]').textContent = error.message;
      controls.forEach(control => (control.disabled = false));
    } finally {
      busy = false;
    }
  }
  function showBasket() {
    const form = open(receipt(state));
    form.onsubmit = event => {
      event.preventDefault();
      if (basket.size && basketTotal(state) <= state.gold)
        void trade('checkout', { items: [...basket].map(([id, count]) => ({ id, count })) });
    };
    for (const button of form.querySelectorAll('[data-remove]'))
      button.onclick = () => {
        basket.delete(button.dataset.remove);
        refresh();
        showBasket();
      };
    for (const button of form.querySelectorAll('[data-edit]'))
      button.onclick = () =>
        choose(
          shopItems(state).find(item => item.id === button.dataset.edit),
          false,
          true
        );
  }
  function choose(item, sale, editing = false) {
    const owned = itemCount(state, item.id, item.type);
    const price = sale ? inventorySalePrice(item, state.settings) : purchasePrice(state, item);
    const other = sale ? 0 : basketTotal(state) - (basket.get(item.id) || 0) * price;
    const stock = shoeById(item.id) ? weeklyStock(state, item) : Infinity;
    const max = sale
      ? owned
      : Math.min(stock, price === 0 ? freeItemLimit : Math.max(0, Math.floor((state.gold - other) / price)));
    const form = open(purchaseForm(state, item, owned, price, sale));
    const quantity = form.elements.namedItem('quantity');
    quantity.max = String(max);
    const update = () => {
      const count = quantity.valueAsNumber;
      const cost = count * price;
      form.querySelector('[type="submit"]').disabled = !quantity.validity.valid;
      form.querySelector('[role="status"]').textContent = !max
        ? stock === 0
          ? 'Sold out until Monday.'
          : 'Not enough gold.'
        : !quantity.validity.valid
          ? 'Enter a whole number from 1 to ' + number(max) + '.'
          : sale
            ? 'Sell for ' + number(cost) + 'g · ' + number(owned - count) + ' left'
            : 'Basket total ' + number(cost + other) + 'g · ' + number(state.gold - other - cost) + 'g left';
    };
    quantity.oninput = update;
    form.querySelector('[data-max]').disabled = !max;
    form.querySelector('[data-max]').onclick = () => {
      quantity.valueAsNumber = max;
      update();
    };
    update();
    if (editing) form.querySelector('[data-dismiss]').onclick = showBasket;
    form.onsubmit = event => {
      event.preventDefault();
      if (!quantity.validity.valid || busy) return;
      const count = quantity.valueAsNumber;
      if (sale) return void trade('sell-food', { id: item.id, count, unitPrice: price });
      basket.set(item.id, count);
      refresh();
      if (editing) showBasket();
      else {
        dialog.close();
        counter.querySelector(`[data-product="${item.id}"]`)?.focus({ preventScroll: true });
        notify(item.name + ' × ' + number(count) + ' in basket.');
      }
    };
  }
  function topOfStore() {
    const top = root.querySelector('.storefront');
    if (top.getBoundingClientRect().top < root.getBoundingClientRect().top)
      top.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  search.oninput = () => {
    topOfStore();
    view[selling ? 'sell' : 'buy'] = search.value;
    refresh();
  };
  categories.onclick = e => {
    const b = e.target.closest('[data-category-id]');
    if (!b) return;
    view.category = b.dataset.categoryId;
    topOfStore();
    refresh();
  };
  cart.onclick = showBasket;
  // Refresh the shelf if the player leaves the store open through Monday.
  let week = questCalendar().weekly.key;
  const stockTimer = setInterval(() => {
    const current = questCalendar().weekly.key;
    if (week !== current && !dialog.open) {
      week = current;
      refresh();
    }
  }, 1000);
  dialog.oncancel = event => {
    if (busy) event.preventDefault();
  };
  for (const tab of root.querySelectorAll('[data-counter]'))
    tab.onclick = () => {
      view.selling = selling = tab.dataset.counter === 'sell';
      topOfStore();
      search.value = view[selling ? 'sell' : 'buy'];
      refresh();
    };
  counter.onclick = event => {
    if (event.target.closest('[data-reset-search]')) {
      if (!selling) view.category = 'all';
      search.value = '';
      search.oninput();
      search.focus();
      return;
    }
    const button = event.target.closest('[data-product]');
    if (!button) return;
    const items = selling ? state.inventory.filter(item => item.type === 'food') : shopItems(state);
    choose(
      items.find(item => item.id === button.dataset.product),
      selling
    );
  };
  return () => clearInterval(stockTimer);
}
