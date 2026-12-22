const { visualThemes } = require('./visual-themes.cjs');
// Muted Electron integration checks. All saves, browser storage and diagnostics are isolated.
const { app, BrowserWindow } = require('electron');
const { writeFile } = require('node:fs/promises');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
app.commandLine.appendSwitch('mute-audio');
if (process.argv.includes('--reduced-motion')) app.commandLine.appendSwitch('force-prefers-reduced-motion');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => app.exit(1), 60000);
(async () => {
  const directory = createRunDirectory('gallorin-foraging-ui-');
  console.log('Diagnostics: ' + directory);
  app.setPath('userData', join(directory, 'browser'));
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  await app.whenReady();
  const backend = await import(pathToFileURL(resolve(__dirname, '../server.js')).href);
  const origin = await backend.serverReady;
  const win = new BrowserWindow({
    show: false,
    width: 1280,
    height: 1000,
    webPreferences: { backgroundThrottling: false, offscreen: true }
  });
  win.webContents.setAudioMuted(true);
  const run = fn => win.webContents.executeJavaScript('(' + fn.toString() + ')()');
  const wait = async fn => {
    for (let i = 0; i < 200; i++) {
      if (await run(fn)) return;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    throw Error('Timed out: ' + fn.toString());
  };
  await win.loadURL(origin + '/#activities/foraging');
  await wait(() => document.querySelector('.foraging-dialog') && !document.querySelector('.foraging-dialog').hidden);
  assert.equal(await run(() => document.querySelectorAll('.foraging-tile').length), 0);
  assert.equal(await run(() => document.querySelector('.foraging-dashboard').classList.contains('is-pending')), true);
  assert.equal(await run(() => document.querySelectorAll('[data-foraging-count]').length), 0);
  assert.equal(await run(() => document.querySelectorAll('.foraging-board .foraging-dialog ol li').length), 3);
  await new Promise(resolve => setTimeout(resolve, 150));
  await writeFile(join(directory, 'foraging-rules.png'), (await win.webContents.capturePage()).toPNG());
  await run(() => {
    if (document.querySelector('#sidebar').inert) document.querySelector('.mobile-menu').click();
  });
  assert.equal(await run(() => document.querySelector('#sidebar').inert), false);
  await run(() => document.querySelector('#sidebar a[href="#stable/all"]').click());
  await wait(() => location.hash === '#stable/all' && !document.querySelector('.foraging'));
  await run(() => {
    location.hash = 'activities/foraging';
  });
  await wait(() => !!document.querySelector('[data-foraging-start]'));

  await wait(() => document.querySelector('[data-song]').textContent === 'Foraging 1');
  await run(async () => {
    const { assignments } = await (await fetch('/api/music')).json();
    window.forageSounds = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const event = Object.keys(assignments).find(
        key => key.startsWith('effect/foraging-') && this.src.endsWith('/' + assignments[key][0])
      );
      if (event) window.forageSounds.push(event);
      return play.call(this);
    };
  });
  const initialBoard = await run(() => {
    const rect = document.querySelector('.foraging-board').getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  await run(() => {
    const random = Math.random;
    // Four shuffle calls, then the grid fills down each column. Give row one a ten-food trail.
    let draw = -4;
    Math.random = () => (draw++ % 10 === 0 ? 0.99 : random());
    try {
      document.querySelector('[data-foraging-start]').click();
    } finally {
      Math.random = random;
    }
  });
  await wait(() => document.querySelectorAll('.foraging-tile').length === 100);
  const startedBoard = await run(() => {
    const rect = document.querySelector('.foraging-board').getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  assert.deepEqual(startedBoard, initialBoard);

  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.equal(await run(() => document.querySelectorAll('.foraging-dashboard > div').length), 4);
  assert.equal(await run(() => document.querySelector('.foraging-dashboard').classList.contains('is-pending')), false);
  assert.ok(await run(() => Number(document.querySelector('.foraging-timer').getAttribute('aria-valuenow')) <= 60));
  assert.ok(
    await run(() => {
      const scene = document.querySelector('.foraging-scene').getBoundingClientRect();
      const board = document.querySelector('.foraging-board').getBoundingClientRect();
      const timer = document.querySelector('.foraging-timer').getBoundingClientRect();
      return (
        Math.abs(board.x - scene.x - scene.width * 0.245) < 1 &&
        Math.abs(board.y - scene.y - scene.height * 0.23) < 1 &&
        Math.abs(board.width - scene.width * 0.509) < 1 &&
        Math.abs(timer.x - scene.x - scene.width * 0.202) < 1 &&
        Math.abs(timer.height - scene.height * 0.352) < 1
      );
    })
  );

  assert.equal(
    await run(() => document.querySelector('[data-group="Wilds"]').nextElementSibling.dataset.group),
    'Activities'
  );
  async function escape() {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  await escape();
  assert.equal(await run(() => document.activeElement.textContent), 'Resume');
  const frozen = await run(() => document.querySelector('.foraging-timer-fill').style.clipPath);
  await writeFile(join(directory, 'paused.png'), (await win.webContents.capturePage()).toPNG());
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(await run(() => document.querySelector('.foraging-timer-fill').style.clipPath), frozen);
  await escape();
  assert.equal(await run(() => document.querySelector('.foraging-dialog').hidden), true);
  // Restore Original last so later gameplay checks use the normal palette.
  const themes = await visualThemes();
  async function checkLayouts(check, extraSizes = []) {
    for (const theme of [...themes].reverse()) {
      await win.webContents.executeJavaScript(`(async () => {
      const { defaultThemes } = await import('/definitions.js');
      const { applyWebsiteTheme } = await import('/library-editor.js');
      applyWebsiteTheme({ siteThemes: defaultThemes }, { settings: { websiteTheme: '${theme}' } });
    })()`);
      assert.equal(await run(() => document.documentElement.dataset.theme), theme);
      for (const [width, height] of [[800, 640], ...extraSizes, [1024, 768], [1440, 960]]) {
        win.setContentSize(width, height);
        await new Promise(resolve => setTimeout(resolve, 350));
        await check(theme, width);
      }
    }
  }
  await checkLayouts(async (theme, width) => {
    assert.ok(
      await run(() => {
        const outer = document.querySelector('.foraging-timer').getBoundingClientRect();
        const fill = document.querySelector('.foraging-timer-fill').getBoundingClientRect();
        return (
          fill.left > outer.left &&
          fill.right < outer.right &&
          fill.top > outer.top &&
          fill.bottom < outer.bottom &&
          fill.width > 0
        );
      })
    );
    await writeFile(join(directory, `${theme}-${width}.png`), (await win.webContents.capturePage()).toPNG());
  });
  for (const [width, height] of [
    [1600, 1200],
    [1100, 800],
    [760, 700],
    [420, 900]
  ]) {
    win.setSize(width, height);
    await new Promise(resolve => setTimeout(resolve, 100));
    const metrics = await run(() => {
      const scene = document.querySelector('.foraging-scene').getBoundingClientRect();
      const area = document.querySelector('.foraging').getBoundingClientRect();
      const player = document.querySelector('.music-player').getBoundingClientRect();
      return {
        width: scene.width,
        fits: scene.left >= 0 && scene.right <= innerWidth && scene.top >= area.top && scene.bottom <= player.top + 1,
        collapsed: document.querySelector('#sidebar').inert,
        expectedCollapsed: innerWidth <= 900 || document.body.classList.contains('foraging-nav-collapsed')
      };
    });
    assert.ok(metrics.fits, JSON.stringify({ width, height, metrics }));
    assert.equal(metrics.collapsed, metrics.expectedCollapsed);
    if (metrics.collapsed) {
      await run(() => document.querySelector('.mobile-menu').click());
      assert.equal(await run(() => document.querySelector('#sidebar').inert), false);
      await run(() => document.querySelector('.scrim').click());
      assert.equal(await run(() => document.querySelector('#sidebar').inert), true);
    }
    await new Promise(resolve => setTimeout(resolve, 350));
    await writeFile(join(directory, `foraging-responsive-${width}.png`), (await win.webContents.capturePage()).toPNG());
  }
  win.setSize(1280, 1000);
  await new Promise(resolve => setTimeout(resolve, 100));
  const row = await run(() =>
    [...document.querySelectorAll('.foraging-tile')].slice(0, 10).map(tile => {
      const rect = tile.getBoundingClientRect();
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    })
  );
  const input = async (type, point) => {
    win.webContents.sendInputEvent({ type, ...point, button: 'left', clickCount: 1 });
    await new Promise(resolve => setTimeout(resolve, 40));
  };
  await input('mouseDown', row[0]);
  await input('mouseMove', row[1]);
  assert.equal(await run(() => document.querySelectorAll('.is-selected').length), 2);
  await input('mouseMove', row[0]);
  assert.equal(await run(() => document.querySelectorAll('.is-selected').length), 1);
  await input('mouseUp', row[0]);
  assert.equal(
    await run(() =>
      [...document.querySelectorAll('[data-foraging-count]')].reduce((sum, el) => sum + Number(el.textContent), 0)
    ),
    0
  );
  await input('mouseDown', row[0]);
  await input('mouseMove', row[1]);
  for (const point of row.slice(2)) await input('mouseMove', point);
  await input('mouseUp', row[9]);
  await wait(() => [...document.querySelectorAll('[data-foraging-count]')].some(el => el.textContent === '10'));
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.equal(await run(() => document.querySelector('.foraging-bonus')), null);
  await writeFile(join(directory, 'foraging-wide.png'), (await win.webContents.capturePage()).toPNG());
  const savedRounds = () =>
    run(async () => {
      const { state } = await (await fetch('/api/state')).json();
      return { inventory: state.inventory, receipts: state.foragingReceipts };
    });
  const beforeCompletion = await savedRounds();
  const boardState = () =>
    run(() => ({
      foods: [...document.querySelectorAll('.foraging-tile')].map(tile => tile.dataset.food),
      timer: document.querySelector('.foraging-timer-fill').style.clipPath,
      counts: [...document.querySelectorAll('[data-foraging-count]')].map(count => count.textContent)
    }));
  await escape();
  const pausedBoard = await boardState();
  await run(() => {
    location.hash = 'stable/all';
  });
  await wait(
    () => !!document.querySelector('.foraging-dialog.is-away') && !!document.querySelector('#collection-grid')
  );
  await escape();
  assert.equal(await run(() => document.querySelector('[data-foraging-start]').textContent), 'Resume');
  await run(() => {
    location.hash = 'inventory/food';
  });
  await wait(() => !!document.querySelector('.inventory-tabs'));
  await checkLayouts(
    async (theme, width) => {
      assert.ok(
        await run(() => {
          const panel = document.querySelector('.foraging-dialog.is-away');
          return (
            panel.scrollWidth <= panel.clientWidth &&
            panel.querySelector('[data-foraging-restart]').getClientRects().length > 0
          );
        })
      );
      await writeFile(
        join(directory, `paused-away-${theme}-${width}.png`),
        (await win.webContents.capturePage()).toPNG()
      );
    },
    [
      [900, 700],
      [901, 700],
      [1200, 800],
      [1201, 800]
    ]
  );
  win.setSize(1280, 1000);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.deepEqual(await savedRounds(), beforeCompletion);
  await run(() => {
    location.hash = 'activities/foraging';
  });
  await wait(() => !!document.querySelector('.foraging-board .foraging-dialog:not([hidden])'));
  assert.deepEqual(await boardState(), pausedBoard);
  assert.equal(await run(() => document.activeElement.textContent), 'Resume');
  await run(() => {
    location.hash = 'stable/all';
  });
  await wait(() => !!document.querySelector('.foraging-dialog.is-away'));
  await run(() => document.querySelector('[data-foraging-start]').click());
  await wait(() => !!document.querySelector('.foraging-dialog[hidden]') && !!document.querySelector('.foraging'));
  assert.deepEqual((await boardState()).counts, pausedBoard.counts);
  // Advance the monotonic clock, rather than waiting a minute, to exercise real game-over code.
  await run(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 61000;
    document
      .querySelector('.foraging-board')
      .dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true }));
    performance.now = now;
  });
  await wait(
    () =>
      !document.querySelector('.foraging-dialog').hidden &&
      document.querySelector('[data-foraging-start]').textContent === 'Play Again'
  );
  await wait(() => window.forageSounds.includes('effect/foraging-complete'));
  assert.deepEqual(await run(() => window.forageSounds), [
    'effect/foraging-combo-1',
    'effect/foraging-combo-2',
    ...Array.from({ length: 10 }, (_, i) => 'effect/foraging-combo-' + (i + 1)),
    'effect/foraging-barrel',
    'effect/foraging-complete'
  ]);
  assert.equal(await run(() => document.querySelector('.foraging-timer').getAttribute('aria-valuenow')), '0');
  assert.equal(
    await run(() =>
      [...document.querySelectorAll('.foraging-rewards strong')].reduce(
        (sum, el) => sum + Number(el.textContent.replace('×', '')),
        0
      )
    ),
    1
  );
  assert.equal(
    await run(() => document.querySelector('[data-foraging-dialog-body]').textContent.includes('Your harvest')),
    false
  );
  await new Promise(resolve => setTimeout(resolve, 150));
  await writeFile(join(directory, 'foraging-completed.png'), (await win.webContents.capturePage()).toPNG());
  const restart = await run(() => {
    document.querySelector('[data-foraging-start]').click();
    document
      .querySelector('.foraging-board')
      .dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true }));
    return {
      selected: document.querySelectorAll('.is-selected').length,
      seconds: document.querySelector('.foraging-seconds').textContent,
      animated: document.querySelector('.foraging-board').getAnimations({ subtree: true }).length,
      visible: [...document.querySelectorAll('.foraging-tile')].some(
        el =>
          el.getBoundingClientRect().bottom >
          document.querySelector('.foraging-board').getBoundingClientRect().top +
            document.querySelector('.foraging-board').clientTop +
            0.1
      )
    };
  });
  assert.equal(restart.seconds, '60s');
  assert.equal(restart.selected, 0);
  assert.equal(restart.animated, 100);
  assert.equal(restart.visible, false);
  await escape();
  assert.ok(
    await run(() => {
      const animations = document.querySelector('.foraging-tiles').getAnimations({ subtree: true });
      return animations.length === 100 && animations.every(animation => animation.playState === 'paused');
    })
  );
  async function startOver() {
    await run(() => document.querySelector('[data-foraging-restart]').click());
    await wait(() => document.querySelector('.foraging-board [data-foraging-start]')?.textContent === 'Start Foraging');
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(await run(() => document.querySelectorAll('.foraging-dialog:not([hidden]) ol li').length), 3);
    assert.equal(await run(() => document.querySelectorAll('.foraging-tile, [data-foraging-count]').length), 0);
    assert.equal(await run(() => document.querySelector('[data-foraging-restart]').hidden), true);
    assert.equal(await run(() => document.querySelector('.foraging-timer').getAttribute('aria-valuenow')), '60');
  }
  await startOver();
  await run(() => document.querySelector('[data-foraging-start]').click());
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.equal(await run(() => document.querySelector('.foraging-tiles').getAnimations({ subtree: true }).length), 0);
  win.setSize(420, 900);
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
  await writeFile(join(directory, 'foraging-narrow.png'), (await win.webContents.capturePage()).toPNG());
  await run(() => {
    location.hash = 'inventory/food';
  });
  await wait(() => document.querySelectorAll('.inventory-card').length > 0);
  assert.equal(
    await run(() =>
      [...document.querySelectorAll('.inventory-item-count')].reduce(
        (sum, el) => sum + Number(el.textContent.replace('×', '')),
        0
      )
    ),
    1
  );
  const completed = await savedRounds();
  await startOver();
  assert.deepEqual(await savedRounds(), completed);
  await run(() => document.querySelector('[data-foraging-start]').click());
  await wait(() => !!document.querySelector('.foraging-board') && document.querySelector('.foraging-dialog').hidden);
  assert.ok((await boardState()).counts.every(count => count === '0'));
  assert.deepEqual(await savedRounds(), completed);
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  await run(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 61000;
    document
      .querySelector('.foraging-board')
      .dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true }));
    performance.now = now;
  });
  await wait(() => document.querySelector('[data-foraging-start]').textContent === 'Play Again');
  await run(() => {
    location.hash = 'inventory/food';
  });
  await wait(() => !document.querySelector('.foraging-dialog'));
  assert.deepEqual((await savedRounds()).inventory, completed.inventory);
  // Exercise failure recovery and keyboard input using an isolated deterministic board.
  await run(async () => {
    const { foragingPage, bindForaging } = await import('/foraging.js');
    const { setHTML, raw } = await import('/ui.js');
    const root = document.querySelector('#main');
    setHTML(root, raw(foragingPage()));
    const random = Math.random;
    Math.random = () => 0.99999;
    window.foragingTest = { failures: 0, saved: 0 };
    window.foragingTest.game = bindForaging(root, {
      settings: { foodCount: 1, noTimer: true },
      complete: async counts => {
        if (!window.foragingTest.failures) throw Error('Test save failure');
        window.foragingTest.saved += counts.apple;
        return [{ id: 'apple', name: 'Red Apples', rarity: 'common', count: counts.apple }];
      },
      notify: () => {
        window.foragingTest.failures++;
      }
    });
    document.querySelector('[data-foraging-start]').click();
    Math.random = random;
  });
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  const fixedTrail = await run(() =>
    [...document.querySelectorAll('.foraging-tile')].slice(0, 3).map(el => {
      const rect = el.getBoundingClientRect();
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    })
  );
  async function pointerCapture() {
    await input('mouseDown', fixedTrail[0]);
    await input('mouseMove', fixedTrail[1]);
    await input('mouseMove', fixedTrail[2]);
    await input('mouseUp', fixedTrail[2]);
  }
  await escape();
  assert.equal(await run(() => document.querySelector('[data-foraging-finish]').disabled), true);
  await run(() => document.querySelector('[data-foraging-start]').click());
  await pointerCapture();
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.equal(await run(() => window.foragingTest.saved), 0);
  await escape();
  await startOver();
  await run(() => {
    const random = Math.random;
    Math.random = () => 0.99999;
    try {
      document.querySelector('[data-foraging-start]').click();
    } finally {
      Math.random = random;
    }
  });
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.ok((await boardState()).counts.every(count => count === '0'));
  assert.equal(await run(() => window.foragingTest.failures), 0);
  await pointerCapture();
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  await run(() => document.querySelector('[data-foraging-finish]').click());
  await wait(() => window.foragingTest.failures === 1);
  assert.equal(await run(() => document.querySelector('[data-foraging-start]').textContent), 'Retry');
  await run(() => document.querySelector('[data-foraging-start]').click());
  await wait(() => window.foragingTest.saved === 3);
  await run(() => window.foragingTest.game.dispose());
  await run(async () => {
    const { foragingPage, bindForaging } = await import('/foraging.js');
    const { setHTML, raw } = await import('/ui.js');
    const root = document.querySelector('#main');
    setHTML(root, raw(foragingPage()));
    window.foragingTest.game = bindForaging(root, {
      settings: { gridSize: 6, foodCount: 2, noTimer: true, secondsPerItem: 0.25, totalSeconds: 90 },
      complete: async () => [],
      notify: () => {}
    });
    document.querySelector('[data-foraging-start]').click();
  });
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.equal(await run(() => document.querySelectorAll('.foraging-tile').length), 36);
  assert.equal(
    await run(() => new Set([...document.querySelectorAll('.foraging-tile')].map(el => el.dataset.food)).size),
    2
  );
  assert.equal(await run(() => document.querySelector('.foraging-clock').hidden), true);
  assert.equal(await run(() => document.querySelector('.foraging-timer').getAttribute('aria-valuemax')), '90');
  assert.equal(await run(() => document.querySelector('.foraging-seconds').textContent), '90s');
  await run(() => document.querySelector('[data-foraging-finish]').click());
  assert.equal(await run(() => !document.querySelector('.foraging-dialog').hidden), true);
  assert.equal(await run(() => document.querySelectorAll('[data-foraging-dialog-body] li').length), 0);
  await wait(() => document.querySelector('[data-foraging-start]').textContent === 'Play Again');
  const emptySize = await run(() => {
    const dialog = document.querySelector('.foraging-dialog');
    const message = dialog.querySelector('[data-foraging-dialog-body] p');
    return {
      width: dialog.getBoundingClientRect().width,
      height: dialog.getBoundingClientRect().height,
      align: getComputedStyle(message).textAlign,
      text: message.textContent
    };
  });
  assert.ok(emptySize.width <= 360 && emptySize.height < 300);
  assert.equal(emptySize.align, 'center');
  assert.match(emptySize.text, /No ingredients collected/);
  await new Promise(resolve => setTimeout(resolve, 150));
  await writeFile(join(directory, 'empty-harvest.png'), (await win.webContents.capturePage()).toPNG());
  await run(() => window.foragingTest.game.dispose());
  win.setSize(1280, 1000);
  await run(async () => {
    const { developerPage, bindDeveloper } = await import('/developer-settings.js');
    const { setHTML, raw } = await import('/ui.js');
    const root = document.querySelector('#main');
    const state = { settings: { activities: { gridSize: 8 } }, sold: [], gold: 0 };
    setHTML(root, raw(developerPage(state)));
    window.disposeDev = bindDeveloper(root, state, {}, { route: 'dev/activities' }).dispose;
  });
  assert.equal(await run(() => document.querySelectorAll('[data-section=Activities] .settings-number').length), 4);
  await run(() => document.querySelector('[aria-label="Increase Time per Match"]').click());
  assert.equal(await run(() => document.querySelector('[name=secondsPerItem]').value), '0.5');
  await run(() => document.querySelector('[aria-label="Increase Grid Size"]').click());
  assert.equal(await run(() => document.querySelector('[name=gridSize]').value), '9');
  assert.equal(
    await run(() => document.querySelector('#developer-form footer button[type=submit]').closest('footer').hidden),
    false
  );
  await run(() => document.querySelector('#developer-form footer button[type=reset]').click());
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(await run(() => document.querySelector('[name=gridSize]').value), '8');
  await run(() => document.querySelector('[data-restore="activities.gridSize"]').click());
  assert.equal(await run(() => document.querySelector('[name=gridSize]').value), '10');
  await writeFile(join(directory, 'activities-settings-wide.png'), (await win.webContents.capturePage()).toPNG());
  win.setSize(420, 900);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
  await writeFile(join(directory, 'activities-settings-narrow.png'), (await win.webContents.capturePage()).toPNG());
  await run(() => window.disposeDev());
  // Clear a whole board, force a dead refill, and inspect the automatic top drop.
  await run(async () => {
    const { foragingPage, bindForaging } = await import('/foraging.js');
    const { setHTML, raw } = await import('/ui.js');
    const root = document.querySelector('#main');
    setHTML(root, raw(foragingPage()));
    window.stalemateTest = { random: Math.random, animate: Element.prototype.animate, drops: 0, times: [] };
    Element.prototype.animate = function (...args) {
      if (document.querySelector('#foraging-status').textContent.startsWith('No trails left')) {
        window.stalemateTest.drops++;
        window.stalemateTest.times.push(document.querySelector('.foraging-seconds').textContent);
        if (!args[0][0].transform.includes('-')) throw Error('Redealt ingredient did not start above the board');
      }
      return window.stalemateTest.animate.apply(this, args);
    };
    Math.random = () => 0.99999;
    window.stalemateTest.game = bindForaging(root, {
      settings: { gridSize: 4, secondsPerItem: 0 },
      playEffect: event => window.forageSounds.push(event),
      complete: async () => [],
      notify: message => {
        throw Error(message);
      }
    });
    document.querySelector('[data-foraging-start]').click();
    Math.random = window.stalemateTest.random;
  });
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  await new Promise(resolve => setTimeout(resolve, 1100));
  const snake = await run(() =>
    Array.from({ length: 16 }, (_, i) => {
      const row = Math.floor(i / 4),
        col = row % 2 ? 3 - (i % 4) : i % 4;
      const rect = document.querySelectorAll('.foraging-tile')[row * 4 + col].getBoundingClientRect();
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    })
  );
  await run(() => {
    window.forageSounds = [];
  });
  await input('mouseDown', snake[0]);
  for (const point of snake.slice(1)) await input('mouseMove', point);
  assert.equal(await run(() => document.querySelectorAll('.is-selected').length), 16);
  assert.deepEqual(
    await run(() => window.forageSounds),
    Array.from({ length: 12 }, (_, i) => 'effect/foraging-combo-' + (i + 1))
  );
  const timeBefore = await run(() => document.querySelector('.foraging-seconds').textContent);
  await run(() => {
    let index = 0;
    Math.random = () => {
      if (index >= 16) return 0.99999;
      const row = index % 4,
        col = Math.floor(index++ / 4);
      return (((row + col) % 4) + 0.1) / 4;
    };
  });
  await input('mouseUp', snake.at(-1));
  await wait(() => window.stalemateTest.drops === 16);
  assert.ok(await run(() => window.stalemateTest.times.every(time => time === window.stalemateTest.times[0])));
  const redealTime = parseInt(await run(() => window.stalemateTest.times[0]));
  assert.ok(redealTime <= parseInt(timeBefore) && redealTime >= parseInt(timeBefore) - 1);
  assert.ok(redealTime < 60);
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  assert.equal(await run(() => document.querySelector('[data-foraging-count="flower"]').textContent), '16');
  assert.ok(
    await run(async () => {
      const { largestGroup } = await import('/foraging-engine.js');
      return (
        largestGroup(
          [...document.querySelectorAll('.foraging-tile')].map(el => el.dataset.food),
          4
        ) >= 3
      );
    })
  );
  await run(() => {
    Math.random = window.stalemateTest.random;
    Element.prototype.animate = window.stalemateTest.animate;
    window.stalemateTest.game.dispose();
  });
  win.setSize(1280, 1000);
  await run(async () => {
    const { foragingPage, bindForaging } = await import('/foraging.js');
    const { harvestItems } = await import('/harvest-rewards.js');
    const { setHTML, raw } = await import('/ui.js');
    const root = document.querySelector('#main');
    setHTML(root, raw(foragingPage()));
    window.fullHarvest = bindForaging(root, {
      settings: { noTimer: true },
      complete: async () => harvestItems.map(item => ({ ...item, count: 123 })),
      notify: message => {
        throw Error(message);
      }
    });
    document.querySelector('[data-foraging-start]').click();
  });
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  await run(() => document.querySelector('[data-foraging-finish]').click());
  await wait(() => document.querySelectorAll('.foraging-rewards li').length === 15);
  for (const [width, height] of [
    [1280, 1000],
    [1100, 800],
    [420, 900],
    [420, 700]
  ]) {
    win.setSize(width, height);
    await new Promise(resolve => setTimeout(resolve, 150));
    const fits = await run(() => {
      const dialog = document.querySelector('.foraging-dialog');
      return [
        dialog,
        dialog.querySelector('[data-foraging-dialog-body]'),
        dialog.querySelector('ul'),
        ...dialog.querySelectorAll('li, .foraging-reward-name')
      ].every(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1);
    });
    if (!fits) {
      console.log(
        await run(() =>
          [
            document.querySelector('.foraging-dialog'),
            ...document.querySelectorAll('.foraging-dialog li, .foraging-dialog .foraging-reward-name')
          ]
            .filter(el => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
            .map(el => ({
              text: el.textContent,
              width: el.clientWidth,
              scrollWidth: el.scrollWidth,
              height: el.clientHeight,
              scrollHeight: el.scrollHeight
            }))
        )
      );
      await writeFile(join(directory, 'reward-overflow.png'), (await win.webContents.capturePage()).toPNG());
    }
    assert.ok(fits, `Full reward list overflows at ${width}`);
    assert.equal(await run(() => document.querySelectorAll('.foraging-rewards small').length), 15);
    assert.equal(await run(() => document.querySelectorAll('.foraging-rewards strong').length), 15);
    await writeFile(join(directory, `full-harvest-${width}.png`), (await win.webContents.capturePage()).toPNG());
  }
  await run(() => document.querySelector('[data-foraging-exit]').click());
  assert.equal(await run(() => document.querySelector('[data-foraging-start]').textContent), 'Start Foraging');
  assert.equal(await run(() => document.querySelector('[data-foraging-exit]').hidden), true);
  assert.equal(await run(() => document.querySelectorAll('.foraging-dialog ol li').length), 3);
  assert.equal(
    await run(() => document.querySelector('.foraging-board').contains(document.querySelector('.foraging-dialog'))),
    true
  );
  assert.equal(await run(() => document.querySelectorAll('.foraging-tile, [data-foraging-count]').length), 0);
  assert.equal(await run(() => document.querySelector('.foraging-dashboard').classList.contains('is-pending')), true);
  await run(() => document.querySelector('[data-foraging-start]').click());
  await wait(() => document.querySelector('#foraging-status').textContent.startsWith('Find a matching'));
  await run(() => window.fullHarvest.dispose());
  win.setSize(1600, 1200);
  await run(async () => {
    const { harvestItems } = await import('/harvest-rewards.js');
    const { inventoryCards } = await import('/inventory.js');
    const { setHTML, html } = await import('/ui.js');
    setHTML(
      document.querySelector('#main'),
      html`<h1>Harvest variants</h1><div class="inventory-grid">${inventoryCards(
        harvestItems.map(item => ({ ...item, type: 'food', count: 3 })),
        'food'
      )}</div>`
    );
  });
  await new Promise(resolve => setTimeout(resolve, 150));
  await writeFile(join(directory, 'harvest-variants.png'), (await win.webContents.capturePage()).toPNG());
  await run(() => {
    location.hash = 'dev/music';
  });
  await wait(() => !!document.querySelector('[data-sound-event="effect/foraging-complete"]'));
  await run(() => document.querySelector('[data-audio-jump=events]').click());
  assert.equal(
    await run(
      () =>
        document.querySelectorAll('[data-sound-event^="effect/foraging-"][data-music-track]:not([data-music-track=""])')
          .length
    ),
    14
  );
  assert.ok(
    await run(() => document.querySelector('[data-playlist="activities/foraging"]').textContent.includes('Foraging 1'))
  );
  await checkLayouts(async (theme, width) => {
    await run(() => {
      document.querySelector('[data-combo-sounds]').open = true;
    });
    await run(() =>
      document
        .querySelector('[data-sound-event="effect/foraging-combo-8"]')
        .scrollIntoView({ block: 'center', behavior: 'instant' })
    );
    await new Promise(resolve => setTimeout(resolve, 350));
    await writeFile(
      join(directory, `foraging-events-${theme}-${width}.png`),
      (await win.webContents.capturePage()).toPNG()
    );
  });
  win.destroy();
  await backend.closeGameServer();
  clearTimeout(deadline);
  console.log(
    'Foraging drag, backtracking, capture, inventory, game over, blank replay intro and responsive layout passed.'
  );
  app.exit(0);
})().catch(error => {
  console.error(error);
  app.exit(1);
});
