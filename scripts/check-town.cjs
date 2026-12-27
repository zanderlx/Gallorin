const { visualThemes, applyVisualTheme } = require('./visual-themes.cjs');
// Focused layout inspection with muted audio and isolated saves.
const { app, BrowserWindow } = require('electron');
const { writeFile } = require('node:fs/promises');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
app.commandLine.appendSwitch('mute-audio');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => app.exit(1), 120000);
(async () => {
  const directory = createRunDirectory('gallorin-alignment-');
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
  await click('[data-product="lasso"]');
  assert.ok(await run(() => document.querySelector('.shop-dialog [type="submit"]').disabled));
  await click('[data-dismiss]');
  await click('[data-counter="sell"]');
  assert.ok(await run(() => !!document.querySelector('.shop-empty')));
  await post('save-profile', { name: 'Keeper', about: 'i<3horses', avatarSeed: 11 });
  await post('current-gold', { gold: 1120 });
  await win.loadURL(origin + '/?test=town#town/store');
  await waitFor(() => !!document.querySelector('[data-product]'));
  for (const id of ['lasso', 'apple-tree-seed', 'brush']) {
    await click('[data-product="' + id + '"]');
    await click('.shop-dialog [type="submit"]');
  }
  await click('[data-basket]');
  assert.ok(
    await run(() => {
      const lines = [...document.querySelectorAll('.basket-line [data-edit]')];
      return (
        lines.length === 3 &&
        lines.every(line => {
          const image = line.querySelector('img');
          const product = document.querySelector('[data-product="' + line.dataset.edit + '"] img');
          return image?.naturalWidth > 0 && image.src === product.src;
        })
      );
    })
  );
  await click('[data-remove="brush"]');
  await shot('basket');
  await click('.shop-dialog [type="submit"]');
  await waitFor(() => document.querySelector('.gold-balance strong').textContent === '460');
  assert.ok(await run(() => document.querySelector('[data-product="lasso"]').textContent.includes('6 owned')));
  await go('town/garden');
  await click('[data-plot=""]');
  await shot('seed-picker');
  await click('[data-action="plant-seed"][data-id="apple-tree-seed"]');
  await waitFor(() => document.querySelectorAll('[data-tree-status]').length === 2);
  assert.equal(await run(() => document.querySelectorAll('[data-stage="ripe"]').length), 1);
  await click('[data-lock="next"]');
  assert.ok(await run(() => document.activeElement.hasAttribute('data-back')));
  await click('[data-action="buy-plot"]');
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '60');
  await click('[data-lock="next"]');
  assert.ok(await run(() => document.querySelector('[data-action="buy-plot"]').disabled));
  await click('[data-back]');
  await post('current-gold', { gold: 2080 });
  for (const plot of [4, 5]) await post('buy-plot', { plot });
  await post('buy-item', { id: 'flower-seed' });
  const ids = ['carrot-seed', 'flower-seed', 'peach-tree-seed', 'berry-bush-seed'];
  await post('checkout', { items: ids.map(id => ({ id, count: 1 })) });
  await win.loadURL(origin + '/?test=seeds#town/garden');
  await waitFor(() => !!document.querySelector('[data-plot=""]'));
  for (const id of ids) {
    await click('[data-plot=""]');
    await click('[data-action="plant-seed"][data-id="' + id + '"]');
  }
  await waitFor(() => document.querySelectorAll('[data-stage]').length === 6);
  assert.equal(await run(() => document.querySelectorAll('[data-plot]').length), 10);
  await click('[data-plot="permanent"]');
  assert.equal(await run(() => document.querySelectorAll('[data-replace],[data-clear]').length), 0);
  await click('.orchard-dialog .icon-button');
  await click('[data-slot="1"]');
  await click('[data-clear]');
  assert.ok(await run(() => document.activeElement.hasAttribute('data-back')));
  await click('[data-back]');
  await click('[data-replace]');
  await click('[data-select-seed][data-id="flower-seed"]');
  await shot('confirm-replacement');
  await click('[data-action="replace-plant"]');
  await waitFor(() => !!document.querySelector('[data-slot="1"] [data-crop="flower"]'));
  await click('[data-slot="1"]');
  await click('[data-clear]');
  await click('[data-action="clear-plot"]');
  await waitFor(() => !!document.querySelector('[data-slot="1"][data-plot=""]'));
  const themes = await visualThemes();
  for (const theme of themes) {
    if (theme !== 'default') {
      await go('dev/appearance');
      await applyVisualTheme(win, theme);
    }
    await go('town/garden');
    for (const [width, height] of [
      [1280, 860],
      [2560, 1440]
    ]) {
      win.setContentSize(width, height);
      await shot(theme + width + 'garden');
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
      assert.equal(await run(() => document.querySelectorAll('[data-product]').length), 19);
      assert.ok(
        await run(
          () =>
            document.documentElement.scrollWidth === innerWidth &&
            [...document.querySelectorAll('[data-product]')].every(b => b.scrollWidth <= b.clientWidth + 1)
        )
      );
      await shot(key);
      await run(() => document.querySelector('[data-product="berry-bush-seed"]').scrollIntoView({ block: 'center' }));
      await pause(200);
      assert.ok(
        await run(
          () =>
            document.querySelector('[data-product="berry-bush-seed"]').getBoundingClientRect().bottom <=
            document.querySelector('.music-player').getBoundingClientRect().top
        )
      );
      await click('[data-product="berry-bush-seed"]');
      await shot(key + 'detail');
      await click('[data-dismiss]');
      await go('dev/settings');
      await click('[data-category=Taming]');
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
  const plotPositions = () =>
    [...document.querySelectorAll('.plot-sign')].map(sign => sign.offsetTop + sign.offsetParent.offsetTop);
  const initialPositions = await run(plotPositions);
  assert.equal(new Set(initialPositions).size, 2);
  assert.equal(initialPositions.filter(top => top === initialPositions[0]).length, 5);
  await click('[data-stage="seedling"]');
  await run(() => {
    window.originalNow = Date.now;
    Date.now = () => window.originalNow() + 450000;
  });
  await waitFor(() => !!document.querySelector('[data-stage="young"]'));
  await run(() => {
    Date.now = () => window.originalNow() + 900000;
  });
  await waitFor(() => !!document.querySelector('[data-action="harvest-plot"]:enabled'));
  await click('.orchard-dialog .icon-button');
  assert.deepEqual(await run(plotPositions), initialPositions);
  await shot('ripe');
  await run(() => document.querySelector('[data-action="harvest-all"]').scrollIntoView({ block: 'center' }));
  await shot('ripe-bottom');
  assert.ok(
    await run(
      () =>
        document.querySelector('[data-action="harvest-all"]').getBoundingClientRect().bottom <=
        document.querySelector('.music-player').getBoundingClientRect().top
    )
  );
  await run(() => {
    Date.now = window.originalNow;
  });
  await go('town/store');
  await go('town/garden');
  await click('[data-plot="permanent"]');
  await click('[data-action="harvest-plot"]');
  await waitFor(() => document.querySelector('[data-action="harvest-all"]')?.disabled);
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
  await click('.catch-name-dialog [data-action="sell"]');
  assert.ok(await run(() => document.activeElement.dataset.action === 'cancel-sell'));
  await click('[data-action="cancel-sell"]');
  assert.ok(await run(() => document.querySelector('.catch-name-dialog').open));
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
  await click('[data-category=Taming]');
  await click('[name="lassoTamingEnabled"]');
  await click('[name="appleTamingEnabled"]');
  await click('#developer-form [type="submit"]');
  await go('wilds/aetherion');
  await click('.horse-card-open');
  await waitFor(() => !!document.querySelector('[data-method="free"]'));
  await click('[data-method="free"]');
  await click('.catch-name-dialog [data-action="sell"]');
  await click('[data-action="confirm-sell"]');
  await waitFor(() => !document.querySelector('#profile').open);
  await post('forage', { food: 'apple', count: 40 });
  await win.loadURL(origin + '/?test=sales#town/store');
  await waitFor(() => !!document.querySelector('[data-counter="sell"]'));
  await click('[data-counter="sell"]');
  await click('[data-product="apple"]');
  await click('[data-max]');
  await click('.shop-dialog [type="submit"]');
  await waitFor(
    () => !document.querySelector('[data-product="apple"]') && !document.querySelector('.shop-dialog').open
  );
  await post('current-gold', { gold: 10650 });
  for (let plot = 6; plot < 12; plot++) await post('buy-plot', { plot });
  await win.loadURL(origin + '/?test=plots#town/garden');
  await waitFor(() => !!document.querySelector('[data-turn="1"]'));
  await click('[data-turn="1"]');
  assert.equal(await run(() => document.querySelector('[data-lock="next"]').dataset.slot), '12');
  assert.equal(await run(() => document.querySelectorAll('[data-lock="later"]').length), 7);
  await click('[data-turn="-1"]');
  assert.ok(await run(() => !!document.querySelector('[data-plot="permanent"]')));
  clearTimeout(deadline);
  app.exit(0);
})().catch(err => {
  console.error(err);
  app.exit(1);
});
