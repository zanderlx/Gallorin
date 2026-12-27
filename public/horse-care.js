import { html, raw, icon, setHTML } from './ui.js';
import { horseArt } from './art.js';
import { stall } from './care-stall.js';
import { bondProgress } from './bond-rules.js';
import { relationshipDialog } from './bond-dialog.js';
import { careRules, careStatus, coatSpots, groomStages, supplies, groomingXP } from './care-rules.js';

import { petting, strokeHorse } from './care-pet.js';
import { feeding, offerTreat } from './care-feed.js';
import { harvestIcon } from './harvest-icons.js';
const activities = { groom: 'Groom', pet: 'Pet', feed: 'Feed' };
const toolArt = (items, family) => items.find(item => item.family === family)?.art ?? family;

function grooming(state, rules, wash, blocked) {
  const items = supplies(wash, rules, state);
  const missing = items.some(item => !item.available);
  const choices = [false, true].map(full => {
    const gear = full === wash ? items : supplies(full, rules, state);
    return html`<button class="care-method" data-wash="${Number(full)}" aria-pressed="${full === wash}">
 ${raw(icon(toolArt(gear, full ? 'hose' : 'brush')))}<span>${full ? 'Full Wash' : 'Quick Brush'}</span>+${groomingXP(full, rules, gear)} XP</button>`;
  });
  return {
    disabled: missing || !!blocked,
    tools: html`${choices}
 <div class="care-supplies">${items.map(
   item => html`
 <label class="gear-row" data-low="${item.low || !item.available}">
 ${harvestIcon(item.art)}
 <select data-equip="${item.family}" aria-label="Choose ${item.family}">${item.choices.map(i => html`<option value="${i.id}" ${i.id === item.id ? raw('selected') : ''} ${i.count ? '' : raw('disabled')}>${i.name}${i.count ? '' : ' · None'}</option>`)}</select>
 <small>${item.available ? (item.low ? 'Low · ' : '') + item.text + (item.cost > 1 ? ' (−' + item.cost + ')' : '') : item.count ? 'Need ' + item.cost : 'Required'}</small>
 </label>`
 )}</div>
 ${missing && !blocked ? html`<a href="#town/store" data-care-shop>Get supplies at the General Store →</a>` : ''}
 <small>${rules.groomLimit === 1 ? 'One groom per horse each day.' : 'Both methods share the daily limit.'}</small>`
  };
}

function puff(stage, x, y, kind) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const element = document.createElement('span');
  element.className = 'care-puff ' + kind;
  element.style.left = x + '%';
  element.style.top = y + '%';
  if (kind === 'hearts') setHTML(element, raw(icon('heart')));
  stage.append(element);
  element.addEventListener('animationend', () => element.remove(), { once: true });
}
function brush(stage, root, options) {
  const { rules, wash, finish, items } = options;
  const steps = groomStages(wash, rules);
  const stages = [[]];
  const spots = [...stage.querySelectorAll('[data-spot]')];
  let done = false;
  function update() {
    const step = steps[stages.length - 1];
    const marks = stages.at(-1);
    const changed = stage.dataset.step !== step.label;
    const art = toolArt(items, step.tool);
    if (changed) {
      stage.dataset.step = step.label;
      for (const label of root.querySelectorAll('[data-groom-step]')) {
        if (label.dataset.groomStep === step.label) label.setAttribute('aria-current', 'step');
        else label.removeAttribute('aria-current');
      }
      stage.style.cursor = `url("/assets/harvest/${art}-cursor.png") 16 16, pointer`;
    }
    root.querySelector('[data-task]').textContent = step.label + ' · ' + marks.length + ' / ' + step.required;
    root.querySelector('progress').value = (stages.length - 1 + marks.length / step.required) / steps.length;
    for (const [i, spot] of spots.entries()) {
      spot.hidden = i >= step.required || marks.includes(i);
      if (changed && !spot.hidden) setHTML(spot, raw(icon(art)));
    }
  }
  function touch(i) {
    if (done || i < 0 || spots[i].hidden) return;
    const [x, y] = coatSpots[i];
    puff(stage, x / 4.6, y / 3.1, steps[stages.length - 1].tool);
    stages.at(-1).push(i);
    if (stages.at(-1).length === steps[stages.length - 1].required) {
      if (stages.length === steps.length) {
        done = true;
        update();
        void finish({ stages, wash, tools: items.map(i => i.id) });
        return;
      }
      stages.push([]);
    }
    update();
  }
  function move(e) {
    const rect = stage.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 460) / rect.width,
      y = ((e.clientY - rect.top) * 310) / rect.height;
    touch(coatSpots.findIndex(([a, b]) => Math.hypot(x - a, y - b) < 15));
  }
  stage.onpointerdown = e => {
    if (e.button === 0) {
      stage.setPointerCapture(e.pointerId);
      move(e);
    }
  };
  stage.onpointermove = e => {
    if (stage.hasPointerCapture(e.pointerId)) move(e);
  };
  stage.onclick = e => {
    if (e.detail === 0) touch(spots.findIndex(s => !s.hidden));
  };
  update();
}

function showCareGuide(rules) {
  const dialog = document.createElement('dialog');
  dialog.className = 'care-guide';
  dialog.setAttribute('aria-labelledby', 'care-guide-title');
  setHTML(
    dialog,
    html`<h2 id="care-guide-title">Horse Care guide</h2>
      <h3>Bond requests</h3>
      <p>Choose a bubble on a card in My Horses to offer a treat or grooming supply. Requests give extra Bond XP without using daily Care rewards or advancing quests. Select the Bond bar in Care to see preferences.</p>
      <h3>Grooming</h3>
      <p>Choose Quick Brush to brush the marked spots, or Full Wash to wet, lather, rinse and then brush them. Drag over the marks or focus the horse and press Space once per mark. Select your equipment before starting. Only completed care uses durability. The most worn copy is used first. Full Wash averages the bonuses of all required supplies. Buy replacements at the General Store.</p>
      <h3>Petting</h3>
      <p>Hold the left mouse button and drag across the horse to pet it. Fill the heart with ${rules.petSeconds} ${rules.petSeconds === 1 ? 'second' : 'seconds'} of petting to earn ${rules.petXP} Bond XP. You can still pet for fun between rewards.</p>
      <h3>Feeding</h3>
      <p>Gather treats in the Garden or through Wilds Foraging. Drag a treat to the muzzle, or select it and press Space on the horse. Each feeding uses ${rules.feedCost} from the chosen stack and awards the Bond XP shown beside it.</p>
      <p>Each horse has a daily reward limit for each activity. Both grooming methods share one limit.</p>
      <form method="dialog"><button class="button secondary compact-action">Close guide</button></form>`
  );
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
}

export function bindCare(profile, { getState, action, inspect }) {
  profile.addEventListener('click', event => {
    if (event.target.closest('.care-guide-button')) showCareGuide(careRules(getState()));
  });
  let options = {},
    timer;
  const clear = () => {
    clearInterval(timer);
    options = {};
  };
  profile.addEventListener('close', clear);
  profile.addEventListener('care-tab', () => {
    clearInterval(timer);
    const root = profile.querySelector('[data-profile-panel="care"]');
    if (!root || root.hidden) return;
    const state = getState();
    const horse = state.horses.find(h => h.id === profile.dataset.horseId);
    if (!horse) return;
    const rules = careRules(state);
    const { id = 'groom', wash = false, message = '', focus } = options;
    const status = careStatus(horse, id, rules);
    const { key, blocked } = status;
    const skill = bondProgress(horse.skills.bond, state);
    const { tools, disabled } =
      id === 'feed'
        ? feeding(state, rules, blocked, horse)
        : id === 'pet'
          ? petting(rules, blocked)
          : grooming(state, rules, wash, blocked);
    const instruction =
      id === 'feed'
        ? 'Select a treat and offer it at the muzzle.'
        : id === 'pet'
          ? 'Hold the left mouse button and drag to pet.'
          : 'Drag over the marks or press Space for each one.';
    const summary =
      id === 'feed'
        ? disabled
          ? 'Treats needed'
          : 'Choose a treat · Uses ' + rules.feedCost
        : id === 'pet'
          ? 'Petting'
          : disabled
            ? 'Supplies needed'
            : wash
              ? html`<span class="care-steps">${groomStages(wash, rules).map(
                  ({ label }, i) =>
                    html`${i ? html`<span aria-hidden="true">→</span>` : ''}<span data-groom-step="${label}">${label}</span>`
                )}</span>`
              : 'Quick Brush';
    const art = horseArt({ ...horse, id: horse.id + '-care' }, true, stall);
    const switcher = state.horses.length > 1;
    const label = horse.name || horse.species;
    const tabs = Object.entries(activities).map(
      ([key, name]) =>
        html`<button data-care="${key}" aria-pressed="${key === id}">${name}${careStatus(horse, key, rules).count ? raw(icon('check')) : ''}</button>`
    );
    setHTML(
      root,
      html`<div class="care-layout">
   <div class="care-scene">
     <button class="care-stage" type="button" aria-label="${activities[id]} ${label}. ${instruction}" ${disabled ? raw('disabled') : ''}>
       ${raw(art)}
       ${id === 'feed' ? html`<span class="muzzle">${options.food && !matchMedia('(prefers-reduced-motion: reduce)').matches ? harvestIcon(state.bondItems?.find(i => i.id === options.food)?.art ?? options.food) : ''}</span>` : ''}
       ${!disabled && id === 'groom' ? coatSpots.map(([x, y], i) => html`<span data-spot="${i}" style="left:${x / 4.6}%;top:${y / 3.1}%"></span>`) : ''}
       ${message ? html`<span class="care-heart">${raw(icon('heart'))}</span>` : ''}
     </button>
     <button type="button" class="care-bond" data-relationship aria-haspopup="dialog" title="View relationship and preferences" aria-label="View ${label}’s Bond and preferences">${raw(icon('heart'))} Bond · Lv. ${skill.level}<span class="care-meter"><i style="width:${skill.percent}%"></i></span>${skill.maxed ? 'MAX' : skill.xp + ' / ' + skill.xpNeeded + ' XP'} <span aria-hidden="true">›</span></button>
   </div>
   <div class="care-tools">
     <div class="care-tabs" role="group" aria-label="Care activity">${tabs}</div>
     ${tools}
     ${disabled || id === 'feed' ? '' : html`<strong data-task></strong><progress aria-label="Care progress" max="1" value="0"></progress><small>${instruction}</small>`}
   </div></div>
   <div class="care-footer">
   ${switcher ? html`<button data-move="-1" class="button secondary compact-action" aria-label="Previous horse">${raw(icon('arrow'))}</button>` : ''}
   <span role="status">${message || blocked || summary}</span>
   ${switcher ? html`<button data-move="1" class="button secondary compact-action">Next horse ${raw(icon('arrow'))}</button>` : ''}
   </div>`
    );
    profile.querySelector('[data-care-name]').textContent = label;
    root.closest('.profile-scroll-frame').scrollTop = 0;
    const stage = root.querySelector('.care-stage');
    if (id === 'pet') {
      stage.classList.add('pet-stage');
      stage.querySelector('svg').setAttribute('viewBox', '43 32 210 141.5');
    }
    let saving = false;
    function redraw(next) {
      options = next;
      profile.dispatchEvent(new Event('care-tab'));
    }
    root.onchange = async event => {
      const select = event.target.closest('[data-equip]');
      if (!select || saving) return;
      saving = true;
      root.inert = true;
      try {
        await action('equip-care', { family: select.dataset.equip, id: select.value });
        root.inert = false;
        if (root.isConnected && profile.open && !root.hidden)
          redraw({ id, wash, focus: '[data-equip="' + select.dataset.equip + '"]' });
      } catch (error) {
        if (root.isConnected) redraw({ id, wash, message: error.message });
      } finally {
        root.inert = false;
        saving = false;
      }
    };
    root.onclick = e => {
      if (saving) return;
      const button = e.target.closest('button');
      if (!button) return;
      const { care, wash: method, move } = button.dataset;
      if (button.hasAttribute('data-relationship')) return relationshipDialog(horse, state);
      if (move) {
        const list = state.horses;
        const next = list[(list.indexOf(horse) + Number(move) + list.length) % list.length];
        inspect(next.id, { id, wash, focus: '[data-move="' + move + '"]' });
      } else if (care && care !== id) redraw({ id: care, wash, focus: '[data-care="' + care + '"]' });
      else if (method !== undefined && Boolean(Number(method)) !== wash)
        redraw({ id, wash: !wash, focus: '[data-wash="' + method + '"]' });
    };
    const finish = async details => {
      if (saving || !root.isConnected || root.hidden || !profile.open) return;
      saving = true;
      root.inert = true;
      try {
        const result = await action('care-' + id, { ...details, key, id: horse.id, revision: horse.revision });
        const updated = result.horses.find(h => h.id === horse.id);
        if (!profile.open || !root.isConnected) return;
        if (root.hidden) {
          inspect(horse.id);
          return;
        }
        const xp = updated.care[id].xp;
        const quest = result.quests.daily.items.find(q => q.id === id);
        const prior = state.quests.daily.items.find(q => q.id === id);
        const credit =
          quest && (quest.progress > (prior?.progress || 0) || result.quests.daily.key !== state.quests.daily.key);
        const message =
          (id === 'feed' ? 'Feeding' : id === 'pet' ? 'Petting' : wash ? 'Full Wash' : 'Quick Brush') +
          ' complete' +
          (xp ? ' · +' + xp + ' Bond XP' : '') +
          (credit ? ' · Quest ' + quest.progress + '/' + quest.target : '');
        inspect(horse.id, { id, wash, message, food: details.food, focus: '[data-care="' + id + '"]' });
      } catch (error) {
        if (root.isConnected && !root.hidden && profile.open) {
          root.inert = false;
          redraw({ id, wash, focus: '[data-care="' + id + '"]' });
          root.querySelector('[role=status]').textContent = error.message;
        }
      }
    };
    if (id === 'pet') strokeHorse(stage, root, { rules, blocked, finish, puff });
    else if (id === 'feed') {
      if (!disabled) offerTreat(stage, root, { rules, finish });
    } else if (!disabled) brush(stage, root, { rules, wash, finish, items: supplies(wash, rules, state) });
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
    options = { id, wash };
    timer = setInterval(() => {
      const current = careStatus(horse, id, rules);
      if (!saving && (current.key !== key || current.blocked !== blocked)) redraw({ id, wash });
    }, 1000);
  });
  return next => {
    clear();
    options = next || {};
  };
}
