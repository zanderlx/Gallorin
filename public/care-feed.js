import { html, setHTML } from './ui.js';
import { preferenceXP } from './bond-rules.js';
import { careFoods } from './care-rules.js';
import { harvestIcon } from './harvest-icons.js';
import { itemCount } from './store-items.js';

export function feeding(state, rules, blocked, horse) {
  const choices = [...careFoods, ...(state.bondItems ?? []).filter(i => i.custom && i.type === 'food')].filter(
    food => rules['allow-' + food.id] !== false && itemCount(state, food.id, 'food') >= rules.feedCost
  );
  return {
    disabled: !!blocked || !choices.length,
    tools: html`
 ${
   choices.length
     ? html`<div class="treat-tray">${choices.map(
         ({
           id,
           name,
           art,
           rarity
         }) => html`<button class="care-method" data-treat="${id}" data-art="${art ?? id}" data-name="${name}" aria-pressed="false" ${blocked ? 'disabled' : ''}>
 ${harvestIcon(art ?? id)}<span>${name}<small>${rarity} · +${horse ? preferenceXP(horse, { id }, state, rules[rarity + 'XP']) : rules[rarity + 'XP']} XP</small></span>×${itemCount(state, id, 'food')}</button>`
       )}</div>`
     : html`<small>No treats available. Each feeding uses ${rules.feedCost} of one kind.</small>
 <a href="#town/garden">Garden →</a><a href="#activities/foraging">Wilds Foraging →</a>`
 }
 ${choices.length && !blocked ? html`<small>Drag a treat to the muzzle or select one and press Space on the horse.</small>` : ''}`
  };
}
export function offerTreat(stage, root, { rules, finish }) {
  const target = stage.querySelector('.muzzle');
  stage.disabled = true;
  const buttons = [...root.querySelectorAll('[data-treat]')];
  const status = root.querySelector('[role=status]');
  let choice;
  function select(button) {
    stage.querySelector('.care-heart')?.remove();
    choice = button.dataset.treat;
    stage.disabled = false;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    setHTML(target, harvestIcon(button.dataset.art));
    const image = button.querySelector('img');
    const setCursor = () => {
      if (choice !== button.dataset.treat || !image.naturalWidth) return;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 38;
      canvas.getContext('2d').drawImage(image, 0, 0, 38, 38);
      const cursor = 'url("' + canvas.toDataURL() + '") 19 19, pointer';
      stage.style.cursor = cursor;
      button.style.setProperty('--treat-cursor', cursor);
    };
    if (image.complete) setCursor();
    else image.addEventListener('load', setCursor, { once: true });
    const name = button.dataset.name;
    status.textContent = 'Offer ' + name + ' ×' + rules.feedCost;
    stage.setAttribute('aria-label', status.textContent);
  }
  function offer(e) {
    const b = target.getBoundingClientRect();
    if (!choice || (e.type === 'pointerup' && !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    if (
      (e.detail === 0 && e.type === 'click') ||
      Math.hypot(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2) < b.width * 0.8
    ) {
      void finish({ food: choice, count: rules.feedCost });
    }
  }
  for (const button of buttons) {
    button.onclick = e => {
      select(button);
      if (e.detail === 0) stage.focus();
    };
    button.onpointerdown = e => {
      if (e.button !== 0) return;
      select(button);
      button.setPointerCapture(e.pointerId);
    };
    let art;
    button.onpointermove = e => {
      if (e.pointerType === 'mouse' || !button.hasPointerCapture(e.pointerId)) return;
      if (!art) {
        art = button.querySelector('img').cloneNode();
        art.className = 'drag-treat';
        root.append(art);
      }
      const b = root.getBoundingClientRect();
      art.style.left = e.clientX - b.left + 'px';
      art.style.top = e.clientY - b.top + 'px';
    };
    button.onpointerup = offer;
    button.onlostpointercapture = () => {
      art?.remove();
      art = null;
    };
  }
  stage.onclick = offer;
}
