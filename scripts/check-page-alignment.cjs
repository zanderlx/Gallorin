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
  await win.loadURL(origin + '/#dev/appearance');
  await waitFor(() => !!document.querySelector('.theme-mode-switch'));
  for (const mode of ['dark', 'light']) {
    if (mode === 'light') {
      await run(() => document.querySelector('[data-action="apply-theme"]:not([data-id="default"])').click());
      await waitFor(() => document.documentElement.dataset.theme !== 'default');
      await run(() => document.querySelector('[data-action="theme-mode"][data-mode="light"]').click());
      await waitFor(() => document.documentElement.dataset.themeMode === 'light');
    }
    for (const width of [1920, 1440, 1100, 900, 800, 420]) {
      win.setSize(width, width === 800 ? 640 : width === 1440 ? 960 : 1000);
      for (const route of [
        'inventory/all',
        'stable/all',
        'stable/breeding',
        'dev/profile',
        'dev/music',
        'dev/saves',
        'wilds/aetherion',
        'dev/appearance'
      ]) {
        await run(() => document.querySelector('.foraging-dialog')?.close());
        await win.webContents.executeJavaScript('location.hash = ' + JSON.stringify(route));
        await new Promise(resolve => setTimeout(resolve, 180));
        const metrics = await run(() => {
          const rect = document.querySelector('#main').getBoundingClientRect();
          const workspace = document.querySelector('.workspace').getBoundingClientRect();
          return {
            mode: document.documentElement.dataset.themeMode,
            center: rect.x + rect.width / 2,
            target: location.hash.startsWith('#wilds/') ? innerWidth / 2 : workspace.x + workspace.width / 2,
            overflow: document.documentElement.scrollWidth > innerWidth
          };
        });
        assert.ok(Math.abs(metrics.center - metrics.target) < 1, `${width} ${route}: ${JSON.stringify(metrics)}`);
        assert.equal(metrics.overflow, false, `${width} ${route} overflows`);
        assert.equal(metrics.mode, mode, route);
        if (route === 'dev/appearance') {
          assert.deepEqual(
            await run(() =>
              [...document.querySelectorAll('.theme-mode-switch [aria-pressed="true"]')].map(el => el.dataset.mode)
            ),
            [mode]
          );
        }
        if (route === 'dev/profile') {
          assert.equal(await run(() => document.querySelector('.keeper-avatar').getAttribute('aria-current')), 'page');
          assert.equal(
            await run(() => document.querySelector('nav a[href="#dev/profile"]').getAttribute('aria-current')),
            'page'
          );
        }
        if (route === 'stable/all' || route === 'inventory/all') {
          assert.equal(
            await run(() => document.querySelector('.collection-invitation a').hash),
            route === 'stable/all' ? '#wilds/aetherion' : '#activities/foraging'
          );
        }
        if ([1440, 800, 420].includes(width))
          await writeFile(
            join(directory, `${mode}-${width}-${route.replace('/', '-')}.png`),
            (await win.webContents.capturePage()).toPNG()
          );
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
          assert.deepEqual(result, { fits: true, restored: true }, `${mode} ${width} horse viewer`);
        }
      }
    }
  }
  win.destroy();
  await backend.closeGameServer();
  clearTimeout(deadline);
  console.log('Gameplay and management alignment passed at six window widths in dark and light modes.');
  app.exit(0);
})().catch(error => {
  console.error(error);
  app.exit(1);
});
