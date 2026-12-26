import { randomUUID } from 'node:crypto';
import { localCalendarDate } from '../public/dates.js';
import {
  bondProgress,
  bondRules,
  currentOffer,
  requestItems,
  preferences,
  preferenceXP,
  progressAfter
} from '../public/bond-rules.js';
import { bondItems, baseItems } from '../public/bond-items.js';
import { useSupply } from './equipment.js';
import { itemCount } from '../public/store-items.js';
import { addItem, takeItem } from './inventory.js';
import { pickWeighted } from './spawning.js';

function makeOffer(horse, state, rules, pool, rng) {
  const level = horse.skills.bond.level;
  if (level >= 5 && rng() * 100 < rules.gift) {
    const rare = level >= 9 && rng() * 100 < rules.rareGift;
    const items = baseItems.filter(i => i.type === 'food' && i.rarity === (rare ? 'epic' : 'common'));
    return { gift: true, item: items[Math.floor(rng() * items.length)].id };
  }
  if (bondProgress(horse.skills.bond, state).maxed) return;
  const disposition = horse.personality?.name;
  const shift = ['Playful', 'Energetic', 'Curious'].includes(disposition)
    ? 1
    : ['Affectionate', 'Clingy', 'Anxious'].includes(disposition)
      ? -1
      : 0;
  const chance = [0, 100].includes(rules.food) ? rules.food : rules.food + rules.personality * shift;
  const disliked = preferences(horse).disliked;
  const food = pool.filter(i => i.type === 'food' && i.id !== disliked);
  const gear = pool.filter(i => i.type === 'gear');
  const choices = rng() * 100 < chance ? food : gear;
  if (!choices.length) return;
  const item = pickWeighted(choices, i => i.weight, rng);
  return { item: item.type === 'food' ? item.id : item.family };
}

// Only simulate opportunities whose offers could still be live. One pending offer per horse.
export function refreshBonds(state, now = Date.now(), rng = Math.random, manual = false) {
  const rules = bondRules(state),
    interval = rules.interval * 60000,
    duration = rules.duration * 60000;
  const board = (state.bonds ??= { at: now - interval, offers: {}, counts: {} });
  const horses = new Map(state.horses.map(h => [h.id, h]));
  for (const [id, offer] of Object.entries(board.offers)) {
    if (
      !horses.has(id) ||
      offer.expires <= now ||
      (!offer.gift && (bondProgress(horses.get(id).skills.bond, state).maxed || !requestItems(state, offer).length))
    )
      delete board.offers[id];
  }
  for (const id of Object.keys(board.counts)) if (!horses.has(id)) delete board.counts[id];
  if (!horses.size) {
    board.at = now - interval;
    return;
  }
  if (manual) board.at = now - interval;
  const ticks = Math.floor((now - board.at) / interval);
  if (ticks < 1) return;
  board.at += ticks * interval;
  let slots = rules.active - Object.keys(board.offers).length;
  if (slots <= 0) return;
  const pool = bondItems(state).filter(
    i => i.enabled && (i.type !== 'food' || state.settings.care?.['allow-' + i.id] !== false)
  );
  const candidates = [...horses.values()].filter(h => !board.offers[h.id]);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (let tick = Math.min(ticks, Math.ceil(duration / interval)) - 1; tick >= 0 && slots > 0; tick--) {
    const at = board.at - tick * interval,
      key = localCalendarDate(at);
    if (at + duration <= now) continue;
    for (const horse of candidates) {
      const id = horse.id,
        record = board.counts[id];
      if (board.offers[id] || Date.parse(horse.caughtAt) > at) continue;
      const count = record?.key === key ? record.count : 0;
      if (count >= rules.limit || (!manual && rng() * 100 >= rules.chance)) continue;
      const result = makeOffer(horse, state, rules, pool, rng);
      if (!result) continue;
      board.offers[id] = { ...result, token: randomUUID(), expires: at + duration };
      board.counts[id] = { key, count: count + 1 };
      if (--slots === 0) break;
    }
  }
}

export function fulfillBond(state, { id, token, item }, now = Date.now()) {
  const horse = state.horses.find(h => h.id === id);
  const offer = currentOffer(state, id, now);
  if (!horse || !offer || offer.token !== token) throw Error('This request is no longer available.');
  let receipt;
  if (offer.gift) {
    const gift = baseItems.find(i => i.id === offer.item && i.type === 'food');
    addItem(state, { ...gift, count: 1 });
    receipt = { gift: gift.name };
  } else {
    const choice = requestItems(state, offer).find(i => i.id === item);
    if (!choice || !itemCount(state, item, choice.type) || bondProgress(horse.skills.bond, state).maxed)
      throw Error('Choose an available item.');
    if (choice.type === 'food') takeItem(state, item, 'food', 1);
    else useSupply(state, choice, true);
    const { value, xp } = progressAfter(horse.skills.bond, state, preferenceXP(horse, choice, state));
    horse.skills.bond = value;
    receipt = { xp, level: value.level };
  }
  delete state.bonds.offers[id];
  return receipt;
}
