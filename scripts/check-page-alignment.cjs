const { visualThemes, applyVisualTheme } = require('./visual-themes.cjs');
// Focused layout inspection with muted audio and isolated saves.
const { app, BrowserWindow } = require('electron');
const { readFile, writeFile } = require('node:fs/promises');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
app.commandLine.appendSwitch('mute-audio');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => app.exit(1), 90000);
(async () => {
  const directory = createRunDirectory('gallorin-alignment-');
  console.log('Diagnostics: ' + directory);
  app.setPath('userData', join(directory, 'browser'));
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  // The empty-state checks need an isolated inventory without the starter gear.
  const { GameStore } = await import('../src/store.js');
  const catalog = JSON.parse(await readFile(resolve(__dirname, '../data/definitions/catalog.json'), 'utf8'));
  const defaults = JSON.parse(await readFile(resolve(__dirname, '../data/defaults/settings.json'), 'utf8'));
  const store = await new GameStore(process.env.HORSE_DATA_DIR, catalog, defaults).init();
  await store.persist({ ...store.snapshot(), inventory: [] });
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
  await win.loadURL(origin + '/#dev/appearance');
  win.webContents.debugger.attach();
  await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
  await waitFor(() => !!document.querySelector('.theme-grid'));
  const themes = await visualThemes();
  for (const theme of themes) {
    if (theme !== 'default') {
      await applyVisualTheme(win, theme);
    }
    for (const width of [1920, 1440, 1100, 1024, 900, 800, 420]) {
      win.setContentSize(width, width === 800 ? 640 : width === 1024 ? 768 : width === 1440 ? 960 : 1000);
      for (const route of [
        'inventory/all',
        'stable/all',
        'dev/colors',
        'stable/breeding',
        'town/cave',
        'dev/profile',
        'dev/species',
        'dev/trait-gallery',
        'dev/music',
        'dev/saves',
        'wilds/aetherion',
        'dev/appearance'
      ]) {
        await run(() => document.querySelector('.foraging-dialog')?.close());
        if (route === 'dev/profile') await run(() => document.querySelector('.keeper-avatar').click());
        else await win.webContents.executeJavaScript('location.hash = ' + JSON.stringify(route));
        await new Promise(resolve => setTimeout(resolve, 180));
        const metrics = await run(() => {
          const rect = document.querySelector('#main').getBoundingClientRect();
          const workspace = document.querySelector('.workspace').getBoundingClientRect();
          return {
            theme: document.documentElement.dataset.theme,
            scheme: getComputedStyle(document.documentElement).colorScheme,
            center: rect.x + rect.width / 2,
            target:
              /^#(wilds|town)\//.test(location.hash) || ['#stable/all', '#dev/colors'].includes(location.hash)
                ? innerWidth / 2
                : workspace.x + workspace.width / 2,
            overflow: document.documentElement.scrollWidth > innerWidth
          };
        });
        assert.ok(Math.abs(metrics.center - metrics.target) < 1, `${width} ${route}: ${JSON.stringify(metrics)}`);
        assert.equal(metrics.overflow, false, `${width} ${route} overflows`);
        assert.equal(metrics.theme, theme, route);
        assert.equal(metrics.scheme, 'dark', route);
        if (['wilds/aetherion', 'stable/all', 'dev/colors'].includes(route) && width >= 800) {
          const unchanged = await run(() => {
            const toggle = document.querySelector('#topbar .context-toggle');
            const panel = document.getElementById(toggle.getAttribute('aria-controls'));
            const measure = () =>
              ['#main', '.music-play', '#horse-search', '#palette-search'].map(selector => {
                const rect = document.querySelector(selector)?.getBoundingClientRect();
                return rect && [rect.x, rect.width];
              });
            const before = JSON.stringify(measure());
            if (!panel.hidden) return false;
            toggle.click();
            const shown =
              !panel.hidden &&
              panel.querySelector('.context-body').hasChildNodes() &&
              toggle.getAttribute('aria-expanded') === 'true' &&
              before === JSON.stringify(measure());
            toggle.click();
            return shown && panel.hidden && before === JSON.stringify(measure());
          });
          assert.ok(unchanged, `${width} ${route} panel toggle changed layout or default visibility`);
        }
        if (route === 'stable/breeding' || route === 'town/cave') {
          const center = await run(() => {
            const state = document.querySelector('#main > .empty-state');
            const rect = state.getBoundingClientRect();
            const link = state.querySelector('a').getBoundingClientRect();
            const top = document.querySelector('#topbar').getBoundingClientRect().bottom;
            const bottom = document.querySelector('.music-player').getBoundingClientRect().top;
            return { x: link.x + link.width / 2, y: rect.y + rect.height / 2, targetY: (top + bottom) / 2 };
          });
          assert.ok(Math.abs(center.x - metrics.target) < 1, `${width} ${route} return link`);
          assert.ok(Math.abs(center.y - center.targetY) < 1, `${width} ${route} empty state`);
        }
        if (route === 'dev/appearance') {
          assert.deepEqual(
            await run(() =>
              [...document.querySelectorAll('.theme-card[aria-pressed="true"]')].map(el => el.dataset.id)
            ),
            [theme]
          );
        }
        if (route === 'dev/profile') {
          assert.equal(await run(() => document.querySelector('.keeper-avatar').getAttribute('aria-current')), 'page');
          assert.equal(await run(() => document.querySelectorAll('a[href="#dev/profile"]').length), 1);
        }
        if (route === 'dev/species' || route === 'dev/trait-gallery') {
          const centered = await run(() => {
            const input = document.querySelector('#main input[type="search"]');
            if (input.closest('#species-browser[popover]')) document.querySelector('.species-switch').click();
            input.value = 'no-matching-species';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            const message = document.querySelector('#definition-no-results, .trait-gallery-grid .grid-empty');
            const panel = message.parentElement.getBoundingClientRect();
            const text = document.createRange();
            text.selectNodeContents(message);
            const rect = text.getBoundingClientRect();
            return rect.width > 0 && Math.abs(rect.left + rect.right - panel.left - panel.right) < 2;
          });
          assert.ok(centered, `${theme} ${width} ${route} empty search`);
        }
        if (route === 'stable/all' || route === 'inventory/all') {
          assert.equal(
            await run(() => document.querySelector('.collection-invitation a').hash),
            route === 'stable/all' ? '#wilds/aetherion' : '#activities/foraging'
          );
        }
        if ([1440, 800, 420].includes(width))
          await writeFile(
            join(directory, `${theme}-${width}-${route.replace('/', '-')}.png`),
            (await win.webContents.capturePage()).toPNG()
          );
        if (route === 'inventory/all' && [800, 1024, 1440].includes(width)) {
          if (width === 800) await run(() => document.querySelector('.mobile-menu').click());
          await waitFor(() => document.querySelector('#sidebar').getBoundingClientRect().left >= 0);
          assert.ok(
            await run(() => {
              const version = document.querySelector('.sidebar-version span').getBoundingClientRect();
              const link = document.querySelector('#sidebar-changelog').getBoundingClientRect();
              return version.left < link.left && version.top >= link.top && version.bottom <= link.bottom;
            }),
            `Version and Changelog should share a row at ${width}px`
          );
          await run(() => document.querySelector('#sidebar nav summary').focus());
          win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Tab' });
          win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Tab' });
          await waitFor(() => document.activeElement.matches('.nav-section-link:focus-visible'));
          // Allow the offscreen window to paint the focus ring before capture.
          await new Promise(resolve => setTimeout(resolve, 100));
          await writeFile(
            join(directory, `${theme}-${width}-navigation.png`),
            (await win.webContents.capturePage({ x: 0, y: 0, width: 280, height: 640 })).toPNG()
          );
          await run(() => document.querySelector('#sidebar-changelog').click());
          await waitFor(() => !!document.querySelector('#changelog-dialog[open] .changelog-release'));
          const history = await run(() => {
            const dialog = document.querySelector('#changelog-dialog');
            const select = dialog.querySelector('select');
            const newer = dialog.querySelector('[data-newer]');
            const older = dialog.querySelector('[data-older]');
            const body = dialog.querySelector('.changelog-content');
            const first = body.textContent;
            const newest = newer.disabled && select.selectedIndex === 0;
            body.scrollTop = body.scrollHeight;
            older.click();
            const moved = select.selectedIndex === 1 && body.textContent !== first && body.scrollTop === 0;
            newer.click();
            const restored = body.textContent === first && body.children.length === 1;
            select.selectedIndex = select.options.length - 1;
            select.dispatchEvent(new Event('change'));
            return { newest, moved, restored, oldest: older.disabled && !newer.disabled };
          });
          assert.deepEqual(history, { newest: true, moved: true, restored: true, oldest: true });
          win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
          win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
          await waitFor(() => !document.querySelector('#changelog-dialog[open]'));
          assert.equal(await run(() => document.querySelector('#sidebar').inert), false);
          await run(() => document.querySelector('.sidebar-home').click());
          await waitFor(() => location.hash === '#wilds/aetherion' && !document.body.classList.contains('nav-open'));
          await run(() => document.querySelector('#game-menu').click());
          await waitFor(() => !!document.querySelector('#desktop-audio[open]'));
          await run(() => document.querySelector('#desktop-audio').close());
        }
        if (route === 'wilds/aetherion' && width >= 800) {
          await run(() => document.querySelector('[data-action="inspect"]').click());
          await waitFor(() => !!document.querySelector('#profile[open] [data-full-horse]'));
          const result = await run(() => {
            const profile = document.querySelector('#profile');
            const portrait = profile.querySelector('[data-full-horse]');
            portrait.click();
            const viewer = document.querySelector('#horse-art-viewer');
            const toggle = viewer.querySelector('[data-change-framing]');
            const art = viewer.querySelector('.horse-art-viewer-stage svg');
            const full = art.getAttribute('viewBox');
            toggle.click();
            const head = art.getAttribute('viewBox');
            toggle.click();
            const fits = [viewer, profile, profile.querySelector('.profile-tab-rail')].every(el => {
              const rect = el.getBoundingClientRect();
              return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight && rect.top >= 0;
            });
            const restored =
              head !== full &&
              head === portrait.querySelector('svg').getAttribute('viewBox') &&
              art.getAttribute('viewBox') === full;
            viewer.close();
            profile.close();
            return { fits, restored };
          });
          assert.deepEqual(result, { fits: true, restored: true }, `${theme} ${width} horse viewer`);
          const rowsCentered = await run(() => {
            const cards = [...document.querySelectorAll('.encounters .horse-card')];
            const width = cards[0].offsetWidth;
            // Simulate short rows without changing the saved encounter.
            let centered = true;
            for (const card of cards.toReversed()) {
              const row = cards.filter(el => !el.hidden && el.offsetTop === card.offsetTop);
              const first = row[0].getBoundingClientRect();
              const last = card.getBoundingClientRect();
              if (Math.abs(first.left + last.right - innerWidth) >= 2 || card.offsetWidth !== width) centered = false;
              card.hidden = true;
            }
            for (const card of cards) card.hidden = false;
            return centered;
          });
          assert.ok(rowsCentered, `${theme} ${width} short encounters`);
        }
      }
    }
  }
  win.destroy();
  await backend.closeGameServer();
  clearTimeout(deadline);
  console.log('Gameplay and management alignment passed at seven window widths.', themes.join(', '));
  app.exit(0);
})().catch(error => {
  console.error(error);
  app.exit(1);
});
