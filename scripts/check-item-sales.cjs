const { app, BrowserWindow } = require('electron');
const { readFile, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
app.commandLine.appendSwitch('mute-audio');
app.disableHardwareAcceleration();
const deadline = setTimeout(() => app.exit(1), 60000);
(async () => {
  const directory = createRunDirectory('gallorin-economy-ui-');
  app.setPath('userData', join(directory, 'browser'));
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  const load = path => import(pathToFileURL(resolve(__dirname, '..', path)).href);
  const { GameStore } = await load('src/store.js');
  const catalog = JSON.parse(await readFile(resolve(__dirname, '../data/definitions/catalog.json')));
  const defaults = JSON.parse(await readFile(resolve(__dirname, '../data/defaults/settings.json')));
  const store = await new GameStore(process.env.HORSE_DATA_DIR, catalog, defaults).init();
  store.state.settings.developerSettingsVisible = true;
  store.state.inventory = [
    { id: 'apple', name: 'Red Apples', type: 'food', rarity: 'common', count: 10 },
    { id: 'green-apple', name: 'Green Apples', type: 'food', rarity: 'rare', count: 8 },
    { id: 'pink-apple', name: 'Pink Apples', type: 'food', rarity: 'epic', count: 4 }
  ];
  store.state.transactions = Array.from({ length: 23 }, (_, i) => ({
    id: String(i),
    type: 'Food sold',
    itemName: 'Red Apples',
    count: 1,
    amount: 1,
    at: new Date(2026, 0, i + 1).toISOString()
  }));
  await store.persist(store.state);
  await app.whenReady();
  const backend = await load('server.js'),
    origin = await backend.serverReady;
  const win = new BrowserWindow({
    show: false,
    width: 1440,
    height: 1050,
    webPreferences: { offscreen: true, backgroundThrottling: false }
  });
  win.webContents.setAudioMuted(true);
  const run = fn => win.webContents.executeJavaScript('(' + fn.toString() + ')()');
  const wait = async fn => {
    for (let i = 0; i < 150; i++) {
      if (await run(fn)) return;
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    throw Error('Timed out: ' + fn.toString());
  };
  const state = async () => (await (await fetch(origin + '/api/state')).json()).state;
  await win.loadURL(origin + '/#inventory/food');
  await wait(() => !!document.querySelector('#inventory-sort'));
  assert.equal(await run(() => document.querySelector('#inventory-sort').value), 'type');
  await run(() => {
    const filter = document.querySelector('#inventory-type');
    filter.value = 'apple';
    filter.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.equal(await run(() => document.querySelectorAll('[data-food-sell]').length), 0);
  await run(() => {
    location.hash = 'dev/economy';
  });
  await wait(() => !!document.querySelector('#developer-form'));
  const click = selector =>
    win.webContents.executeJavaScript('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const edit = async (selector, value) =>
    win.webContents.executeJavaScript(
      '(()=>{const input=document.querySelector(' +
        JSON.stringify(selector) +
        ');input.value=' +
        JSON.stringify(value) +
        ';input.dispatchEvent(new Event("input",{bubbles:true}))})()'
    );
  const snap = async name => {
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.ok(
      await run(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.dev-scroll').scrollWidth <= document.querySelector('.dev-scroll').clientWidth + 1
      )
    );
    await writeFile(
      join(directory, name + '.png'),
      (await win.webContents.capturePage()).resize({ width: 840 }).toPNG()
    );
  };
  const save = async () => {
    await click('#developer-form [type=submit]');
    await wait(() => document.querySelector('#developer-form footer').hidden);
  };
  console.log(directory);
  win.webContents.debugger.attach('1.3');
  for (const motion of ['no-preference', 'reduce']) {
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: motion }]
    });
    for (const tab of ['Horse Sales', 'Item Sales', 'Sale History']) {
      await click('[data-tab="' + tab + '"]');
      assert.equal(await run(() => document.querySelector('[data-panel]:not([hidden])').dataset.panel), tab);
    }
  }
  win.webContents.debugger.detach();
  assert.equal(await run(() => document.querySelectorAll('#economy-history tbody tr').length), 10);
  await click('#economy-history [data-history-page="2"]');
  assert.match(await run(() => document.querySelector('#economy-history [role=status]').textContent), /Page 2 of 3/);
  await click('[data-tab="Item Sales"]');
  await edit('[name=rare]', '9');
  await click('[data-tab="Horse Sales"]');
  await click('[aria-label="Increase Base Horse Price"]');
  assert.equal(await run(() => document.querySelector('[name=sellingPrice]').value), '51');
  assert.ok(await run(() => document.querySelector('[data-restore=sellingPrice]').offsetWidth > 0));
  await click('[data-restore=sellingPrice]');
  assert.equal(await run(() => document.querySelector('[name=sellingPrice]').value), '50');
  await edit('[name=sellingPrice]', '60');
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
    await snap('economy-' + w);
    assert.ok(
      await run(
        () =>
          document.querySelector('#developer-form footer').getBoundingClientRect().bottom <=
          innerHeight -
            parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--music-player-height') || '0')
      )
    );
  }
  await save();
  assert.equal((await state()).settings.itemSalePrices.rare, 9);
  assert.equal((await state()).settings.sellingPrice, 60);
  assert.equal((await state()).gold, 0);
  win.setContentSize(1440, 960);
  await edit('.dev-search input', 'cooldown');
  await snap('results');
  await click('.dev-scope span');
  assert.equal(await run(() => document.querySelector('.dev-scope input').checked), false);
  await click('.dev-scope input');
  assert.equal(await run(() => document.querySelectorAll('[data-jump]').length), 0);
  await click('.dev-scope input');
  await click('[data-jump="searchCooldownSeconds"]');
  assert.equal(await run(() => document.activeElement.name), 'searchCooldownSeconds');
  await edit('[name=searchCooldownSeconds]', '0');
  await click('[data-category=Garden]');
  await click('#developer-form [type=submit]');
  assert.equal(await run(() => document.activeElement.name), 'searchCooldownSeconds');
  await edit('[name=searchCooldownSeconds]', '25');
  await click('[data-category=Garden]');
  await click('[data-tab="Items per Harvest"]');
  await edit('[name=yield-carrot]', '7');
  await save();
  await win.loadURL(origin + '/?reload#dev/settings');
  await wait(() => !!document.querySelector('#developer-form'));
  await click('[data-category=Modified]');
  await snap('modified');
  assert.equal(await run(() => document.querySelectorAll('[data-jump]').length), 4);
  await click('.dev-results [data-restore="sellingPrice"]');
  await click('[data-category=Economy]');
  await click('[data-bulk]');
  await click('.dev-workspace dialog .primary');
  await save();
  assert.equal((await state()).settings.sellingPrice, 50);
  assert.equal((await state()).settings.itemSalePrices.rare, 15);
  assert.equal((await state()).settings.town['yield-carrot'], 7);
  await click('[data-category=Modified]');
  await click('[data-bulk]');
  await click('.dev-workspace dialog .secondary');
  assert.equal(await run(() => document.querySelectorAll('[data-jump]').length), 2);
  await click('[data-bulk]');
  await click('.dev-workspace dialog .primary');
  await save();
  assert.equal(await run(() => document.querySelectorAll('[data-jump]').length), 0);
  assert.equal((await state()).settings.searchCooldownSeconds, 90);
  await click('[data-category=Encounters]');
  assert.ok(
    await run(
      () => document.querySelector('#developer-form').offsetHeight < document.querySelector('.dev-layout').offsetHeight
    )
  );
  const cooldown = '[name=searchCooldownEnabled]';
  const enabled = () => run(() => document.querySelector('[name=searchCooldownEnabled]').checked);
  for (const target of ['.setting-row', 'strong', 'small', '.dev-meta']) {
    await click('[data-field=searchCooldownEnabled] ' + target);
    assert.equal(await enabled(), true);
  }
  await click(cooldown);
  assert.equal(await enabled(), false);
  await save();
  await win.loadURL(origin + '/?toggle#dev/settings');
  await wait(() => !!document.querySelector('#developer-form'));
  assert.equal(await enabled(), false);
  await click('[data-restore=searchCooldownEnabled]');
  await save();
  assert.equal((await state()).settings.searchCooldownEnabled, true);
  await click('[data-category=Economy]');
  await click('[data-tab="Item Sales"]');
  await new Promise(resolve => setTimeout(resolve, 400));
  await writeFile(join(directory, 'item-settings.png'), (await win.webContents.capturePage()).toPNG());
  win.setContentSize(800, 640);
  await click('[data-category=Stables]');
  await snap('compact-stables');
  await click('[name=ignoreStableLimit]');
  await run(() => (location.hash = 'dev/saves'));
  await wait(() => !!document.querySelector('.dev-workspace dialog[open]'));
  await click('.dev-workspace dialog .secondary');
  await click('#developer-form [type=reset]');
  await click('[data-category=Economy]');
  await click('[data-tab="Item Sales"]');
  win.setSize(640, 1000);
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
  await writeFile(join(directory, 'economy-narrow.png'), (await win.webContents.capturePage()).toPNG());
  win.destroy();
  await backend.closeGameServer();
  clearTimeout(deadline);
  console.log(
    'Inventory cards, default sorting, economy settings, search, draft edits, restores and pagination passed. Diagnostics: ' +
      directory
  );
  app.exit(0);
})().catch(error => {
  console.error(error);
  app.exit(1);
});
