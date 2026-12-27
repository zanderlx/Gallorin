import { harvestIcon } from './harvest-icons.js';
import { shoeReward } from './cosmic-rules.js';
import { html, raw, icon, icons, number, setHTML } from './ui.js';
import { careObjectives, questCalendar, questPeriods, questGold, questPreviews, questsDue } from './quest-rules.js';

// Square viewBoxes center the actual strokes and give each drawing comparable padding.
const emblems = {
  login: ['home', '0 -0.5 24 24'],
  forage: ['leaf', '1.7 0.95 21 21'],
  groom: ['grooming', '1 0.5 22 22'],
  pet: ['heart', '0.7 0.7 23 23'],
  feed: ['bag', '0.5 0 23 23'],
  dailies: ['book', '1 1 22 22'],
  weeklies: ['book', '1 1 22 22'],
  breed: ['stable', '1 1 22 22'],
  empty: ['question', '1 1 22 22']
};

function emblem(id) {
  const [name, viewBox] = emblems[id];
  return html`<span class="quest-emblem"><svg viewBox="${viewBox}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${raw(icons[name])}</svg></span>`;
}
const scenes = { daily: 'sunlit-meadow', weekly: 'amber-woodland', monthly: 'moonlit-grove' };
const previous = { dailies: 'daily', weeklies: 'weekly' };
let selected = 'daily';

function title({ id, target, distinct }) {
  if (distinct === false && target > 1 && careObjectives.includes(id))
    return id[0].toUpperCase() + id.slice(1) + ' horses ' + target + ' times';
  const horses = target === 1 ? 'a horse' : target + ' horses';
  const count = target === 1 ? '1 round' : target + ' rounds';
  return {
    login: 'Log in',
    forage: 'Finish ' + count + ' of foraging',
    groom: 'Groom ' + horses,
    pet: 'Pet ' + horses,
    feed: 'Feed ' + horses,
    dailies: 'Complete ' + target + ' daily ' + (target === 1 ? 'quest' : 'quests'),
    weeklies: 'Complete ' + target + ' weekly ' + (target === 1 ? 'quest' : 'quests'),
    breed: 'Breed ' + horses + ' of any species'
  }[id];
}

function countdown(end, now = new Date()) {
  const seconds = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const days = Math.floor(minutes / 1440);
  return (
    (days ? days + 'd ' : '') + (Math.floor(minutes / 60) % 24) + 'h ' + (minutes % 60) + 'm ' + (seconds % 60) + 's'
  );
}

function notice(item, gold, shoe) {
  const { id, target, progress, claimed } = item;
  const disabled = questPreviews[id];
  const complete = !disabled && progress === target;
  const destination = previous[id];
  const status = disabled ? 'locked' : claimed ? 'paid' : complete ? 'ready' : 'open';
  const label = shoe ? number(shoe.count) + ' ' + shoe.name + (shoe.count === 1 ? '' : 's') : number(gold) + ' gold';
  const reward = shoe
    ? html`<span class="quest-reward">${harvestIcon(shoe.id)}${label}</span>`
    : html`<span class="quest-reward">${raw(icon('coin'))}${number(gold)}g</span>`;
  const action = disabled
    ? html`<span class="quest-lock">${raw(icon('lock'))} Unavailable</span>`
    : claimed
      ? html`<span class="quest-paid">${raw(icon('check'))} Claimed</span>`
      : complete
        ? html`<button type="button" class="button primary" data-claim="${id}" aria-label="Claim ${label} for ${title(item)}">Claim ${reward}</button>`
        : html`${reward}${
            destination
              ? html`<button type="button" class="button secondary" data-period="${destination}">View ${destination === 'daily' ? 'dailies' : 'weeklies'} ${raw(icon('arrow'))}</button>`
              : careObjectives.includes(id)
                ? html`<a class="button secondary" href="#stable/care/${id}">${id[0].toUpperCase() + id.slice(1)} in Stables ${raw(icon('arrow'))}</a>`
                : html`<a class="button secondary" href="#activities/foraging">Wilds Foraging ${raw(icon('arrow'))}</a>`
          }`;
  return html`<li class="quest-notice" data-quest="${id}" data-status="${status}">
    ${emblem(id)}
    <div class="quest-task"><h2>${title(item)}</h2>
    ${
      disabled || claimed
        ? ''
        : complete
          ? html`<small>Complete</small>`
          : html`
      <span class="quest-progress"><progress aria-label="${title(item)}" value="${progress}" max="${target}"></progress>${progress} / ${target}</span>
      ${item.distinct && target > 1 ? html`<small>Choose different horses.</small>` : ''}
      ${id === 'forage' ? html`<small>Make at least one match per round.</small>` : ''}`
    }
    </div>${action}
  </li>`;
}

function contents(state) {
  const { items } = state.quests[selected];
  const { slots } = questPeriods[selected];
  const end = questCalendar()[selected].end;
  const reset = end.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const tabs = Object.entries(questPeriods).map(([period, { label }]) => {
    const active = state.quests[period].items.filter(q => !questPreviews[q.id]);
    const done = active.filter(q => q.progress === q.target);
    const ready = done.some(q => !q.claimed);
    return html`<button type="button" data-period="${period}" aria-pressed="${period === selected ? 'true' : 'false'}"
      aria-label="${label}, ${done.length} of ${active.length} complete${ready ? ', reward available' : ''}">
      ${label} <span>${done.length}/${active.length}</span>${ready ? raw(icon('gift')) : ''}</button>`;
  });
  return html`<header class="quest-scene" style="--landscape:url('/assets/zones/${scenes[selected]}.svg')">
    <div class="quest-heading"><h1>Quest Board</h1>
    <button type="button" class="icon-button" data-quest-guide aria-haspopup="dialog" aria-label="Quest Board guide" title="Quest Board guide">${raw(icon('info'))}</button></div>
    <p>Resets in <strong data-countdown>${countdown(end)}</strong> · ${reset} at midnight</p>
  </header>
  <div class="shop-tabs quest-tabs" role="group" aria-label="Quest periods">${tabs}</div>
  <ul class="quest-list">${items.map(item => notice(item, questGold(state, selected), shoeReward(state, item.id)))}
    ${Array.from({ length: slots - items.length }, () => html`<li class="quest-notice quest-vacancy">${emblem('empty')}<div class="quest-task"><h2>Coming Soon...</h2></div></li>`)}</ul>
  <p class="quest-note">Claim rewards before reset. Only available quests count toward progress.</p>`;
}

export function questBoardPage(state) {
  return String(html`<section class="quest-board"><div class="quest-content">${contents(state)}</div>
    <dialog class="quest-guide" aria-labelledby="quest-guide-title">
      <h2 id="quest-guide-title">Quest Board guide</h2>
      <p>Choose Daily, Weekly or Monthly to see your goals. Use the button in a quest row to visit its activity. The row shows which actions count.</p>
      <p>Completing daily quests advances your weekly goal. Completing weekly quests advances your monthly goal. Progress counts as soon as you finish, even before you claim your reward. Each quest awards either gold or horseshoes.</p>
      <p>Quest timers keep counting down while the game is closed. Claim each reward before its timer runs out. Daily quests reset at local midnight, weekly quests on Monday and monthly quests on the first of the month.</p>
      <form method="dialog"><button class="button secondary" autofocus>Close</button></form>
    </dialog></section>`);
}

export function bindQuestBoard(root, state, { action, notify, renderChrome }) {
  const board = root.querySelector('.quest-board');
  let busy = false;
  let retryAt = 0;
  function paint(focus = false) {
    setHTML(board.querySelector('.quest-content'), contents(state));
    if (focus) board.querySelector('.quest-tabs [aria-pressed="true"]').focus({ preventScroll: true });
  }
  async function update(type, payload) {
    if (busy) return;
    busy = true;
    try {
      state = await action(type, payload);
      if (!board.isConnected) return;
      if (type === 'claim-quest') {
        renderChrome();
        const shoe = shoeReward(state, payload.id);
        if (shoe) notify(shoe.name + ' × ' + shoe.count + ' added to Inventory → Gear.');
      }
      paint(board.contains(document.activeElement));
    } catch (error) {
      if (type === 'refresh-quests') retryAt = Date.now() + 30000;
      notify(error.message, true);
    } finally {
      busy = false;
    }
  }
  function tick() {
    const calendar = questCalendar();
    if (questsDue(state, calendar) && Date.now() >= retryAt) return update('refresh-quests');
    const timer = board.querySelector('[data-countdown]');
    const value = countdown(calendar[selected].end);
    if (timer.textContent !== value) timer.textContent = value;
  }
  board.onclick = event => {
    const button = event.target.closest('button');
    if (button?.hasAttribute('data-quest-guide')) {
      board.querySelector('.quest-guide').showModal();
      return;
    }
    if (!button || busy) return;
    if (button.dataset.period) {
      selected = button.dataset.period;
      paint(true);
    } else if (button.dataset.claim) {
      void update('claim-quest', { period: selected, key: state.quests[selected].key, id: button.dataset.claim });
    }
  };
  board.querySelector('.quest-guide').onclose = () =>
    board.querySelector('[data-quest-guide]').focus({ preventScroll: true });
  const timer = setInterval(tick, 1000);
  window.addEventListener('focus', tick);
  return () => {
    clearInterval(timer);
    window.removeEventListener('focus', tick);
  };
}
