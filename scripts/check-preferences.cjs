const { visualThemes, applyVisualTheme } = require('./visual-themes.cjs');
// Focused layout inspection with muted audio and isolated saves.
const { app, BrowserWindow } = require('electron');
const { writeFile, readFile } = require('node:fs/promises');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
app.commandLine.appendSwitch('mute-audio');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => app.exit(1), 90000);
(async () => {
  const directory = createRunDirectory('gallorin-preferences-');
  console.log('Diagnostics: ' + directory);
  app.setPath('userData', join(directory, 'browser'));
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  await app.whenReady();
  const backend = await import(pathToFileURL(resolve(__dirname, '../server.js')).href);
  const origin = await backend.serverReady;
  // Metadata-only fixtures exercise large libraries without copying player files.
  const musicFile = join(directory, 'data', 'music', 'library.json');
  const library = JSON.parse(await readFile(musicFile, 'utf8'));
  for (const kind of ['music', 'effect']) {
    for (let index = 1; index <= 125; index++) {
      library.tracks.push({
        id: require('node:crypto').randomUUID(),
        kind,
        customName: 'Fixture ' + kind + ' ' + index,
        artist: index < 4 ? 'Test Trio' : 'Test Ensemble',
        durationSeconds: index
      });
    }
  }
  await writeFile(musicFile, JSON.stringify(library));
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
    if (theme !== 'default' || process.argv.includes('--reduced-motion')) {
      await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
      });
      if (theme !== 'default') await applyVisualTheme(win, theme);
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
          await run(() => {
            const button = document.querySelector('[data-music-group=general] [data-music-toggle-folder]');
            button.click();
          });
          await waitFor(() => !document.querySelector('[data-disclosure-animating]'));
          assert.equal(
            await run(() => document.querySelector('[data-music-group=general] [data-music-toggle-folder]').title),
            'Collapse playlists in General'
          );
          await run(() => (document.querySelector('[data-playlist="main-menu"]').open = false));
          await snap('playlist-header');
          await run(() => document.querySelector('[data-playlist="default"] [data-playlist-add]').focus());
          assert.ok(await run(() => document.activeElement.matches('[data-playlist-add]')));
          for (const type of ['keyDown', 'keyUp'])
            await win.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
              type,
              key: 'Enter',
              code: 'Enter',
              windowsVirtualKeyCode: 13,
              text: type === 'keyDown' ? '\r' : ''
            });
          await waitFor(() => !!document.querySelector('.song-picker[open]'));
          assert.ok(await run(() => document.querySelector('[data-playlist="default"]').open));
          await run(() => document.querySelector('.song-picker [data-cancel]').click());
          await waitFor(() => !document.querySelector('.song-picker'));
          assert.deepEqual(
            await run(() => {
              const sort = document.querySelector('[data-audio-sort]');
              sort.value = 'name';
              sort.dispatchEvent(new Event('change'));
              const first = document.querySelector('[data-music-group]').dataset.musicGroup;
              const category = document.querySelector('[data-audio-category]');
              category.value = 'activities';
              category.dispatchEvent(new Event('change'));
              const group = document.querySelector('[data-music-group]:not([hidden])');
              const input = document.querySelector('#audio-playlists input');
              input.value = 'foraging';
              input.dispatchEvent(new Event('input'));
              return [
                first,
                group.open,
                document.querySelectorAll('[data-music-group]:not([hidden])').length,
                group.querySelector('[data-playlist]:not([hidden])').dataset.playlist
              ];
            }),
            ['activities', true, 1, 'activities/foraging']
          );
          await snap('filtered');
          await run(() => {
            const playlist = document.querySelector('[data-playlist="activities/foraging"]');
            playlist.open = false;
            playlist.querySelector('[data-playlist-add]').click();
          });
          await waitFor(() => !!document.querySelector('.song-picker[open]'));
          assert.equal(await run(() => document.querySelector('[data-playlist="activities/foraging"]').open), false);
          assert.ok(
            await run(() => {
              const box = document.querySelector('.song-picker').getBoundingClientRect();
              const results = document.querySelector('.song-results');
              return (
                Math.abs(box.left + box.width / 2 - innerWidth / 2) < 1 &&
                box.bottom <= innerHeight &&
                results.scrollHeight > results.clientHeight &&
                !results.textContent.includes('Fixture effect') &&
                results.querySelectorAll('input').length > 100
              );
            })
          );
          await snap('song-picker');
          if (width === 800 && theme === 'default') {
            assert.equal(
              await run(() => {
                const dialog = document.querySelector('.song-picker');
                const search = dialog.querySelector('[type=search]');
                search.value = 'Test Trio';
                search.dispatchEvent(new Event('input'));
                dialog.querySelector('[data-all]').click();
                search.value = 'Fixture music 125';
                search.dispatchEvent(new Event('input'));
                dialog.querySelector('.song-results input').click();
                search.value = '';
                search.dispatchEvent(new Event('input'));
                dialog.querySelector('[data-review]').click();
                return dialog.querySelectorAll('.song-results input:checked').length;
              }),
              4
            );
            await run(async () => {
              const bytes = await (await fetch('/api/music/media/menu')).arrayBuffer();
              const transfer = new DataTransfer();
              for (const name of ['First', 'Second'])
                transfer.items.add(new File([bytes], name + ' Pick.mp3', { type: 'audio/mpeg' }));
              const input = document.querySelector('.song-picker [type=file]');
              input.files = transfer.files;
              input.dispatchEvent(new Event('change', { bubbles: true }));
            });
            await waitFor(() => document.querySelectorAll('.song-results input:checked').length === 6);
            await snap('song-selection');
            await run(() => document.querySelector('.song-picker [data-add]').click());
            await waitFor(() =>
              document.querySelector('[data-playlist="activities/foraging"]').textContent.includes('Fixture music 125')
            );
            assert.equal(
              await run(
                async () => (await (await fetch('/api/music')).json()).assignments['activities/foraging'].length
              ),
              library.assignments['activities/foraging'].length + 6
            );
            await waitFor(() => !document.querySelector('.song-picker'));
            await run(() =>
              document.querySelector('[data-playlist="activities/foraging"] [data-playlist-add]').click()
            );
            await waitFor(() => !!document.querySelector('.song-picker[open]'));
            assert.equal(
              await run(() => document.querySelector('.song-results').textContent.includes('Fixture music 125')),
              false
            );
          }
          await run(() => document.querySelector('.song-picker [data-cancel]').click());
          await waitFor(() => !document.querySelector('.song-picker'));

          assert.ok(
            await run(() => {
              const center = selector => {
                const r = document.querySelector(selector).getBoundingClientRect();
                return r.x + r.width / 2;
              };
              return Math.abs(center('.music-manager') - center('.music-player')) < 1;
            }),
            'Audio center'
          );

          await run(() =>
            document
              .querySelector('[data-audio-jump=playlists]')
              .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
          );
          assert.equal(await run(() => document.activeElement.dataset.audioJump), 'music');
          assert.equal(
            await run(() => document.querySelectorAll('.music-manager [role=tabpanel]:not([hidden])').length),
            1
          );
          if (width === 1024) {
            for (const edge of [1300, 1299, 1201, 1200, 901, 900, 1024]) {
              win.setContentSize(edge, edge === 1024 ? 768 : 640);
              if (edge === 1201 || edge === 1024)
                await run(() => document.querySelector('[data-player-collapse]').click());
              await snap('resize-' + edge);
              assert.ok(
                await run(() => {
                  const page = document.querySelector('.music-manager').getBoundingClientRect();
                  const player = document.querySelector('.music-player').getBoundingClientRect();
                  return Math.abs(page.x + page.width / 2 - player.x - player.width / 2) < 1;
                }),
                'Music page alignment at ' + edge
              );
              if (edge === 1299) {
                await run(() => document.querySelector('.mobile-menu').click());
                assert.ok(
                  await run(
                    () => document.querySelector('.workspace').inert && !document.querySelector('#sidebar').inert
                  )
                );
                await run(() =>
                  document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
                );
                assert.ok(
                  await run(
                    () => !document.querySelector('.workspace').inert && document.querySelector('#sidebar').inert
                  )
                );
              }
              assert.ok(
                await run(() =>
                  [...document.querySelectorAll('.audio-tabs,.audio-tools,#audio-music .music-table-scroll')].every(
                    node => node.scrollWidth <= node.clientWidth + 1
                  )
                ),
                String(edge)
              );
              assert.equal(
                await run(() => document.querySelector('[role=tab][aria-selected=true]').dataset.audioJump),
                'music'
              );
              if (edge === 901) {
                await run(() => document.querySelector('[data-audio-jump=playlists]').click());
                await snap('narrow-playlists');
                await run(() => document.querySelector('[data-audio-jump=music]').click());
              }
            }
          }
          await snap('songs');
          await run(() => {
            if (!document.querySelector('#audio-music [aria-sort=ascending]'))
              document.querySelector('#audio-music [data-music-sort=title] button').click();
            const input = document.querySelector('#audio-music [data-audio-search]');
            input.value = 'zzzzzzzz';
            input.dispatchEvent(new Event('input'));
          });
          assert.equal(await run(() => document.querySelector('#audio-music [data-no-audio]').hidden), false);
          await run(() => document.querySelector('[data-now-playing-link]').click());
          await waitFor(() => document.activeElement.matches('#audio-music tr[data-music-track]:not([hidden])'));
          assert.equal(
            await run(() => document.querySelector('#audio-music [aria-sort=ascending]')?.dataset.musicSort),
            'title'
          );
          await run(() => document.querySelector('[data-audio-jump=playlists]').click());
          assert.equal(await run(() => document.querySelector('[data-audio-category]').value), 'activities');
          await run(() => document.querySelector('[data-audio-jump=music]').click());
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
              row.querySelector('[data-assign-track]').click();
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
              row.querySelector('[data-assign-track]').click();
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
          await run(() => document.querySelector('[data-show-combo]').click());
          assert.equal(await run(() => document.activeElement.dataset.volumeEvent), 'effect/foraging-combo');
          assert.ok(
            await run(() => {
              const slider = document.activeElement.getBoundingClientRect();
              return (
                slider.top >= document.querySelector('#audio-events .audio-tools').getBoundingClientRect().bottom &&
                slider.bottom <= document.querySelector('.music-player').getBoundingClientRect().top
              );
            })
          );
          await snap('combo-level');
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
  console.log('Preferences passed at three window sizes for', themes.join(', '));
  app.exit(0);
})().catch(error => {
  console.error(error);
  app.exit(1);
});
