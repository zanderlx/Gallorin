import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicManagerPage } from '../public/music-manager.js';
test('music manager groups playlist tables by navigation and uses requested labels', () => {
  const html = musicManagerPage(
    { tracks: [{ id: 'test', name: 'Sample Song' }], assignments: { 'stable/all': ['test'] }, fadeSeconds: 2 },
    [{ id: 'aetherion', name: 'Aetherion Wilds' }]
  );
  for (const title of ['Stables', 'My Horses', 'Breeding', 'Town', 'Wilds', 'Aetherion Wilds', 'Main Menu'])
    assert.ok(html.includes(title), title);
  assert.ok(html.includes('Import Music'));
  assert.match(html, /class="button primary music-audio-settings"/);
  assert.ok(html.includes('Gallorin Studios'));
  assert.ok(!html.includes('(default)'));
  assert.equal((html.match(/data-playlist-add=/g) || []).length, (html.match(/data-playlist=/g) || []).length);
  assert.match(html, /data-playlist-add="stable\/all"/);
  assert.ok(!html.includes('data-playlist-move'));
  assert.ok(html.includes('data-playlist-remove="stable/all"'));
  assert.ok(html.includes('<table'));
  assert.ok(!html.includes('built-in'));
  assert.ok(!html.includes('Choose the music for each location'));
});

test('playlist cards collapse, show duration and counts, and can remove inherited songs', () => {
  const html = musicManagerPage({ tracks: [], assignments: { 'stable/all': [] }, fadeSeconds: 2 }, []);
  assert.ok(html.includes('<details class="music-playlist"'));
  assert.ok(html.includes('Duration'));
  assert.ok(html.includes('2:58'));
  assert.ok(html.includes('Glades of Gallorin'));
  assert.ok(html.includes('0 songs'));
  assert.ok(!html.includes('Using Default'));
  assert.ok(html.includes('data-playlist-remove="default"'));
  assert.ok(!html.includes('data-fade'));
  assert.ok(html.includes('data-audio-settings'));
});

test('row controls share the numbered column and songs can be added from the playlist header', () => {
  const html = musicManagerPage(
    {
      tracks: [{ id: 'test', name: 'Sample', durationSeconds: 90 }],
      assignments: { 'stable/all': ['test'] },
      fadeSeconds: 2
    },
    []
  );
  assert.ok(html.includes('music-row-number'));
  assert.ok(html.includes('music-row-play'));
  assert.ok(html.includes('music-row-trash'));
  assert.ok(html.includes('data-playlist-context="stable/all"'));
  assert.ok(html.includes('1:30'));
  assert.match(
    html,
    /<h3>My Horses<\/h3><span class="music-playlist-count">1 song<\/span>\s*<button[^>]*data-playlist-add="stable\/all"[^>]*aria-label="Add songs to My Horses"/
  );
});

test('empty playlists show no implicit default rows or reset controls and import lives under All Songs', () => {
  const html = musicManagerPage({ tracks: [], assignments: {}, fadeSeconds: 2 }, []);
  const section = html.slice(
    html.indexOf('data-playlist="stable/all"'),
    html.indexOf('data-playlist="stable/breeding"')
  );
  assert.ok(section.includes('0 songs'));
  assert.ok(!section.includes('data-music-track="menu"'));
  assert.ok(!html.includes('Location Music'));
  assert.ok(!html.includes('data-playlist-reset'));
  assert.ok(html.indexOf('All Songs') < html.indexOf('Import Music'));
  assert.ok(!html.includes('(default)'));
});

test('music page exposes global folder and per-folder playlist bulk controls', () => {
  const html = musicManagerPage({ tracks: [], assignments: {}, fadeSeconds: 2 }, []);
  assert.equal((html.match(/data-music-toggle-all/g) || []).length, 1);
  assert.equal((html.match(/data-music-toggle-folder/g) || []).length, 7);
  assert.match(html, /data-music-group="activities"/);
  assert.match(html, /data-playlist="activities\/foraging"/);
  assert.match(html, /data-music-toggle-all aria-label="Expand groups"/);
  assert.match(html, /data-music-toggle-folder aria-label="Expand playlists in General"/);
  assert.ok(html.indexOf('data-music-toggle-all') < html.indexOf('data-music-group'));
});

test('Music & Sound Effects starts with closed playlists', () => {
  const html = musicManagerPage({ tracks: [], assignments: {}, fadeSeconds: 2 }, []);
  assert.ok(html.includes('<h1>Music &amp; Sound Effects</h1>'));
  assert.ok(!/<details class="music-playlist"[^>]*\sopen(?:>|\s)/.test(html));
});

test('settings music folders and playlists are hidden from music management', () => {
  const html = musicManagerPage(
    { tracks: [], assignments: { 'user-interface': ['menu'], developer: ['menu'] }, fadeSeconds: 2 },
    []
  );
  for (const id of ['user-interface', 'developer', 'dev/music', 'dev/settings', 'dev/appearance']) {
    assert.ok(!html.includes('data-music-group="' + id + '"'));
    assert.ok(!html.includes('data-playlist="' + id + '"'));
  }
});

test('combo sounds keep separate assignments and share one volume control', () => {
  const page = musicManagerPage(
    {
      tracks: [{ id: 'cue', kind: 'effect', name: 'Cue' }],
      assignments: { 'effect/foraging-combo-1': ['cue'], 'effect/foraging-combo-2': ['cue'] },
      eventVolumes: { 'effect/foraging-combo-1': 0 }
    },
    []
  );
  assert.equal((page.match(/data-volume-event="effect\/foraging-combo/g) || []).length, 1);
  assert.equal((page.match(/data-sound-effect data-sound-event="effect\/foraging-combo-/g) || []).length, 12);
  assert.match(page, /Mixed/);
});
