import { careRules } from './care-rules.js';
import { tamingOptions } from './taming.js';
import { cropDescription } from './orchard.js';
import { html, raw, number, icon, setHTML } from './ui.js';
import { bondItems } from './bond-items.js';
import { shopItems, itemCount, purchasePrice, freeItemLimit } from './store-items.js';
import { harvestIcon } from './harvest-icons.js';
import { inventorySalePrice } from './item-sales.js';

const basket = new Map();
function basketTotal(state) {
  return shopItems(state).reduce((sum, item) => sum + purchasePrice(state, item) * (basket.get(item.id) || 0), 0);
}

function product(item, state, selling = false) {
  const count = itemCount(state, item.id, item.type);
  const price = selling ? inventorySalePrice(item, state.settings) : purchasePrice(state, item);
  const reserved = !selling && basket.get(item.id);
  return html`<button class="shop-product" data-product="${item.id}" aria-haspopup="dialog">
    <span class="shop-art">${harvestIcon(item.art ?? item.id) || raw(icon('leaf'))}</span>
    <strong>${item.name}</strong>
    <span class="shop-price">${raw(icon('coin'))}${number(price)}g</span>
    <small>${number(count)} owned${reserved ? ' · ' + number(reserved) + ' in basket' : ''}</small>
  </button>`;
}

function shelf(label, items, state, selling = false) {
  return html`<section class="shop-shelf"><h2>${label}</h2>
  <div class="shop-stock">${items.map(item => product(item, state, selling))}</div></section>`;
}

function shelves(state) {
  return html`<div class="shop-display">
    ${shelf(
      'Taming',
      shopItems(state).filter(i => i.id === 'lasso'),
      state
    )}
    ${shelf(
      'Horse Care',
      shopItems(state).filter(i => (i.custom || !i.crop) && i.id !== 'lasso'),
      state
    )}
    ${shelf(
      'Gardening',
      shopItems(state).filter(i => !i.custom && i.crop),
      state
    )}
  </div>`;
}

function produce(state) {
  const food = state.inventory?.filter(item => item.type === 'food' && item.count > 0) || [];
  return food.length
    ? shelf('Produce', food, state, true)
    : html`<div class="panel shop-empty">${harvestIcon('apple')}<h2>No produce to sell</h2><a class="button secondary" href="#town/garden">Visit the Garden</a></div>`;
}

function basketLabel(state) {
  const count = [...basket.values()].reduce((sum, n) => sum + n, 0);
  return html`${raw(icon('bag'))} Basket (${number(count)}) · ${number(basketTotal(state))}g`;
}

export function generalStorePage(state) {
  for (const id of basket.keys()) if (!shopItems(state).some(i => i.id === id)) basket.delete(id);
  return String(html`<div class="page-heading"><h1>General Store</h1>
    <button class="button secondary" data-basket aria-haspopup="dialog">${basketLabel(state)}</button></div>
    <div class="storefront">
      <div class="shop-tabs">
        <button aria-pressed="true" data-counter="buy">Buy</button>
        <button aria-pressed="false" data-counter="sell">Sell produce</button>
        <a href="#inventory/all">Inventory ${raw(icon('arrow'))}</a>
      </div>
      <div data-shelves>${shelves(state)}</div>
    </div>
    <dialog class="panel inventory-operation shop-dialog" aria-labelledby="shop-title"></dialog>`);
}

function description(item, state) {
  if (item.id === 'lasso') {
    const option = tamingOptions(state).find(method => method.id === 'lasso');
    return option
      ? 'Use ' + option.label + ' to tame any wild horse.'
      : 'Lasso taming is disabled in Developer Settings.';
  }
  if (item.custom || item.art) {
    const definition = bondItems(state).find(i => i.id === item.id);
    return (
      (definition.enabled ? 'Bond requests · +' + definition.xp + ' base XP. ' : '') +
      (definition.consumed ? 'Uses one per request.' : 'Reusable.')
    );
  }
  if (item.crop) return `Grow ${cropDescription(state, item.crop)} in the Garden.`;
  const rules = careRules(state);
  if (item.id === 'soap')
    return rules.soapCost ? 'Full Wash uses ' + rules.soapCost + ' soap per horse.' : 'Full Wash needs no soap.';
  const brush = item.id === 'brush';
  if (!rules[item.id + 'Required']) return item.name + ' is optional under the current care settings.';
  return (
    (brush ? 'Quick Brush and Full Wash. ' : 'Full Wash. ') +
    (rules[brush ? 'consumeBrush' : 'consumeHose'] ? 'Uses one per groom.' : 'Reusable.')
  );
}

function purchaseForm(state, item, owned, price, selling) {
  const quantity = selling ? 1 : basket.get(item.id) || 1;
  return html`<form>
    <div class="inventory-operation-heading"><div class="inventory-item-icon">${harvestIcon(item.art ?? item.id) || raw(icon('leaf'))}</div>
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
            item => html`<div class="basket-line"><button type="button" class="text-button" data-edit="${item.id}">${item.name} × ${number(basket.get(item.id))}</button><strong>${number(basket.get(item.id) * purchasePrice(state, item))}g</strong>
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
  let selling = false,
    busy = false;

  function refresh() {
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
        if (type === 'sell-food') focus.click();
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
    const max = sale ? owned : price === 0 ? freeItemLimit : Math.max(0, Math.floor((state.gold - other) / price));
    const form = open(purchaseForm(state, item, owned, price, sale));
    const quantity = form.elements.namedItem('quantity');
    quantity.max = String(max);
    const update = () => {
      const count = quantity.valueAsNumber;
      const cost = count * price;
      form.querySelector('[type="submit"]').disabled = !quantity.validity.valid;
      form.querySelector('[role="status"]').textContent = !max
        ? 'Not enough gold.'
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
  cart.onclick = showBasket;
  dialog.oncancel = event => {
    if (busy) event.preventDefault();
  };
  for (const tab of root.querySelectorAll('[data-counter]'))
    tab.onclick = () => {
      selling = tab.dataset.counter === 'sell';
      refresh();
    };
  counter.onclick = event => {
    const button = event.target.closest('[data-product]');
    if (!button) return;
    const items = selling ? state.inventory.filter(item => item.type === 'food') : shopItems(state);
    choose(
      items.find(item => item.id === button.dataset.product),
      selling
    );
  };
}
