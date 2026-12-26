import { shoeById, shoeRules } from './cosmic-rules.js';
import { harvestIcon } from './harvest-icons.js';
import { condition, careRules } from './care-rules.js';
import { inventorySalePrice, inventorySaleTotal } from './item-sales.js';
import { HARVESTS } from './harvest-rewards.js';
import { html, raw, icon, number, setHTML, collectionInvitation } from './ui.js';
import { inventorySections } from './inventory-sections.js';

const views = new Map();
function inventoryView(category) {
  if (!views.has(category))
    views.set(category, { sort: category === 'food' ? 'type' : 'name', direction: 'asc', query: '', family: '' });
  return views.get(category);
}
const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'cosmic', 'none'];
const familyLabels = { apple: 'Apples', carrot: 'Carrots', flower: 'Flowers', berry: 'Berries', peach: 'Peaches' };
const title = value => value.charAt(0).toUpperCase() + value.slice(1);
function categoryIcon(type) {
  const known = inventorySections.some(([path]) => path === 'inventory/' + type);
  return raw(icon(type === 'food' ? 'leaf' : !known || type === 'all' ? 'bag' : type));
}
function portrait(item) {
  return html`<div class="inventory-item-icon" aria-hidden="true">${harvestIcon(item.art ?? item.id) || categoryIcon(item.type)}</div>`;
}

export function inventoryOperationForm(item, selling) {
  const verb = selling ? 'Sell' : 'Delete';
  return html`<form><div class="inventory-operation-heading">${portrait(item)}<h2 id="inventory-operation-title">${verb} ${item.name}</h2></div>
    <div class="inventory-quantity"><label class="zone-field">Quantity<input name="quantity" type="number" min="1" max="${item.count}" step="1" value="1" required ${selling ? raw('autofocus') : ''}></label>
    <button type="button" class="button secondary" data-max-quantity>All (${number(item.count)})</button></div>
    <p data-operation-total aria-live="polite"></p>
    <div class="form-actions">
      <button type="submit" class="button ${selling ? 'primary' : 'danger'}">${verb}</button>
      <button type="button" class="button secondary" data-operation-cancel ${selling ? '' : raw('autofocus')}>Cancel</button>
    </div></form>`;
}

export function guardInventoryDeletion(form) {
  // Enter in a number field otherwise activates the first submit button.
  form.elements.namedItem('quantity').addEventListener('keydown', event => {
    if (event.key === 'Enter') event.preventDefault();
  });
}

export function inventoryFamily(item) {
  return (
    Object.entries(HARVESTS).find(
      ([key, entries]) => key === item.id || entries.some(entry => entry.id === item.id)
    )?.[0] || item.type
  );
}
const rarity = item => item.rarity || 'none';
export function inventoryItems(
  items = [],
  category = 'all',
  sort = 'name',
  direction = 'asc',
  query = '',
  family = ''
) {
  return items
    .filter(item => item && typeof item.name === 'string' && Number.isSafeInteger(item.count) && item.count > 0)
    .filter(item => (category === 'all' || item.type === category) && (!family || inventoryFamily(item) === family))
    .filter(item =>
      `${item.name} ${rarity(item)} ${familyLabels[inventoryFamily(item)] || inventoryFamily(item)}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
    .sort((a, b) => {
      const order =
        sort === 'count'
          ? a.count - b.count
          : sort === 'rarity'
            ? rarities.indexOf(rarity(a)) - rarities.indexOf(rarity(b))
            : sort === 'type'
              ? (familyLabels[inventoryFamily(a)] || inventoryFamily(a)).localeCompare(
                  familyLabels[inventoryFamily(b)] || inventoryFamily(b)
                )
              : 0;
      const multiplier = direction === 'desc' ? -1 : 1;
      if (sort === 'type')
        return (
          multiplier * order ||
          rarities.indexOf(rarity(a)) - rarities.indexOf(rarity(b)) ||
          multiplier * a.name.localeCompare(b.name)
        );
      return multiplier * (order || a.name.localeCompare(b.name));
    });
}
function card(item, category, settings) {
  let price;
  try {
    price = inventorySalePrice(item, settings);
  } catch {
    // Leave the rest of the inventory usable if this item has no valid price.
    price = null;
  }
  const shoe = shoeById(item.id);
  const boost = shoe && shoeRules(settings, shoe);
  const status = item.durability ? condition(item, careRules({ settings })) : null;
  const identity = html`data-item-id="${item.id}" data-item-type="${item.type}"`;
  return html`<article class="inventory-card panel">
    ${portrait(item)}
    <div class="inventory-item-details">
      <div class="inventory-item-heading">
        <h2>${item.name}</h2>
        <span class="inventory-item-count" aria-label="Count: ${item.count}">×${number(item.count)}</span>
      </div>
      ${category === 'all' || item.rarity ? html`<span class="inventory-item-meta">${category === 'all' ? html`<span class="inventory-item-type">${inventorySections.find(([path]) => path === 'inventory/' + item.type)?.[1] || item.type}</span>` : ''}${category === 'all' && item.rarity ? ' · ' : ''}${item.rarity ? html`<span class="inventory-item-rarity">${title(item.rarity)}</span>` : ''}</span>` : ''}
      ${shoe ? html`<span class="inventory-price">${boost.multiplier}× Cosmic odds · ${boost.minutes} min</span>` : ''}
      ${status ? html`<span class="gear-condition" data-low="${status.low}">${status.low ? 'Low · ' : ''}Durability ${status.text}${settings.care?.infiniteDurability ? '' : html`<progress max="${item.durability}" value="${status.left}" aria-label="Durability of ${item.name}"></progress>`}</span>` : ''}
      <span class="inventory-price">${price === null ? 'Sale unavailable' : number(price) + (item.wear ? ' gold for first' : ' gold each')}</span>
    </div>
    <div class="inventory-item-actions">
      ${shoe ? html`<button type="button" class="button primary compact-action" data-use-shoe="${shoe.id}" aria-label="Use ${shoe.name}">Use</button>` : ''}
      <button type="button" class="button secondary compact-action" data-inventory-operation="sell" ${identity} aria-label="Sell ${item.name}" ${price === null ? raw('disabled') : ''}><span aria-hidden="true">$</span>Sell</button>
      <button type="button" class="button compact-action inventory-delete" data-inventory-operation="delete" ${identity} aria-label="Delete ${item.name}">${raw(icon('trash'))}Delete</button>
    </div>
  </article>`;
}
export function inventoryCards(
  items,
  category,
  sort = 'name',
  direction = 'asc',
  query = '',
  family = '',
  settings = {}
) {
  const entries = inventoryItems(items, category, sort, direction, query, family);
  if (!entries.length && category === 'all' && !query && !family) return collectionInvitation(false);
  if (!entries.length)
    return html`<div class="inventory-empty">${categoryIcon(category)}<p role="status">${query || family ? 'No items match your filters' : 'Inventory is empty'}</p>${query || family ? html`<button type="button" class="button secondary compact-action" data-clear-filters>Clear filters</button>` : ''}</div>`;
  if (!['rarity', 'type'].includes(sort))
    return html`<div class="inventory-grid">${entries.map(item => card(item, category, settings))}</div>`;
  const group = item => (sort === 'rarity' ? rarity(item) : inventoryFamily(item));
  const groups = [...new Set(entries.map(group))];
  if (sort === 'type' && groups.length === entries.length)
    return html`<div class="inventory-grid">${entries.map(item => card(item, category, settings))}</div>`;
  return html`${groups.map(key => html`<section class="eye-rarity-section inventory-section"><h2>${sort === 'rarity' ? (key === 'none' ? 'No rarity' : title(key)) : familyLabels[key] || title(key)}</h2><div class="inventory-grid">${entries.filter(item => group(item) === key).map(item => card(item, category, settings))}</div></section>`)}`;
}
export function inventoryPage(route, state) {
  const category = route.split('/')[1];
  const view = inventoryView(category);
  const families = [...new Set(inventoryItems(state.inventory, category).map(inventoryFamily))].sort((a, b) =>
    (familyLabels[a] || a).localeCompare(familyLabels[b] || b)
  );
  return String(
    html`<div class="page-heading inventory-heading"><h1>Inventory</h1></div><nav class="inventory-tabs" aria-label="Inventory sections">${inventorySections.map(([path, label]) => html`<a href="#${path}" ${path === route ? raw('aria-current="page"') : ''}>${categoryIcon(path.split('/')[1])}${label}</a>`)}</nav><div class="inventory-controls"><label class="zone-field">Search inventory<span class="inventory-search-box">${raw(icon('search'))}<input id="inventory-search" type="search" placeholder="Name, rarity or type" aria-label="Search inventory" value="${view.query}"></span></label><label class="zone-field">Type<select id="inventory-type"><option value="">All Types</option>${families.map(key => html`<option value="${key}" ${view.family === key ? raw('selected') : ''}>${familyLabels[key] || title(key)}</option>`)}</select></label><div class="definition-sort-controls"><label class="zone-field">Sort By<select id="inventory-sort">${['name', 'count', 'rarity', 'type'].map(key => html`<option value="${key}" ${view.sort === key ? raw('selected') : ''}>${title(key)}</option>`)}</select></label><button type="button" class="icon-button sort-direction" data-inventory-direction="${view.direction}" data-direction="${view.direction}" aria-label="${view.direction === 'asc' ? 'Ascending order. Switch to descending' : 'Descending order. Switch to ascending'}" title="${view.direction === 'asc' ? 'Ascending order. Switch to descending' : 'Descending order. Switch to ascending'}">${raw(icon('arrow'))}</button></div></div><div id="inventory-grid">${inventoryCards(state.inventory, category, view.sort, view.direction, view.query, families.includes(view.family) ? view.family : '', state.settings)}</div><dialog id="inventory-operation" class="panel inventory-operation" aria-labelledby="inventory-operation-title"></dialog>`
  );
}
export function bindInventory(root, route, state, { action, render, notify }) {
  const view = inventoryView(route.split('/')[1]);
  const select = root.querySelector('#inventory-sort'),
    button = root.querySelector('[data-inventory-direction]'),
    search = root.querySelector('#inventory-search'),
    family = root.querySelector('#inventory-type');
  if (!select || !button) return;
  view.family = family.value;

  const update = () => {
    button.dataset.inventoryDirection = button.dataset.direction = view.direction;
    const label =
      view.direction === 'asc' ? 'Ascending order. Switch to descending' : 'Descending order. Switch to ascending';
    button.setAttribute('aria-label', label);
    button.title = label;
    setHTML(
      root.querySelector('#inventory-grid'),
      inventoryCards(
        state.inventory,
        route.split('/')[1],
        view.sort,
        view.direction,
        view.query,
        view.family,
        state.settings
      )
    );
  };
  select.addEventListener('change', () => {
    view.sort = select.value;
    update();
  });
  family.addEventListener('change', () => {
    view.family = family.value;
    update();
  });
  search.addEventListener('input', () => {
    view.query = search.value;
    update();
  });
  button.addEventListener('click', () => {
    view.direction = view.direction === 'asc' ? 'desc' : 'asc';
    update();
  });
  const controller = new AbortController();
  const dialog = root.querySelector('#inventory-operation');
  const grid = root.querySelector('#inventory-grid');
  let busy = false;
  grid.addEventListener(
    'click',
    event => {
      if (event.target.closest('[data-clear-filters]')) {
        view.family = family.value = '';
        view.query = search.value = '';
        update();
        search.focus();
        return;
      }
      const use = event.target.closest('[data-use-shoe]');
      if (use && !busy) {
        const shoe = shoeById(use.dataset.useShoe);
        const { multiplier, minutes, interval } = shoeRules(state.settings, shoe);
        setHTML(
          dialog,
          html`<form><div class="inventory-operation-heading">${portrait(shoe)}<h2 id="inventory-operation-title">Use ${shoe.name}?</h2></div>
        <p>${multiplier}× Cosmic odds for ${minutes} min. Get an extra roll now, every ${interval} min and at expiry. Only one horseshoe can be active.</p>
        <div class="form-actions"><button type="submit" class="button primary">Use horseshoe</button><button type="button" class="button secondary" autofocus>Cancel</button></div></form>`
        );
        dialog.querySelector('[autofocus]').onclick = () => dialog.close();
        dialog.querySelector('form').onsubmit = async event => {
          event.preventDefault();
          if (busy) return;
          busy = true;
          try {
            await action('use-horseshoe', { id: shoe.id });
            if (dialog.isConnected) {
              dialog.close();
              render();
              root.querySelector('[data-use-shoe],#inventory-search')?.focus({ preventScroll: true });
            }
            notify(shoe.name + ' activated.');
          } catch (error) {
            dialog.close();
            notify(error.message, true);
          } finally {
            busy = false;
          }
        };
        dialog.showModal();
        return;
      }
      const trigger = event.target.closest('[data-inventory-operation]');
      if (!trigger || busy) return;
      const item = state.inventory.find(
        entry => entry.id === trigger.dataset.itemId && entry.type === trigger.dataset.itemType
      );
      if (!item) return;
      const selling = trigger.dataset.inventoryOperation === 'sell';
      let unitPrice;
      try {
        if (selling) unitPrice = inventorySalePrice(item, state.settings);
      } catch (error) {
        notify(error.message, true);
        return;
      }
      setHTML(dialog, inventoryOperationForm(item, selling));
      const form = dialog.querySelector('form');
      if (!selling) guardInventoryDeletion(form);
      const quantity = form.elements.namedItem('quantity');
      const total = form.querySelector('[data-operation-total]');
      const updateTotal = () => {
        const valid = quantity.validity.valid;
        form.querySelector('[type=submit]').disabled = !valid;
        if (!valid) {
          total.textContent = 'Enter a whole number from 1 to ' + number(item.count) + '.';
          return;
        }
        total.textContent = selling
          ? number(inventorySaleTotal(item, state.settings, quantity.valueAsNumber)) +
            ' gold total' +
            (item.wear ? ' · Worn copy first' : ' · ' + number(unitPrice) + ' each')
          : 'Deleted items cannot be recovered.';
      };
      quantity.addEventListener('input', updateTotal);
      form.querySelector('[data-max-quantity]').onclick = () => {
        quantity.valueAsNumber = item.count;
        updateTotal();
      };
      form.querySelector('[data-operation-cancel]').onclick = () => dialog.close();
      form.onsubmit = async event => {
        event.preventDefault();
        if (busy || !form.reportValidity()) return;
        const count = quantity.valueAsNumber;
        busy = true;
        const controls = [...form.querySelectorAll('input, button')];
        controls.forEach(control => {
          control.disabled = true;
        });
        try {
          await action(selling ? 'sell-item' : 'delete-item', {
            id: item.id,
            itemType: item.type,
            count,
            unitPrice,
            total: selling ? inventorySaleTotal(item, state.settings, count) : undefined
          });
          if (dialog.isConnected) {
            dialog.close();
            render();
          }
          notify(
            selling
              ? 'Sold for ' + number(inventorySaleTotal(item, state.settings, count)) + ' gold.'
              : 'Deleted ' + number(count) + ' × ' + item.name + '.'
          );
        } catch (error) {
          notify(error.message, true);
        } finally {
          busy = false;
          controls.forEach(control => {
            control.disabled = false;
          });
        }
      };
      updateTotal();
      dialog.showModal();
    },
    { signal: controller.signal }
  );
  dialog.addEventListener(
    'cancel',
    event => {
      if (busy) event.preventDefault();
    },
    { signal: controller.signal }
  );
  return () => controller.abort();
}
