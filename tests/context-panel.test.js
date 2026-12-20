import test from 'node:test';
import assert from 'node:assert/strict';
import { recentSightings } from '../public/context-panel.js';

test('Wilds keeps the five latest outcomes in the current clearing, excluding imports and later stable sales', () => {
  const horse = { locationId: 'forest', originalOwner: { id: 'keeper' } };
  const caught = day => ({ ...horse, caughtAt: `2026-01-0${day}T10:00:00Z` });
  const sale = { locationId: 'forest', soldAt: '2026-01-06T10:00:00Z' };
  const later = { ...caught(4), soldAt: '2026-01-09T10:00:00Z' };
  const state = {
    keeperId: 'keeper',
    horses: [
      caught(1),
      caught(2),
      caught(5),
      caught(3),
      { ...caught(8), originalOwner: { id: 'other' } },
      { ...caught(7), locationId: 'mountain' }
    ],
    sold: [sale, later]
  };
  assert.deepEqual(recentSightings(state, 'forest'), [sale, caught(5), later, caught(3), caught(2)]);
  assert.deepEqual(recentSightings(state, 'meadow'), []);
});
