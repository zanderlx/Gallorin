import { html, raw, setHTML, icon } from './ui.js';
import { harvestIcon } from './harvest-icons.js';
import { bondItems, baseItems, careCrops } from './bond-items.js';

export function careItemsPage(state) {
  return String(html`<div class="page-heading"><h1>Care Items</h1>
 <div class="form-actions"><button class="button secondary" data-new-care="food">New treat</button>
 <button class="button primary" data-new-care="gear">New supply</button></div></div>
 <div class="care-catalog">${['food', 'gear'].map(
   type => html`<section><h2>${type === 'food' ? 'Treats' : 'Grooming'}</h2>
 <div class="care-catalog-grid">${bondItems(state)
   .filter(i => i.type === type)
   .map(
     i => html`
 <button type="button" class="panel" data-item-edit="${i.id}" aria-haspopup="dialog">
 ${harvestIcon(i.art)}
 <span>${i.name}<small>${i.enabled ? '+' + i.xp + ' Bond XP' : 'Requests off'} · ${i.type === 'gear' ? i.rarity + ' · ' + i.durability + ' uses' : 'Single use'}</small></span>${raw(icon('edit'))}</button>`
   )}</div></section>`
 )}</div>
 <dialog class="care-guide bond-dialog" aria-labelledby="bond-heading"></dialog>`);
}
function field(label, key, value, max) {
  return html`<label class="zone-field">${label}<input type="number" name="${key}" min="${key === 'price' ? 0 : 1}" max="${max}" value="${value}" required></label>`;
}
function toggle(label, key, value) {
  return html`<label><input type="checkbox" name="${key}" ${value ? raw('checked') : ''}> ${label}</label>`;
}
function list(label, key, values, value) {
  return html`<label class="zone-field">${label}<select name="${key}">${values.map(([id, text]) => html`<option value="${id}" ${id === value ? raw('selected') : ''}>${text}</option>`)}</select></label>`;
}
function editor(i) {
  const food = i.type === 'food';
  const art = baseItems.filter(b => b.type === i.type).map(b => [b.art, b.name]);
  const heading = i.id ? i.name : food ? 'New treat' : 'New supply';
  return html`<form class="care-item-editor">
 <h2 id="bond-heading">${heading}</h2>
 ${
   i.custom || !food
     ? html`<label class="zone-field">Name<input name="name" maxlength="40" required value="${i.name}"></label>
 <div class="care-item-fields">${list('Artwork', 'art', art, i.art)}
 ${list(
   'Rarity',
   'rarity',
   [
     ['common', 'Common'],
     ['rare', 'Rare'],
     ['epic', 'Epic']
   ],
   i.rarity
 )}</div>
 ${
   food
     ? html`${list(
         'Crop family',
         'crop',
         careCrops.map(c => [c, c === 'berry' ? 'Berry bush' : c[0].toUpperCase() + c.slice(1)]),
         i.crop
       )}
 <div class="care-item-fields">${toggle('Garden harvest', 'garden', i.garden)}${toggle('Foraging', 'foraging', i.foraging)}</div>`
     : ''
 }
 ${i.custom ? html`<div class="care-item-fields">${food ? toggle('General Store', 'shop', i.shop) : 'General Store'}${field('Price in gold', 'price', i.price, 1000000)}</div>` : ''}`
     : ''
 }
 <div class="care-item-fields">${field('Request XP', 'xp', i.xp, 100000)}${field('Weight', 'weight', i.weight, 1000)}</div>
 <small>Higher weights make this item more likely in requests${i.custom && food ? ' and harvests' : ''}.</small>
 <div class="care-item-fields">${toggle('Allow requests', 'enabled', i.enabled)}${food ? '' : field('Maximum durability', 'durability', i.durability, 100000)}</div>
 ${
   !food && i.custom
     ? list(
         'Activity',
         'family',
         [
           ['brush', 'Brushing'],
           ['soap', 'Lathering'],
           ['hose', 'Rinsing']
         ],
         i.family
       )
     : ''
 }
 <p role="alert" hidden></p>
 <div class="form-actions">${i.custom ? '' : html`<button class="text-button" type="button" data-default>Restore defaults</button>`}
 <button class="button secondary" type="button" data-cancel>Cancel</button><button class="button primary">Save</button></div>
 </form>`;
}
export function bindCareItems(main, state, { action, render, notify }) {
  const dialog = main.querySelector('.bond-dialog');
  for (const button of main.querySelectorAll('[data-item-edit],[data-new-care]')) {
    button.onclick = () => {
      const type = button.dataset.newCare,
        food = type === 'food';
      const i = type
        ? {
            custom: true,
            type,
            name: '',
            art: food ? 'apple' : 'stable-brush',
            family: 'brush',
            durability: 10,
            rarity: 'common',
            price: 25,
            shop: !food,
            garden: food,
            foraging: food,
            crop: 'apple',
            xp: 25,
            weight: 10,
            enabled: true,
            consumed: food
          }
        : bondItems(state).find(i => i.id === button.dataset.itemEdit);
      setHTML(dialog, editor(i));
      const form = dialog.querySelector('form');
      form.querySelector('[data-cancel]').onclick = () => dialog.close();
      const reset = form.querySelector('[data-default]');
      if (reset) reset.onclick = () => void save({ id: i.id, reset: true });
      form.onsubmit = e => {
        e.preventDefault();
        const payload = { id: i.id, type: i.type, shop: i.type === 'gear' };
        for (const input of form.elements)
          if (input.name)
            payload[input.name] =
              input.type === 'checkbox' ? input.checked : input.type === 'number' ? input.valueAsNumber : input.value;
        void save(payload);
      };
      async function save(payload) {
        form.inert = true;
        try {
          const next = await action('save-bond-item', payload);
          const id = i.id ?? next.bondItems.at(-1).id;
          dialog.close();
          render();
          main.querySelector('[data-item-edit="' + id + '"]')?.focus();
          notify(payload.reset ? 'Defaults restored.' : 'Care item saved.');
        } catch (error) {
          form.inert = false;
          const message = form.querySelector('[role=alert]');
          message.hidden = false;
          message.textContent = error.message;
        }
      }
      dialog.showModal();
    };
  }
}
