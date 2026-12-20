import { cosmicNames as names } from './cosmic-types.js';
export function lockedCosmicLabel(horse) {
  return (
    names.find(name => name.toLowerCase() === String(horse.specialSpawn || '').toLowerCase()) ||
    names.find(name =>
      (horse.mutations || []).some(
        m => name.toLowerCase() === String(typeof m === 'string' ? m : m?.name).toLowerCase()
      )
    ) ||
    ''
  );
}
