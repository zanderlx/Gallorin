import { cosmicForRoll, randomFloat, spawnHorse } from './spawning.js';
import { cosmicRates, totalChance, shoeById, shoeRules } from '../public/cosmic-rules.js';
import { takeItem } from './inventory.js';
import { locationsFor } from '../public/zones.js';

const minute = 60000;
export const isBonus = horse => horse.spawnPath === 'Cosmic' || !!horse.specialSpawn;
export const period = state => Math.round((state.settings.cosmics?.minutes ?? 10) * minute);
export function atLimit(state) {
  const count = Object.values(state.encounters).reduce(
    (n, horses) => n + horses.filter(isBonus).length,
    state.waitingCosmics?.length ?? 0
  );
  return count >= (state.settings.cosmics?.limit ?? 3);
}

export function placeCosmics(state, catalog, zone, rng) {
  if (!state.waitingCosmics?.length || !zone || !state.encounters[zone.id]) return;
  for (const name of state.waitingCosmics) {
    const entry = catalog.spawning.cosmic.find(item => item.name === name);
    if (!entry) throw Error('Unknown Cosmic type.');
    state.encounters[zone.id].push(spawnHorse(catalog, zone, rng, entry));
  }
  delete state.waitingCosmics;
}

export function rollCosmic(state, catalog, rng = randomFloat, multiplier = 1, force = false) {
  if (atLimit(state)) {
    if (force) throw Error('The Cosmic limit is full. Tame a Cosmic first.');
    return false;
  }
  const cosmic = cosmicRates(state.settings, catalog.spawning);
  const total = totalChance(cosmic);
  // Keep the relative type weights even when a developer boost saturates at 100%.
  const range = force ? total : Math.max(total, 100 / multiplier);
  const result = cosmicForRoll(rng() * range, { cosmic });
  if (!result) {
    if (force) throw Error('Set at least one Cosmic chance above zero.');
    return false;
  }
  (state.waitingCosmics ??= []).push(result.name);
  return true;
}

export function useShoe(state, id, catalog, rng, now) {
  const shoe = shoeById(id);
  if (!shoe) throw Error('Choose a horseshoe.');
  if (state.activeShoe) throw Error('Wait for the active horseshoe to finish.');
  if (atLimit(state)) throw Error('Tame a Cosmic before using a horseshoe.');
  const { minutes, multiplier, interval } = shoeRules(state.settings, shoe);
  takeItem(state, id, shoe.type, 1);
  const endsAt = now + Math.round(minutes * minute);
  const step = Math.round(interval * minute);
  state.activeShoe = { id, multiplier, step, endsAt, nextAt: Math.min(endsAt, now + step) };
  rollCosmic(state, catalog, rng, multiplier);
}

// Normal rolls have no saved clock. Purchased boost time pauses between sessions.
export function resumeShoe(state, now) {
  if (!state.activeShoe) return;
  const pause = Math.max(0, now - Date.parse(state.savedAt));
  state.activeShoe.endsAt += pause;
  state.activeShoe.nextAt += pause;
}

// Run due events in chronological order. A delayed callback must not skip a
// check, duplicate an endpoint or apply boost odds to an ordinary roll.
export function advanceCosmics(state, catalog, nextBase, zoneId, rng, now) {
  let changed = false;
  while (Math.min(nextBase, state.activeShoe?.nextAt ?? Infinity) <= now) {
    const shoe = state.activeShoe;
    if (shoe && shoe.nextAt <= nextBase) {
      rollCosmic(state, catalog, rng, shoe.multiplier);
      if (shoe.nextAt === shoe.endsAt) delete state.activeShoe;
      else shoe.nextAt = Math.min(shoe.endsAt, shoe.nextAt + shoe.step);
      changed = true;
    } else {
      if (rollCosmic(state, catalog, rng)) changed = true;
      nextBase += period(state);
    }
    if (atLimit(state)) nextBase = Infinity;
  }
  if (changed && zoneId) {
    const zone = locationsFor(catalog, state).find(item => item.enabled && item.id === zoneId);
    placeCosmics(state, catalog, zone, rng);
  }
  return { nextBase, changed };
}
