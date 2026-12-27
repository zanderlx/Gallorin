import test from 'node:test';
import assert from 'node:assert/strict';
import { rm, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRunDirectory } from '../scripts/lib/run-directory.cjs';
import { GameStore } from '../src/store.js';
import { refreshQuests } from '../src/quests.js';
import { questCalendar, questDefaults, questsDue } from '../public/quest-rules.js';
import { questBoardPage } from '../public/quest-board.js';
import { developerFields, readDeveloperValue } from '../public/developer-registry.js';

const catalog = JSON.parse(await readFile(new URL('../data/definitions/catalog.json', import.meta.url)));
const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url)));
async function fixture(t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 5, 1, 12).getTime() });
  const dir = createRunDirectory('gallorin-quests-');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const reopen = () => new GameStore(dir, catalog, defaults).init();
  return { store: await reopen(), reopen, dir };
}
const item = (state, period, id) => state.quests[period].items.find(q => q.id === id);
const claim = (store, period, id) => store.action('claim-quest', { period, id, key: store.state.quests[period].key });
const forage = (store, roundId, count = 3) => store.action('complete-forage', { roundId, counts: { apple: count } });

test('Local reset boundaries cover Sundays, year changes, leap days and daylight saving weekends', () => {
  const sunday = questCalendar(new Date(2023, 11, 31, 23, 59, 59));
  assert.equal(sunday.weekly.key, '2023-12-25');
  for (const period of Object.values(sunday)) assert.deepEqual(period.end, new Date(2024, 0, 1));
  assert.equal(questCalendar(new Date(2024, 1, 29)).monthly.key, '2024-02-01');
  for (const month of [2, 10]) {
    const date = new Date(2026, month, month === 2 ? 8 : 1);
    const next = new Date(2026, month, date.getDate() + 1);
    assert.deepEqual(questCalendar(date).daily.end, next);
    assert.deepEqual(questCalendar(date).weekly.end, next);
  }
});

test('The daily draw always has login, unique tasks and bounded targets. Disabled notices have no action', () => {
  for (const random of [0, 0.9999]) {
    const state = { settings: {}, horses: [{}, {}, {}] };
    refreshQuests(state, new Date(), () => random);
    const daily = state.quests.daily.items;
    assert.equal(daily.length, 5);
    assert.equal(new Set(daily.map(q => q.id)).size, 5);
    assert.equal(daily[0].id, 'login');
    assert.equal(daily[0].progress, 1);
    for (const [id, max] of Object.entries({ feed: 3, groom: 2, pet: 1, forage: 3 }))
      assert.equal(item(state, 'daily', id).target, random ? max : 1);
    for (const [period, n] of [
      ['weekly', 25],
      ['monthly', 100]
    ]) {
      assert.equal(state.quests[period].items.length, 2);
      assert.equal(item(state, period, 'breed').target, n);
    }
    const view = questBoardPage(state);
    assert.doesNotMatch(view, /data-status="locked"/);
    for (const activity of ['groom', 'pet', 'feed']) assert.ok(view.includes('#stable/care/' + activity));
    assert.equal(view.match(/data-claim=/g).length, 1);
    assert.match(view, /Daily, 1 of 5 complete/);
  }
});

test('Opening an older save draws once without disturbing undo, inventory or existing gold', async t => {
  const { store, reopen, dir } = await fixture(t);
  const before = store.snapshot();
  assert.equal(before.quests, undefined);
  const undo = join(dir, 'backups', 'previous-save.json');
  await writeFile(undo, JSON.stringify(before));
  const first = await store.action('refresh-quests');
  assert.deepEqual(first.inventory, before.inventory);
  assert.equal(first.gold, before.gold);
  assert.deepEqual(JSON.parse(await readFile(undo)), before);
  const loaded = await reopen();
  assert.equal(questsDue(loaded.state), false);
  assert.deepEqual((await loaded.action('refresh-quests')).quests, first.quests);
  await writeFile(store.file, JSON.stringify(before));
  const restored = await reopen();
  assert.equal(questsDue(restored.state), true);
  assert.equal(item(await restored.action('refresh-quests'), 'weekly', 'dailies').progress, 1);
});

test('Developer quest reset restores claimable login and preserves the save outside the board', async t => {
  const { store, reopen } = await fixture(t);
  await assert.rejects(store.action('reset-quest-progress'), /Enable Developer Settings/);
  await store.action('save-profile', { name: 'Keeper', about: 'i<3horses', avatarSeed: 11 });
  await claim(store, 'daily', 'login');
  await forage(store, 'before-reset');
  const before = store.snapshot();

  const reset = await store.action('reset-quest-progress');
  for (const [period, board] of Object.entries(reset.quests)) {
    assert.equal(board.key, before.quests[period].key);
    assert.deepEqual(
      board.items.map(q => [q.id, q.target]),
      before.quests[period].items.map(q => [q.id, q.target])
    );
    assert.ok(board.items.every(q => !q.claimed));
  }
  assert.equal(item(reset, 'daily', 'login').progress, 1);
  assert.equal(item(reset, 'daily', 'forage').progress, 0);
  assert.deepEqual(item(reset, 'daily', 'groom').horseIds, []);
  assert.equal(item(reset, 'weekly', 'dailies').progress, 1);
  assert.equal(item(reset, 'monthly', 'weeklies').progress, 0);
  assert.deepEqual({ ...reset, quests: before.quests, savedAt: before.savedAt }, before);

  const loaded = await reopen();
  assert.deepEqual(loaded.state.quests, reset.quests);
  await claim(loaded, 'daily', 'login');
  await assert.rejects(claim(loaded, 'daily', 'login'), /no reward/);
});

test('Only matched, completed rounds count, including after a reload. Retries and legacy item grants do not', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('refresh-quests');
  await forage(store, 'empty', 0);
  await store.action('forage', { food: 'apple', count: 20 });
  await assert.rejects(forage(store, 'bad', -1), /valid forage/);
  assert.equal(item(store.state, 'daily', 'forage').progress, 0);
  await forage(store, 'one');
  const loaded = await reopen();
  await forage(loaded, 'one');
  const target = item(loaded.state, 'daily', 'forage').target;
  assert.equal(item(loaded.state, 'daily', 'forage').progress, 1);
  for (let i = 1; i <= target; i++) await forage(loaded, 'extra-' + i);
  assert.equal(item(loaded.state, 'daily', 'forage').progress, target);
  assert.equal(item(loaded.state, 'weekly', 'dailies').progress, 2);
  await loaded.action('developer-settings', { 'cosmics.IronReward': 0 });
  assert.match(questBoardPage((await reopen()).state), /data-claim="forage" aria-label="Claim 8 gold for /);
  await loaded.action('developer-settings', { 'cosmics.IronReward': 1 });
  assert.match(questBoardPage(loaded.state), /aria-label="Claim 1 Iron Horseshoe for /);
  await claim(loaded, 'daily', 'forage');
  const saved = await reopen();
  assert.equal(saved.state.gold, 0);
  assert.equal(saved.state.inventory.find(i => i.id === 'iron-horseshoe').count, 1);
  assert.equal(saved.state.transactions.at(-1).amount, 0);
  await assert.rejects(claim(saved, 'daily', 'forage'), /no reward/);
  assert.equal(item(loaded.state, 'weekly', 'dailies').progress, 2);
});

test('Stale, duplicate, incomplete and preview claims cannot credit gold or alter progress', async t => {
  const { store, reopen } = await fixture(t);
  await store.action('refresh-quests');
  for (const [period, id] of [
    ['daily', 'groom'],
    ['daily', 'pet'],
    ['daily', 'feed'],
    ['weekly', 'breed'],
    ['monthly', 'breed'],
    ['daily', 'forage'],
    ['weekly', 'dailies'],
    ['monthly', 'weeklies'],
    ['daily', 'fake']
  ])
    await assert.rejects(claim(store, period, id), /no reward/);
  await assert.rejects(store.action('claim-quest', { period: 'constructor', id: 'login' }), /reset/);
  const results = await Promise.allSettled([claim(store, 'daily', 'login'), claim(store, 'daily', 'login')]);
  assert.deepEqual(
    results.map(r => r.status),
    ['fulfilled', 'rejected']
  );
  const loaded = await reopen();
  await assert.rejects(claim(loaded, 'daily', 'login'), /no reward/);
  assert.equal(loaded.state.gold, 8);
  assert.equal(loaded.state.transactions.length, 1);
  t.mock.timers.tick(12 * 3600000);
  await assert.rejects(claim(loaded, 'daily', 'login'), /reset/);
  await loaded.action('refresh-quests');
  assert.equal(loaded.state.gold, 8);
  assert.equal(item(loaded.state, 'daily', 'login').claimed, false);
  assert.equal(item(loaded.state, 'weekly', 'dailies').progress, 2);
});

test('Only new completions advance the longer periods across restarts and missed days', async t => {
  const { store, reopen } = await fixture(t);
  const visit = await store.action('visit', { locationId: 'aetherion' });
  await store.action('catch', { id: visit.encounters.aetherion[0].id });
  for (const monday of [1, 8, 15]) {
    for (let day = monday; day < monday + 5; day++) {
      t.mock.timers.setTime(new Date(2026, 5, day, 12).getTime());
      await store.action('refresh-quests');
      const { id, revision } = store.state.horses[0];
      const key = store.state.quests.daily.key;
      await store.action('care-pet', { id, revision, key, duration: 5000 });
      await store.action('harvest-all');
      const food = store.state.inventory.find(i => i.type === 'food').id;
      await store.action('care-feed', { id, revision: store.state.horses[0].revision, key, food, count: 1 });
      assert.equal(item(store.state, 'weekly', 'dailies').progress, (day - monday + 1) * 3);
    }
    assert.equal(item(store.state, 'monthly', 'weeklies').progress, (monday - 1) / 7 + 1);
    await claim(store, 'weekly', 'dailies');
  }
  const loaded = await reopen();
  await claim(loaded, 'monthly', 'weeklies');
  assert.equal(loaded.state.gold, 0);
  assert.equal(loaded.state.inventory.find(i => i.id === 'crystal-horseshoe').count, 3);
  assert.equal(loaded.state.inventory.find(i => i.id === 'gold-horseshoe').count, 1);
  t.mock.timers.setTime(new Date(2026, 6, 1).getTime());
  await loaded.action('refresh-quests');
  assert.equal(item(loaded.state, 'monthly', 'weeklies').progress, 0);
  assert.equal(item(loaded.state, 'weekly', 'dailies').progress, 1);
  assert.equal(loaded.state.quests.weekly.key, '2026-06-29');
  assert.equal(loaded.state.gold, 0);
  assert.equal(loaded.state.inventory.find(i => i.id === 'crystal-horseshoe').count, 3);
  assert.equal(loaded.state.inventory.find(i => i.id === 'gold-horseshoe').count, 1);
  t.mock.timers.setTime(new Date(2026, 6, 2).getTime());
  await loaded.action('refresh-quests');
  assert.equal(item(loaded.state, 'weekly', 'dailies').progress, 2);
  t.mock.timers.setTime(new Date(2026, 7, 1).getTime());
  const later = await reopen();
  const refreshed = await later.action('refresh-quests');
  assert.equal(item(refreshed, 'weekly', 'dailies').progress, 1);
  assert.equal(item(refreshed, 'monthly', 'weeklies').progress, 0);
});

test('Settings persist, validate, apply rewards now and goals at refresh, and restore without resetting history', async t => {
  const { store, reopen } = await fixture(t);
  const fields = developerFields().filter(f => f.category === 'Quest Board');
  const before = await store.action('refresh-quests');
  for (const field of fields) {
    assert.equal(readDeveloperValue(before, field), questDefaults[field.key]);
    for (const value of [0, 1.5, field.max + 1])
      await assert.rejects(store.action('developer-settings', { [field.id]: value }), /Invalid value/);
  }
  await store.action('developer-settings', {
    'cosmics.CrystalReward': 0,
    'cosmics.GoldReward': 0,
    'quests.dailyGold': 13,
    'quests.weeklyGold': 41,
    'quests.monthlyGold': 91,
    'quests.dailyGoal': 1,
    'quests.weeklyGoal': 1,
    'quests.forageMax': 1
  });
  assert.deepEqual(store.state.quests, before.quests);
  await claim(store, 'daily', 'login');
  t.mock.timers.setTime(new Date(2026, 6, 6).getTime());
  const loaded = await reopen();
  await loaded.action('refresh-quests');
  assert.equal(item(loaded.state, 'daily', 'forage').target, 1);
  await claim(loaded, 'weekly', 'dailies');
  await claim(loaded, 'monthly', 'weeklies');
  assert.equal(loaded.state.gold, 145);
  assert.ok(!loaded.state.inventory.some(i => i.id.endsWith('-horseshoe')));
  await loaded.action('developer-settings', Object.fromEntries(fields.map(f => [f.id, f.baseline])));
  const restored = await reopen();
  assert.deepEqual(restored.state.settings.quests, questDefaults);
  assert.equal(restored.state.gold, 145);
  await assert.rejects(claim(restored, 'monthly', 'weeklies'), /no reward/);
  t.mock.timers.setTime(new Date(2026, 7, 3).getTime());
  await restored.action('refresh-quests');
  assert.equal(item(restored.state, 'monthly', 'weeklies').target, 3);
  assert.equal(item(restored.state, 'weekly', 'dailies').target, 15);
  await claim(restored, 'daily', 'login');
  assert.equal(restored.state.gold, 153);
});
