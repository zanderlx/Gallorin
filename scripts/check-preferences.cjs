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
  const directory = await mkdtemp(join(tmpdir(), 'gallorin-preferences-'));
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
  win.webContents.debugger.attach();
  await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
  await waitFor(() => !!document.querySelector('.theme-grid'));
  for (const theme of ['default', 'pastel-rose']) {
    if (theme !== 'default') {
      await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
      });
      await run(() => document.querySelector('[data-action="apply-theme"][data-id="pastel-rose"]').click());
      await waitFor(() => document.documentElement.dataset.theme === 'pastel-rose');
    }
    for (const width of [1440, 1024, 800]) {
      win.setContentSize(width, width === 800 ? 640 : width === 1024 ? 768 : 960);
      for (const route of ['music', 'saves', 'appearance']) {
        await win.webContents.executeJavaScript("location.hash='dev/" + route + "'");
        const snap = async name => {
          await new Promise(resolve => setTimeout(resolve, 250));
          assert.equal(await run(() => document.documentElement.scrollWidth > innerWidth), false, name);
          assert.equal(await run(() => document.documentElement.dataset.theme), theme);
          await writeFile(
            join(directory, theme + '-' + width + '-' + name + '.png'),
            (await win.webContents.capturePage()).resize({ width: 720 }).toPNG()
          );
        };
        await snap(route);
        if (route === 'saves' && width === 800) {
          await run(() => document.querySelector('[data-action=backup]').click());
          await waitFor(() => document.body.textContent.includes('A dated backup was saved'));
          assert.ok(
            (await require('node:fs/promises').readdir(join(directory, 'data', 'backups'))).some(name =>
              name.startsWith('save-')
            )
          );
          assert.equal(await run(async () => Boolean((await (await fetch('/api/export')).json()).catalog)), true);
        }
        if (route === 'music') {
          await run(() => document.querySelector('[data-audio-jump=music]').click());
          await snap('songs');
          if (width === 800 && theme === 'default') {
            await run(async () => {
              const song = (await (await fetch('/api/music')).json()).tracks.find(
                t => t.kind !== 'effect' && t.id !== 'menu'
              );
              const bytes = await (await fetch('/api/music/media/' + song.id)).arrayBuffer();
              const transfer = new DataTransfer();
              transfer.items.add(new File([bytes], 'custom track.mp3', { type: 'audio/mpeg' }));
              const input = document.querySelector('[data-music-import=music]');
              input.files = transfer.files;
              input.dispatchEvent(new Event('change', { bubbles: true }));
            });
            await waitFor(() =>
              document.querySelector('[data-library-kind=music]').textContent.includes('Custom Track')
            );
            await run(() => {
              const row = [...document.querySelectorAll('[data-library-kind=music] tr')].find(r =>
                r.textContent.includes('Custom Track')
              );
              row.querySelector('[data-song-options]').click();
              document.querySelector('[data-song-option=add]').click();
              document.querySelector('[data-playlist-choice="activities/foraging"]').click();
              document.querySelector('[data-save-playlists]').click();
            });
            await waitFor(() =>
              document.querySelector('[data-playlist="activities/foraging"]').textContent.includes('Custom Track')
            );
          }
          await run(() => document.querySelector('[data-audio-jump=effect]').click());
          await snap('effects');
          if (width === 800) {
            await run(async () => {
              const track = (await (await fetch('/api/music')).json()).tracks.find(t => t.kind === 'effect');
              const bytes = await (await fetch('/api/music/media/' + track.id)).arrayBuffer();
              const transfer = new DataTransfer();
              transfer.items.add(
                new File([bytes], document.documentElement.dataset.theme.replace('-', ' ') + ' test cue.mp3', {
                  type: 'audio/mpeg'
                })
              );
              const input = document.querySelector('[data-music-import=effect]');
              input.files = transfer.files;
              input.dispatchEvent(new Event('change', { bubbles: true }));
            });
            await waitFor(() =>
              document
                .querySelector('[data-library-kind=effect]')
                .textContent.toLowerCase()
                .includes(document.documentElement.dataset.theme.replace('-', ' ') + ' test cue')
            );
            await run(() => {
              const row = [...document.querySelectorAll('[data-library-kind=effect] tr')].find(r =>
                r.textContent
                  .toLowerCase()
                  .includes(document.documentElement.dataset.theme.replace('-', ' ') + ' test cue')
              );
              row.querySelector('[data-song-options]').click();
              document.querySelector('[data-song-option=add]').click();
              document.querySelector('[data-playlist-choice="effect/foraging-combo-12"]').click();
            });
            await snap('assign');
            await run(() => document.querySelector('[data-save-playlists]').click());
            await waitFor(() =>
              document
                .querySelector('tr[data-sound-event="effect/foraging-combo-12"]')
                .textContent.toLowerCase()
                .includes(document.documentElement.dataset.theme.replace('-', ' ') + ' test cue')
            );
          }
          await run(() => document.querySelector('[data-audio-jump=events]').click());
          await snap('events');
          await run(() => {
            const d = document.querySelector('[data-combo-sounds]');
            d.open = true;
            d.parentElement.scrollIntoView({ block: 'center' });
          });
          await snap('combo');
          await run(() => {
            const slider = document.querySelector('[data-volume-event="effect/foraging-combo"]');
            slider.value = 37;
            slider.dispatchEvent(new Event('change', { bubbles: true }));
          });
          await waitFor(
            () =>
              document.activeElement.dataset.volumeEvent === 'effect/foraging-combo' &&
              document.activeElement.value === '37' &&
              document.querySelector('[data-combo-sounds]').open
          );
        }
        if (route === 'appearance') {
          await run(() => document.querySelector('[data-action=duplicate-definition]').click());
          await snap('duplicate');
          if (width === 800) {
            await run(() => document.querySelector('.theme-editor [type=submit]').click());
            await waitFor(() => document.querySelector('.theme-grid')?.textContent.includes('Gallorin Original copy'));
            await run(() => document.querySelector('[data-action=edit-definition]').click());
            await run(() => document.querySelector('[data-action=delete-definition]').click());
            assert.equal(await run(() => document.activeElement.dataset.action), 'cancel-delete');
            await run(() => document.querySelector('[data-action=cancel-delete]').click());
          }
          await run(() => document.querySelector('[data-action=close-theme]').click());
          await run(() => {
            const input = document.querySelector('#definition-search');
            input.value = 'zzzzz';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          });
          assert.equal(await run(() => document.querySelectorAll('.theme-option:not([hidden])').length), 0);
          await run(() => {
            const input = document.querySelector('#definition-search');
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          });
        }
      }
    }
  }
  win.destroy();
  await backend.closeGameServer();
  clearTimeout(deadline);
  console.log('Preferences passed at three window sizes in Original and Rosewater.');
  app.exit(0);
})().catch(error => {
  console.error(error);
  app.exit(1);
});
