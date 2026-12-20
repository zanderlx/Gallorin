import { isCosmicPalette } from './cosmic-types.js';
export const foragingComboEvents = Array.from({ length: 12 }, (_, index) => ({
  id: `effect/foraging-combo-${index + 1}`,
  name: `Foraging Combo ${index + 1}`
}));
export const comboVolumeKey = 'effect/foraging-combo';
export const volumeEvents = key => (key === comboVolumeKey ? foragingComboEvents.map(item => item.id) : [key]);
export const soundEffectGroups = [
  {
    id: 'events',
    name: 'Events',
    items: [
      { id: 'effect/cosmic-spawn', name: 'Cosmic Horse Spawn' },
      { id: 'effect/horse-sold', name: 'Horse Sold' },
      { id: 'effect/respawn-ready', name: 'Horse Respawn Timer Finished' },
      { id: 'effect/button-click', name: 'Button Click' }
    ]
  },
  {
    id: 'foraging',
    name: 'Wilds Foraging',
    items: [
      ...foragingComboEvents,
      { id: 'effect/foraging-barrel', name: 'Foraging Match' },
      { id: 'effect/foraging-complete', name: 'Foraging Complete' }
    ]
  }
];
export const isSoundEffect = track => track?.kind === 'effect';
export function newCosmicEncounters(previous, next, zone) {
  const seen = new Set(
    Object.values(previous?.encounters || {})
      .flat()
      .map(h => h.id)
  );
  return (next?.encounters?.[zone] || []).filter(
    h => !seen.has(h.id) && (h.spawnPath === 'Cosmic' || isCosmicPalette({ name: h.specialSpawn }))
  );
}

// Events choose one valid effect and never change the background playlist.
export function effectForEvent(library, event, rng = Math.random) {
  const ids = Array.isArray(library.assignments?.[event]) ? library.assignments[event] : [];
  const tracks = ids.map(id => library.tracks.find(track => track.id === id && isSoundEffect(track))).filter(Boolean);
  if (!tracks.length) return null;
  const track = tracks[Math.floor(rng() * tracks.length)];
  return { ...track, volumePercent: soundEventVolume(library, event, track) };
}

export function soundEventVolume(library, event, track) {
  if (!track) return 100;
  if (foragingComboEvents.some(item => item.id === event) && library.eventVolumes?.[comboVolumeKey] != null)
    return library.eventVolumes[comboVolumeKey];
  return library.eventVolumes?.[event] ?? track.volumePercent ?? 100;
}
