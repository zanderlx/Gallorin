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
  const directory = createRunDirectory('gallorin-care-');
  console.log('Diagnostics: ' + directory);
  app.setPath('userData', join(directory, 'browser'));
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  await app.whenReady();
  // Start midweek with three daily completions left, so Care can finish the weekly goal.
  const { GameStore } = await import(pathToFileURL(resolve(__dirname, '../src/store.js')).href);
  const store = await new GameStore(
    process.env.HORSE_DATA_DIR,
    require('../data/definitions/catalog.json'),
    require('../data/defaults/settings.json')
  ).init();
  await store.action('refresh-quests');
  // Two feed actions on different horses complete today's feeding goal.
  store.state.quests.daily.items.find(i => i.id === 'feed').target = 2;
  const goal = store.state.quests.weekly.items.find(i => i.id === 'dailies');
  goal.progress = goal.target - 3;
  await store.persist(store.state);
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
    await pause(220);
  };
  const click = async selector => {
    await win.webContents.executeJavaScript('document.querySelector(' + JSON.stringify(selector) + ').click()');
    await pause(220);
  };
  const shot = async name => {
    if (process.argv.includes('--no-screenshots')) return;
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
  const result = await post('visit', { locationId: 'aetherion' });
  for (const [i, h] of result.encounters.aetherion.entries()) {
    await post('catch', { id: h.id, name: ['Willow', 'Ash', 'Moss'][i] });
    await post('favorite', { id: h.id });
  }
  await post('current-gold', { gold: 1670 });
  await win.loadURL(origin + '/?check=care#stable/all');
  await waitFor(() => !!document.querySelector('.horse-card-open'));
  assert.equal(await run(() => document.documentElement.dataset.theme), 'default');
  const open = async () => {
    await click('.horse-card-open');
    if (!(await run(() => document.querySelector('.care-stage')?.offsetWidth > 0)))
      await click('[data-profile-tab="care"]');
  };
  await open();
  await shot('missing');
  await click('.care-tools a');
  for (const id of ['brush', 'hose', 'soap', 'luxury-brush', 'reinforced-hose', 'shampoo']) {
    await click('[data-product="' + id + '"]');
    await click('.shop-dialog [type="submit"]');
  }
  await click('[data-basket]');
  await click('.shop-dialog [type="submit"]');
  await post('developer-settings', { 'care.brushSpots': 4, 'care.washSpots': 3 });
  await win.loadURL(origin + '/?check=spots#stable/all');
  await waitFor(() => !!document.querySelector('.horse-card-open'));
  await open();
  const remaining = () => run(() => document.querySelectorAll('[data-spot]:not([hidden])').length);
  assert.equal(await remaining(), 4);
  await click('[data-wash="1"]');
  assert.equal(await remaining(), 3);
  const equip = async (family, id) => {
    await win.webContents.executeJavaScript(`{
      const select = document.querySelector('[data-equip="${family}"]');
      select.value = '${id}';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }`);
    await waitFor(
      () => !!document.activeElement.dataset.equip && !document.querySelector('[data-profile-panel="care"]').inert
    );
  };
  await equip('brush', 'luxury-brush');
  await equip('hose', 'reinforced-hose');
  await equip('soap', 'shampoo');
  await shot('custom-wash');
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '0');
  await post('developer-settings', { 'care.brushSpots': 9, 'care.washSpots': 9 });
  await win.loadURL(origin + '/?check=defaults#stable/all');
  await waitFor(() => !!document.querySelector('.horse-card-open'));
  await open();
  await click('[data-wash="1"]');
  const { width, height } = require('electron').screen.getPrimaryDisplay().workAreaSize;
  console.log(width, height);
  const sizes = [
    [800, 640],
    [1024, 768],
    [1280, 800],
    [1440, 960],
    [1920, 1080],
    [width, height]
  ];
  async function layouts(name) {
    for (const [w, h] of sizes) {
      win.setContentSize(w, h);
      await pause(140);
      await shot(name + w);
      assert.ok(
        await run(
          () =>
            [...document.querySelectorAll('.care-layout,.care-tools,.care-footer,.care-scene')].every(
              el => el.scrollWidth <= el.clientWidth + 1
            ) && document.querySelector('.care-footer').getBoundingClientRect().bottom <= innerHeight
        ),
        name + w
      );
    }
    win.setContentSize(1440, 960);
    await pause(200);
  }
  assert.ok(
    await run(
      () =>
        document.querySelector('[data-wash="0"] img').src.endsWith('/royal-brush.webp') &&
        document.querySelector('[data-wash="1"] img').src.endsWith('/reinforced-hose.webp')
    )
  );
  await layouts('wash');
  const stroke = async () => {
    const point = await run(() => {
      const b = document.querySelector('[data-spot]:not([hidden])').getBoundingClientRect();
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    });
    for (const type of ['mouseDown', 'mouseUp']) {
      win.webContents.sendInputEvent({ type, ...point, button: 'left', clickCount: 1 });
      await pause(45);
    }
  };
  await stroke();
  await click('[data-profile-tab="overview"]');
  await click('[data-profile-tab="care"]');
  assert.ok(await run(() => document.querySelector('[data-task]').textContent.includes('0 / 9')));
  for (const phase of ['Wet', 'Lather', 'Rinse', 'Brush']) {
    const art = phase === 'Brush' ? 'royal-brush' : phase === 'Lather' ? 'honey-soap' : 'reinforced-hose';
    assert.ok(
      (await run(() => document.querySelector('[data-spot]:not([hidden]) img').src)).endsWith('/' + art + '.webp')
    );
    for (let i = 0; i < 9; i++) {
      assert.equal(await run(() => document.querySelector('[data-task]').textContent), phase + ' · ' + i + ' / 9');
      assert.deepEqual(
        await run(() => [...document.querySelectorAll('.care-footer [aria-current="step"]')].map(el => el.textContent)),
        [phase]
      );
      assert.equal(await remaining(), 9 - i);
      assert.ok(
        await run(() => {
          const stage = document.querySelector('.care-stage');
          const image = stage.querySelector('[data-spot]:not([hidden]) img');
          const cursorPath = image.src.replace('.webp', '-cursor.png');
          return image.naturalWidth > 0 && getComputedStyle(stage).cursor.includes(cursorPath);
        })
      );
      await stroke();
    }
  }
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('+33'));
  await shot('washed');
  await click('[data-move="1"]');
  await click('[data-wash="0"]');
  await equip('brush', 'brush');
  assert.ok(
    await run(
      () =>
        document.querySelector('[data-spot]:not([hidden]) img').src.endsWith('/stable-brush.webp') &&
        document.querySelector('[data-wash="0"] img').src.endsWith('/stable-brush.webp')
    )
  );
  await run(() => document.querySelector('.care-stage').focus());
  for (let i = 0; i < 9; i++) {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Space' });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
    await pause(45);
  }
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('+10'));
  await shot('brushed');
  await click('[data-care="pet"]');
  await layouts('pet');
  const horsePoint = () =>
    run(() => {
      const b = document.querySelector('.pet-stage').getBoundingClientRect();
      return { x: Math.round(b.x + b.width * 0.65), y: Math.round(b.y + b.height * 0.8) };
    });
  const point = await horsePoint();
  const cursorAtHorse = () =>
    run(() => {
      const stage = document.querySelector('.pet-stage');
      const b = stage.getBoundingClientRect();
      return getComputedStyle(document.elementFromPoint(b.x + b.width * 0.65, b.y + b.height * 0.8)).cursor;
    });
  win.webContents.sendInputEvent({ type: 'mouseMove', ...point });
  await pause(80);
  assert.match(await cursorAtHorse(), /petting-hand\.svg/);
  win.webContents.sendInputEvent({ type: 'mouseDown', ...point, button: 'left', clickCount: 1 });
  const progress = () => run(() => document.querySelector('.care-tools progress').value);
  await pause(400);
  assert.match(await cursorAtHorse(), /petting-hand\.svg/);
  assert.equal(await progress(), 0);
  const move = i =>
    win.webContents.sendInputEvent({
      type: 'mouseMove',
      modifiers: ['leftButtonDown'],
      ...point,
      x: point.x + (i % 2 ? 18 : -18),
      button: 'left'
    });
  const background = await run(() => {
    const b = document.querySelector('.pet-stage').getBoundingClientRect();
    return { x: Math.round(b.x + b.width * 0.1), y: Math.round(b.y + b.height * 0.1) };
  });
  for (const offset of [0, 12, 0]) {
    win.webContents.sendInputEvent({
      type: 'mouseMove',
      modifiers: ['leftButtonDown'],
      x: background.x + offset,
      y: background.y,
      button: 'left'
    });
    await pause(50);
  }
  assert.equal(await progress(), 0, 'Dragging across the stable must not count as petting');
  for (let i = 0; i < 18; i++) {
    move(i);
    await pause(50);
  }
  win.webContents.sendInputEvent({ type: 'mouseUp', ...point, button: 'left', clickCount: 1 });
  await pause(80);
  assert.match(await cursorAtHorse(), /petting-hand\.svg/);
  await shot('stroking');
  const partial = await progress();
  assert.ok(partial > 0 && partial < 1);
  move(0);
  await pause(350);
  assert.equal(await progress(), partial);
  const petUntil = async message => {
    const center = await horsePoint();
    win.webContents.sendInputEvent({ type: 'mouseDown', ...center, button: 'left', clickCount: 1 });
    for (let i = 0; i < 120; i++) {
      win.webContents.sendInputEvent({
        type: 'mouseMove',
        ...center,
        x: center.x + (i % 2 ? 8 : -8),
        modifiers: ['leftButtonDown']
      });
      await pause(60);
      if ((await run(() => document.querySelector('.care-footer').textContent)).includes(message)) break;
    }
    win.webContents.sendInputEvent({ type: 'mouseUp', ...center, button: 'left', clickCount: 1 });
  };
  await petUntil('+5');
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('+5'));
  await run(() => document.querySelector('.pet-stage').focus());
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Space' });
  await pause(450);
  assert.equal(await progress(), 0);
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
  await petUntil('Petted');
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('Petted'));
  assert.ok(await run(() => document.querySelector('.care-bond').textContent.includes('15 / 125')));
  await shot('petted');
  await click('[data-care="feed"]');
  await shot('empty');
  await click('.care-tools a[href="#town/garden"]');
  // The feeding checks below use a stack of three common apples from the local test server.
  const random = Math.random;
  try {
    Math.random = () => 0;
    await click('[data-action="harvest-all"]');
  } finally {
    Math.random = random;
  }
  await go('inventory/food');
  await shot('harvest');
  await go('stable/all');
  await open();
  await click('[data-care="feed"]');
  await layouts('feed');
  await click('[data-treat="apple"]');
  assert.ok(await run(() => getComputedStyle(document.querySelector('.care-stage')).cursor.includes('data:image/png')));
  await shot('offer');
  const muzzle = await run(() => {
    const b = document.querySelector('.muzzle').getBoundingClientRect();
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  });
  for (const type of ['mouseDown', 'mouseUp'])
    win.webContents.sendInputEvent({ type, ...muzzle, button: 'left', clickCount: 1 });
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('+5'));
  await shot('fed');
  assert.ok(await run(() => document.querySelector('[data-treat=apple]').textContent.includes('×2')));
  await go('inventory/food');
  await shot('remaining');
  // Force a single carrot board only during the draw. Earn the treat through a real chain.
  await go('activities/foraging');
  await run(() => {
    const random = Math.random;
    try {
      Math.random = () => 0;
      document.querySelector('[data-foraging-start]').click();
    } finally {
      Math.random = random;
    }
  });
  await waitFor(() => document.querySelector('#foraging-status').textContent.includes('Find a matching'));
  const chain = await run(() =>
    [0, 1, 2, 3, 7, 6, 5, 4, 8, 9].map(i => {
      const b = document.querySelector('[data-cell="' + i + '"]').getBoundingClientRect();
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    })
  );
  for (const [i, p] of chain.entries()) {
    win.webContents.sendInputEvent({ type: i ? 'mouseMove' : 'mouseDown', ...p, button: 'left', clickCount: 1 });
    await pause(65);
  }
  win.webContents.sendInputEvent({ type: 'mouseUp', ...chain.at(-1), button: 'left', clickCount: 1 });
  await waitFor(() => document.querySelector('[data-foraging-count="carrot"]')?.textContent === '10');
  await waitFor(() => document.querySelector('#foraging-status').textContent.includes('Find a matching'));
  await click('[data-foraging-finish]');
  await waitFor(() => document.querySelector('[data-foraging-start]').textContent === 'Play Again');
  await go('stable/all');
  await open();
  await click('[data-care="feed"]');
  await click('[data-move="1"]');
  const points = await run(() =>
    ['[data-treat="carrot"]', '.muzzle'].map(sel => {
      const b = document.querySelector(sel).getBoundingClientRect();
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    })
  );
  for (const [i, type] of ['mouseDown', 'mouseMove', 'mouseUp'].entries()) {
    win.webContents.sendInputEvent({
      type,
      ...points[i ? 1 : 0],
      button: 'left',
      modifiers: ['leftButtonDown'],
      clickCount: 1
    });
    await pause(90);
  }
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('+5'));
  assert.ok(
    await run(
      () =>
        !document.querySelector('[data-treat="carrot"]') &&
        document.querySelector('[data-treat="apple"]').textContent.includes('×2')
    )
  );
  await go('inventory/gear');
  await shot('gear');
  assert.ok(await run(() => document.querySelector('progress[aria-label="Durability of Honey Soap"]')?.value === 9));
  await go('town/quests');
  await shot('care-quests');
  assert.equal(await run(() => document.querySelectorAll('[data-claim]').length >= 4), true);
  for (const id of ['feed', 'groom', 'pet']) await click('[data-claim="' + id + '"]');
  await click('.quest-tabs [data-period=weekly]');
  await waitFor(() => !!document.querySelector('[data-claim=dailies]'));
  await click('[data-claim=dailies]');
  await win.loadURL(origin + '/?check=claimed#town/quests');
  await waitFor(() => document.querySelectorAll('.quest-paid').length === 3);
  assert.equal(await run(() => document.querySelector('.gold-balance strong').textContent), '16');
  // Confirm a saved setting changes play in the alternate artwork and reduced-motion modes.
  await go('dev/settings');
  await click('[data-category="Horse Care"]');
  await click('[data-tab="Petting"]');
  const save = async () => {
    await click('#developer-form [type="submit"]');
    await waitFor(() => document.querySelector('.dev-saved').textContent === 'Saved');
  };
  await run(() => {
    const field = document.querySelector('[name="petSeconds"]');
    field.value = '1';
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await save();
  await shot('settings');
  await post('horse-artwork-preference', { providedHorseArtwork: false });
  win.webContents.debugger.attach('1.3');
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
  });
  await win.loadURL(origin + '/?check=custom#stable/care/pet');
  await waitFor(() => !!document.querySelector('.pet-stage [data-horse-model="layered"]'));
  assert.ok(await run(() => document.querySelector('[data-task]').textContent.endsWith('/ 1 s')));
  await shot('custom');
  await petUntil('+5');
  await waitFor(() => document.querySelector('.care-footer').textContent.includes('+5'));
  await go('dev/settings');
  await click('[data-category="Horse Care"]');
  await click('[data-tab="Petting"]');
  await click('[data-field="care.petSeconds"] [data-restore]');
  await save();
  await win.loadURL(origin + '/?check=default#stable/care/pet');
  await waitFor(() => document.querySelector('[data-task]')?.textContent.endsWith('/ 5 s'));
  await shot('restored');
  win.webContents.debugger.detach();
  console.log('Horse care passed');
  clearTimeout(deadline);
  app.exit(0);
})().catch(err => {
  console.error(err);
  app.exit(1);
});
