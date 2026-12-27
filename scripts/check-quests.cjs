// Focused layout inspection with muted audio and isolated saves.
const { app, BrowserWindow } = require('electron');
const { writeFile } = require('node:fs/promises');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
// A terminal can disconnect while this offscreen check is still reporting progress.
for (const stream of [process.stdout, process.stderr]) {
  stream.on('error', error => {
    if (error.code !== 'EPIPE') throw error;
  });
}
app.commandLine.appendSwitch('mute-audio');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => app.exit(1), 120000);
(async () => {
  const directory = createRunDirectory('gallorin-quests-');
  console.log('Diagnostics: ' + directory);
  app.setPath('userData', join(directory, 'browser'));
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  await app.whenReady();
  const backend = await import(pathToFileURL(resolve(__dirname, '../server.js')).href);
  const origin = await backend.serverReady;
  const win = new BrowserWindow({
    show: false,
    width: 1440,
    height: 1000,
    webPreferences: { offscreen: true, backgroundThrottling: false }
  });
  win.webContents.setAudioMuted(true);
  const run = fn => win.webContents.executeJavaScript('(' + fn.toString() + ')()');
  const waitFor = async predicate => {
    for (let i = 0; i < 100; i++) {
      if (await run(predicate)) return;
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    assert.fail('Timed out waiting for ' + predicate);
  };

  const pause = ms => new Promise(f => setTimeout(f, ms));
  const go = async route => {
    await win.webContents.executeJavaScript('location.hash=' + JSON.stringify(route));
    await pause(350);
  };
  const click = async selector => {
    await win.webContents.executeJavaScript('document.querySelector(' + JSON.stringify(selector) + ').click()');
    await pause(350);
  };
  const shot = async name => {
    await pause(200);
    const pic = await win.webContents.capturePage();
    await writeFile(join(directory, name + '.png'), pic.resize({ width: Math.min(pic.getSize().width, 940) }).toPNG());
  };
  await win.loadURL(origin + '/#dev/appearance');
  await waitFor(() => !!document.querySelector('.theme-grid'));
  const post = async (type, payload = {}) => {
    const response = await fetch(origin + '/api/action', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, payload })
    });
    const result = await response.json();
    assert.ok(response.ok, result.error);
    return result.state;
  };
  await post('save-profile', { name: 'Keeper', about: 'i<3horses', avatarSeed: 11 });
  await post('developer-settings', { 'activities.noTimer': true, 'activities.foodCount': 1, 'activities.gridSize': 4 });
  await win.loadURL(origin + '/?test=quests#town/garden');
  await waitFor(() => !!document.querySelector('[data-plot]'));
  await click('a[href="#town/quests"]');
  await waitFor(() => !!document.querySelector('[data-claim="login"]'));
  assert.equal(await run(() => document.documentElement.dataset.theme), 'default');
  assert.equal(await run(() => document.querySelectorAll('[data-status="locked"]').length), 0);
  if (process.argv.includes('--emblems-only')) {
    const { width, height } = require('electron').screen.getPrimaryDisplay().workAreaSize;
    for (const [w, h] of [
      [800, 640],
      [1024, 768],
      [1280, 800],
      [1440, 960],
      [1920, 1080],
      [width, height]
    ]) {
      win.setContentSize(w, h);
      for (const period of ['daily', 'weekly', 'monthly']) {
        await click('.quest-tabs [data-period="' + period + '"]');
        const marks = await run(() =>
          [...document.querySelectorAll('.quest-notice')].map(row => {
            const ring = row.querySelector('.quest-emblem');
            const svg = ring.querySelector('svg');
            const bounds = svg.getBBox();
            const center = new DOMPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2).matrixTransform(
              svg.getScreenCTM()
            );
            const box = ring.getBoundingClientRect();
            return {
              id: row.dataset.quest || 'empty',
              ringWidth: box.width,
              ringHeight: box.height,
              rowHeight: row.getBoundingClientRect().height,
              ringX: box.x,
              ringY: box.y - row.getBoundingClientRect().y,
              titleX: row.querySelector('h2').getBoundingClientRect().x,
              iconWidth: svg.getBoundingClientRect().width,
              width: bounds.width,
              height: bounds.height,
              dx: center.x - box.x - box.width / 2,
              dy: center.y - box.y - box.height / 2
            };
          })
        );
        const expected = {
          daily: ['login', 'pet', 'forage', 'groom', 'feed'],
          weekly: ['dailies', 'breed', 'empty'],
          monthly: ['weeklies', 'breed', 'empty']
        };
        assert.deepEqual(marks.map(mark => mark.id).sort(), expected[period].sort());
        for (const mark of marks) {
          const context = w + ' ' + period + ' ' + mark.id;
          assert.ok(mark.width > 0 && mark.height > 0, context);
          assert.ok(Math.abs(mark.dx) < 0.1 && Math.abs(mark.dy) < 0.1, context + ' artwork center');
          for (const key of ['ringWidth', 'ringHeight', 'rowHeight', 'ringX', 'ringY', 'titleX', 'iconWidth']) {
            assert.ok(Math.abs(mark[key] - marks[0][key]) <= 1, context + ' ' + key);
          }
        }
        console.log(w, h, period, marks.length, 'slots aligned');
      }
    }
    clearTimeout(deadline);
    app.exit(0);
    return;
  }

  const town = '[data-group="Town"] summary';
  await click(town);
  assert.ok(await run(() => !!document.querySelector('summary .quest-badge')));
  win.webContents.debugger.attach('1.3');
  for (const value of ['reduce', 'no-preference']) {
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value }]
    });
    const name = await run(
      () => getComputedStyle(document.querySelector('summary .quest-badge:has(svg)')).animationName
    );
    assert.equal(name, value === 'reduce' ? 'none' : 'quest-gift-wiggle');
  }
  assert.equal(
    await run(() => getComputedStyle(document.querySelector('.quest-badge')).animationIterationCount),
    'infinite'
  );
  win.webContents.debugger.detach();
  await shot('collapsed');
  await click(town);
  assert.ok(await run(() => !!document.querySelector('a[href="#town/quests"] .quest-badge')));
  assert.equal(await run(() => document.querySelectorAll('.quest-badge').length), 1);
  const { width, height } = require('electron').screen.getPrimaryDisplay().workAreaSize;
  console.log('Maximized work area', width, height);
  for (const [w, h, label] of [
    [800, 640],
    [900, 700],
    [901, 700],
    [1024, 768],
    [1149, 768],
    [1150, 768],
    [1200, 800],
    [1201, 800],
    [1280, 800],
    [1440, 960],
    [1920, 1080],
    [width, height, 'max']
  ]) {
    win.setContentSize(w, h);
    await pause(180);
    await shot(label || w);
    assert.ok(
      await run(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('.quest-notice, .quest-notice .button')].every(
            el => el.scrollWidth <= el.clientWidth + 1
          )
      ),
      String(w)
    );
    if (w === 1024) {
      await click('.mobile-menu');
      assert.ok(await run(() => document.body.classList.contains('nav-open')));
      await shot('drawer');
      await click('.scrim');
      assert.ok(await run(() => !document.body.classList.contains('nav-open')));
    }
    if (w === 800 || w === 1440) {
      await click('.quest-tabs [data-period="weekly"]');
      await shot(w + 'weekly');
      await click('.quest-tabs [data-period="monthly"]');
      await shot(w + 'monthly');
      assert.equal(await run(() => document.querySelectorAll('.quest-vacancy').length), 1);
      await click('.quest-task + .quest-reward + button');
      await click('.quest-task + .quest-reward + button');
      await click('[data-player-collapse]');
      await shot(w + 'compact');
      await click('[data-player-collapse]');
    }
  }
  win.setContentSize(1440, 960);
  await go('dev/settings');
  await click('[data-category="Quest Board"]');
  const save = async () => {
    await click('#developer-form [type="submit"]');
    await waitFor(() => document.querySelector('.dev-saved').textContent === 'Saved');
  };
  await run(() => {
    const input = document.querySelector('[name="dailyGold"]');
    input.value = '27';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await save();
  await shot('settings');
  await click('[data-tab="Objectives"]');
  await shot('goals');
  await win.loadURL(origin + '/?test=rewards#town/quests');
  await waitFor(() => document.querySelector('[data-claim="login"]')?.textContent.includes('27g'));
  await run(() => document.querySelector('.quest-tabs [data-period="monthly"]').focus());
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Tab' });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Tab' });
  await waitFor(() => document.activeElement.dataset.claim === 'login');
  await shot('focus');
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
  win.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  await waitFor(() => document.querySelector('[data-quest="login"]').dataset.status === 'paid');
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '27');
  assert.equal(await run(() => document.querySelector('.quest-badge')), null);
  await shot('claimed');
  await go('dev/settings');
  await click('[data-category="Quest Board"]');
  await click('[data-field="quests.dailyGold"] [data-restore]');
  await save();
  await win.loadURL(origin + '/?test=restored#town/quests');
  await waitFor(() => document.querySelector('[data-quest="groom"] .quest-reward')?.textContent.includes('8g'));
  const rounds = await run(() => document.querySelector('[data-quest=forage] progress').max);
  await click('[data-quest=forage] a');
  await click(town);
  for (let i = 0; i < rounds; i++) {
    await click('[data-foraging-start]');
    await waitFor(() => document.querySelector('#foraging-status').textContent.includes('Find a matching'));
    const points = await run(() =>
      [0, 1, 2].map(i => {
        const b = document.querySelector('[data-cell="' + i + '"]').getBoundingClientRect();
        return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
      })
    );
    for (const [type, index] of [
      ['mouseDown', 0],
      ['mouseMove', 1],
      ['mouseMove', 2],
      ['mouseUp', 2]
    ]) {
      win.webContents.sendInputEvent({ type, ...points[index], button: 'left', clickCount: 1 });
      await pause(60);
    }
    await waitFor(() => document.querySelector('[data-foraging-count]').textContent === '3');
    await waitFor(() => document.querySelector('#foraging-status').textContent.includes('Find a matching'));
    await click('[data-foraging-finish]');
    await waitFor(() => document.querySelector('[data-foraging-start]').textContent === 'Play Again');
  }
  assert.ok(await run(() => !!document.querySelector('summary .quest-badge')));
  await go('town/quests');
  await waitFor(() => !!document.querySelector('[data-claim="forage"]'));
  assert.ok(
    await run(() =>
      document
        .querySelector('[data-claim="forage"]')
        .getAttribute('aria-label')
        .startsWith('Claim 1 Iron Horseshoe for ')
    )
  );
  await shot('finished');
  await click('[data-claim="forage"]');
  await win.loadURL(origin + '/?test=paid#town/quests');
  await waitFor(() => document.querySelectorAll('.quest-paid').length === 2);
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '27');
  await go('dev/settings');
  await click('[data-category="Quest Board"]');
  await click('[data-tab="Testing"]');
  for (const [w, h] of [
    [800, 640],
    [1024, 768],
    [1280, 800],
    [1440, 960],
    [1920, 1080],
    [width, height]
  ]) {
    win.setContentSize(w, h);
    await shot('testing-' + w);
    assert.ok(
      await run(() => {
        const button = document.querySelector('[data-reset-quests]');
        const bounds = button.getBoundingClientRect();
        return bounds.width > 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight;
      })
    );
  }
  win.setContentSize(800, 640);
  await run(() => document.querySelector('[data-reset-quests]').focus());
  await click('[data-reset-quests]');
  await waitFor(() => document.activeElement.textContent === 'Cancel');
  await shot('testing-confirm');
  await click('.dev-workspace dialog .secondary');
  assert.ok(await run(() => document.activeElement.matches('[data-reset-quests]')));
  assert.equal(await run(() => document.querySelector('.quest-badge')), null);
  win.setContentSize(1440, 960);
  await click(town);
  await click('[data-reset-quests]');
  await click('.dev-workspace dialog .danger');
  await waitFor(() => !!document.querySelector('summary .quest-badge'));
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '27');
  await click(town);
  assert.ok(await run(() => !!document.querySelector('a[href="#town/quests"] .quest-badge')));
  await shot('testing-reset');
  await win.loadURL(origin + '/?test=reset#town/quests');
  await waitFor(() => !!document.querySelector('[data-claim="login"]'));
  assert.equal(await run(() => document.querySelector('[data-quest="forage"] progress').value), 0);
  await click('[data-claim="login"]');
  await waitFor(() => document.querySelector('.gold-balance strong').textContent === '35');
  assert.equal(await run(() => document.querySelector('.quest-badge')), null);
  // Advance only this isolated game and renderer to a future Monday on the first of a month.
  const future = new Date(new Date().getFullYear() + 1, 0, 1, 12);
  while (future.getDay() !== 1) future.setMonth(future.getMonth() + 1);
  const { mock } = require('node:test');
  mock.timers.enable({ apis: ['Date'], now: future.getTime() });
  await win.webContents.executeJavaScript(
    'window.Date = class extends Date { constructor(...args) { super(...(args.length ? args : [' +
      future.getTime() +
      '])) } }; void 0'
  );
  await waitFor(() => !!document.querySelector('[data-claim="login"]'));
  assert.equal(await run(() => document.querySelector('[data-quest="forage"] progress').value), 0);
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '35');
  await click('.quest-tabs [data-period="weekly"]');
  assert.equal(await run(() => document.querySelector('.quest-progress progress').value), 1);
  await click('.quest-tabs [data-period="monthly"]');
  assert.equal(await run(() => document.querySelector('.quest-progress progress').value), 0);
  await shot('reset');
  const visit = await post('visit', { locationId: 'aetherion' });
  await post('catch', { id: visit.encounters.aetherion[0].id });
  for (const id of ['feed', 'groom', 'pet']) {
    await win.loadURL(origin + '/?check=care#town/quests');
    await waitFor(() => !!document.querySelector('[data-quest=pet] a'));
    await click('[data-quest="' + id + '"] a');
    await waitFor(() => !!document.querySelector('#profile[open] .care-tabs'));
    assert.equal(await run(() => document.querySelector('[data-care][aria-pressed="true"]').dataset.care), id);
    await shot('route-' + id);
  }
  mock.timers.reset();
  console.log('Quest board passed with', rounds, 'rounds and a live calendar rollover');
  clearTimeout(deadline);
  app.exit(0);
})().catch(err => {
  console.error(err);
  app.exit(1);
});
