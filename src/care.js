import { careRules, careStatus } from '../public/care-rules.js';
import { awardHorseSkillXP } from '../public/skill-progress.js';

// Called only on the queued store's private snapshot. The activity checks its
// own completion and pays its costs before the reward and history are recorded.
export function completeCare(state, payload, id, perform, now = Date.now()) {
  const horse = state.horses.find(h => h.id === payload.id);
  if (!horse) throw new Error('Choose a horse currently in My Horses.');
  const rules = careRules(state);
  const { key, count, blocked } = careStatus(horse, id, rules, now);
  // Each success increments the horse revision during persistence. Replaying the
  // same interaction cannot charge again, even with a higher daily limit.
  if (payload.key !== key || payload.revision !== horse.revision)
    throw new Error('This horse or day has changed. Reopen Care.');
  if (blocked) throw new Error(blocked);
  const xp = perform(state, payload, rules);
  horse.skills = awardHorseSkillXP(horse.skills, 'bond', xp);
  horse.care ??= {};
  horse.care[id] = { key, count: count + 1, at: now };
}
