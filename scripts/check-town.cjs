// Focused layout inspection with muted audio and isolated saves.
const { app, BrowserWindow } = require('electron');
const { mkdtemp, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
app.commandLine.appendSwitch('mute-audio');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => app.exit(1), 90000);
(async () => {
  const directory = await mkdtemp(join(tmpdir(), 'gallorin-alignment-'));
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
  await go('town/store');
  assert.equal(await run(() => document.querySelectorAll('.store-buy:disabled').length), 9);
  await post('save-profile', { name: 'Keeper', about: 'i<3horses', avatarSeed: 11 });
  await post('current-gold', { gold: 300 });
  await win.loadURL(origin + '/?test=town#town/store');
  await waitFor(() => !!document.querySelector('.store-buy:enabled'));
  await run(() => document.querySelector('.store-buy').focus());
  await click('.store-buy');
  await waitFor(() => document.querySelector('.inventory-item-count')?.textContent === '6 owned');
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '210');
  await click('[data-id="apple-tree-seed"]');
  await go('town/garden');
  await click('[data-plot=""]');
  await click('[data-action="plant-apple-tree"]');
  await waitFor(() => document.querySelectorAll('[data-tree-status]').length === 2);
  assert.equal(await run(() => document.querySelectorAll('[data-stage="ripe"]').length), 1);
  for (const theme of ['default', 'pastel-rose']) {
    if (theme !== 'default') {
      await go('dev/appearance');
      await click('[data-action="apply-theme"][data-id="pastel-rose"]');
    }
    for (const [width, height] of [
      [1440, 960],
      [1024, 768],
      [800, 640]
    ]) {
      win.setContentSize(width, height);
      const key = theme + width;
      await go('town/store');
      assert.equal(await run(() => document.documentElement.dataset.theme), theme);
      assert.equal(await run(() => document.querySelectorAll('.store-buy').length), 9);
      assert.ok(
        await run(
          () =>
            document.documentElement.scrollWidth === innerWidth &&
            [...document.querySelectorAll('.inventory-card')].every(c => c.scrollWidth <= c.clientWidth)
        )
      );
      await shot(key);
      await run(() => document.querySelector('[data-id="soap"].store-buy').scrollIntoView({ block: 'center' }));
      await pause(200);
      assert.ok(
        await run(
          () =>
            document.querySelector('[data-id="soap"].store-buy').getBoundingClientRect().bottom <=
            document.querySelector('.music-player').getBoundingClientRect().top
        )
      );
      await shot(key + 'end');
      await go('dev/settings');
      await waitFor(() => !!document.querySelector('[name="appleTamingEnabled"]'));
      await run(() => document.querySelector('[name="appleTamingEnabled"]').scrollIntoView({ block: 'center' }));
      await shot(key + 'settings');
      await go('wilds/aetherion');
      await waitFor(() => !!document.querySelector('.horse-card-open'));
      await click('.horse-card-open');
      assert.ok(await run(() => !!document.querySelector('[data-method="apples"]:disabled')));
      await run(() => document.querySelector('[data-method="lasso"]').focus());
      assert.ok(
        await run(
          () =>
            [...document.querySelectorAll('.taming-choice')].length === 2 &&
            [...document.querySelectorAll('.taming-choice button')].every(
              b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().bottom < innerHeight
            )
        )
      );
      await shot(key + 'tame');
      await click('[data-action="close-profile"]');
      await go('town/garden');
      await shot(key + 'garden');
      assert.ok(
        await run(
          () =>
            document.documentElement.scrollWidth === innerWidth &&
            !!document.querySelector('[data-stage="seedling"]') &&
            [...document.querySelectorAll('[data-plot]')].every(b => b.scrollWidth <= b.clientWidth + 1)
        )
      );
    }
  }
  await click('[data-stage="seedling"]');
  await run(() => {
    window.originalNow = Date.now;
    Date.now = () => window.originalNow() + 450000;
  });
  await waitFor(() => !!document.querySelector('[data-stage="young"]'));
  await run(() => {
    Date.now = () => window.originalNow() + 900000;
  });
  await waitFor(() => !!document.querySelector('[data-action="harvest-apple-tree"]:enabled'));
  await run(() => {
    Date.now = window.originalNow;
  });
  await click('.orchard-dialog .icon-button');
  await go('town/store');
  await go('town/garden');
  await click('[data-plot="permanent"]');
  await click('[data-action="harvest-apple-tree"]');
  await waitFor(() => document.querySelector('.page-heading')?.textContent.includes('3 red apples owned'));
  await go('wilds/aetherion');
  await click('.horse-card-open');
  await click('[data-method="apples"]');
  await shot('apples');
  await click('[data-horse-cancel]');
  await click('[data-method="apples"]');
  await click('.catch-name-dialog [type="submit"]');
  await waitFor(() => !document.querySelector('#profile').open);
  await click('.horse-card-open');
  assert.ok(await run(() => !!document.querySelector('[data-method="apples"]:disabled')));
  await click('[data-method="lasso"]');
  assert.ok(await run(() => !document.querySelector('.catch-name-dialog [data-action="sell"]')));
  await click('.catch-name-dialog [type="submit"]');
  await waitFor(() => !document.querySelector('#profile').open);
  await go('stable/all');
  await click('.horse-card-open');
  await click('#profile [data-action="sell"]');
  assert.ok(await run(() => document.activeElement.dataset.action === 'cancel-sell'));
  await click('[data-action="confirm-sell"]');
  await waitFor(() => !document.querySelector('#profile').open);
  await go('wilds/aetherion');
  await click('.horse-card-open');
  assert.ok(await run(() => document.querySelector('.taming-choice').textContent.includes('5 owned')));
  await click('[data-action="close-profile"]');
  await go('dev/settings');
  await click('[name="lassoTamingEnabled"]');
  await click('[name="appleTamingEnabled"]');
  await click('#settings-form [type="submit"]');
  await go('wilds/aetherion');
  await click('.horse-card-open');
  await waitFor(() => !!document.querySelector('[data-method="free"]'));
  clearTimeout(deadline);
  app.exit(0);
})().catch(err => {
  console.error(err);
  app.exit(1);
});
