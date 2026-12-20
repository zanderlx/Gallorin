import { openSongPicker } from './music-song-picker.js';
import { audioTabs, playlistTools, bindAudioViews } from './music-views.js';
import { confirmPlaylistRemoval } from './music-playlist-remove.js';
import { musicLibrarySections, rowPlay } from './music-library-table.js';
import { bindSongActions } from './music-song-actions.js';
import { bindMusicSorting } from './music-table-sort.js';
import { bindMusicDisclosures } from './music-disclosures.js';
import { escapeHTML as e, icon, html, raw, groups as navigationGroups } from './ui.js';
import { musicGroups, musicTracks, playlistSongs, formatMusicDuration } from './music-context.js';

const bindings = new WeakMap();
const chevron =
  '<span class="music-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>';

function songRows(library, context, tracks) {
  const ids = playlistSongs(library, context);
  if (!ids.length)
    return '<tr><td colspan="5" class="music-empty-playlist">No songs in this playlist. Using default song.</td></tr>';
  return ids
    .map((id, index) => {
      const track = tracks.get(id);
      if (!track) return '';
      return String(
        html`<tr data-music-track="${id}">${raw(rowPlay(track, index, context))}<td><strong>${track.name}</strong></td><td class="music-artist">${track.artist ?? 'Gallorin Studios'}</td><td class="music-duration">${raw(formatMusicDuration(track.durationSeconds))}</td><td class="music-row-actions"><button type="button" class="music-row-trash" data-playlist-remove="${context}" data-index="${index}" data-song-id="${id}" title="Remove from playlist" aria-label="Remove ${track.name} from playlist">${raw(icon('trash'))}</button></td></tr>`
      );
    })
    .join('');
}
function playlistCard(library, item, tracks) {
  const count = playlistSongs(library, item.id).length;
  return String(html`<details class="music-playlist" data-playlist="${item.id}">
    <summary><h3>${item.name}</h3><span class="music-playlist-count">${count} ${count === 1 ? 'song' : 'songs'}</span>
    <button type="button" class="icon-button playlist-add" data-playlist-add="${item.id}" aria-haspopup="dialog" title="Add songs to ${item.name}" aria-label="Add songs to ${item.name}">${raw(icon('plus'))}</button>
    ${raw(chevron)}</summary>
    <div class="music-playlist-body"><div class="music-table-scroll"><table class="music-table"><thead><tr><th scope="col" class="music-order">#</th><th scope="col">Title</th><th scope="col" class="music-artist">Artist</th><th scope="col" class="music-duration">Duration</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>${raw(songRows(library, item.id, tracks))}</tbody></table></div></div></details>`);
}
export function updateMusicRows(root, state) {
  if (!root) return;
  for (const row of root.querySelectorAll('[data-music-track]')) {
    const current = row.hasAttribute('data-sound-effect')
      ? (state?.activeEffectIds || []).includes(row.dataset.musicTrack)
      : !!state?.track?.id && row.dataset.musicTrack === state.track.id;
    if (row.classList.contains('is-current') !== current) {
      row.classList.toggle('is-current', current);
      if (current) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    }
  }
}
export function musicManagerPage(library, locations) {
  const groups = musicGroups(locations);
  const tracks = new Map(musicTracks(library).map(track => [track.id, track]));
  return (
    String(html`<section class="music-manager"><header class="music-heading"><h1>Music &amp; Sound Effects</h1>
      <button type="button" class="button primary music-audio-settings" data-audio-settings>${raw(icon('settings'))} Audio Settings</button></header>
      ${audioTabs()}
      <section data-library-kind="playlists" role="tabpanel" id="audio-playlists" aria-labelledby="tab-playlists">
      ${playlistTools(groups)}
      <div class="music-playlist-groups">`) +
    groups
      .map(
        group =>
          '<details class="music-group" data-music-group="' +
          e(group.id) +
          '"' +
          (group.id === 'general' ? ' open' : '') +
          '><summary><h2>' +
          icon(navigationGroups.find(section => section.title === group.name)?.icon || 'music') +
          e(group.name) +
          String(
            html`</h2><button type="button" class="icon-button music-scope-toggle" data-music-toggle-folder aria-label="Expand playlists in ${group.name}" title="Expand playlists in ${group.name}">${raw(icon('doubleChevron'))}</button><span class="music-group-count">`
          ) +
          group.items.length +
          ' playlist' +
          (group.items.length === 1 ? '' : 's') +
          '</span>' +
          chevron +
          '</summary><div class="music-group-playlists">' +
          group.items.map(item => playlistCard(library, item, tracks)).join('') +
          '</div></details>'
      )
      .join('') +
    '</div></section>' +
    musicLibrarySections(library) +
    '</section>'
  );
}
export function bindMusicManager(root, services, viewState) {
  bindings.get(root)?.abort();
  const controller = new AbortController();
  bindings.set(root, controller);
  const options = { signal: controller.signal };
  const refreshGroups = bindMusicDisclosures(root, controller.signal, { visibleOnly: true });
  const views = bindAudioViews(root, controller.signal, refreshGroups, viewState);
  bindMusicSorting(root, controller.signal);
  updateMusicRows(root, services.getPlaybackState?.());
  let busy = false;
  const redraw = () => {
    if (location.hash !== '#dev/music') return;
    const comboOpen = root.querySelector('[data-combo-sounds]').open;
    const opened = new Set(
      [...root.querySelectorAll('[data-music-group],[data-playlist]')]
        .filter(d => (d.dataset.expanding ? d.dataset.expanding === 'true' : d.open))
        .map(d => d.dataset.musicGroup || d.dataset.playlist)
    );
    // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
    root.innerHTML = musicManagerPage(services.getLibrary(), services.getLocations());
    root
      .querySelectorAll('[data-music-group],[data-playlist]')
      .forEach(d => (d.open = opened.has(d.dataset.musicGroup || d.dataset.playlist)));
    root.querySelector('[data-combo-sounds]').open = comboOpen;
    bindMusicManager(root, services, views);
  };
  bindSongActions(root, services, { signal: controller.signal, redraw });
  const run = async (fn, focusKey) => {
    if (busy) return;
    busy = true;
    root.setAttribute('aria-busy', 'true');
    root.querySelectorAll('button,select,input').forEach(el => (el.disabled = true));
    try {
      await fn();
      redraw();
    } catch (error) {
      services.notify(error.message, true);
      redraw();
    } finally {
      busy = false;
      root.removeAttribute('aria-busy');
      if (focusKey) root.querySelector(`[data-volume-event="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
    }
  };
  const save = async (context, ids) => {
    const library = services.getLibrary(),
      assignments = { ...library.assignments };
    if (ids === null) delete assignments[context];
    else assignments[context] = ids;
    await services.saveSettings(assignments, library.fadeSeconds);
  };
  root.addEventListener(
    'input',
    event => {
      if (event.target.matches('[data-effect-volume]'))
        event.target.nextElementSibling.textContent = event.target.value + '%';
    },
    options
  );
  let removalDialog;
  root.addEventListener(
    'keydown',
    event => {
      if (event.target.closest('.music-import') && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.target.closest('.music-import').querySelector('[data-music-import]').click();
      }
    },
    options
  );
  root.addEventListener(
    'change',
    event => {
      const target = event.target;
      if (target.matches('[data-effect-volume]')) {
        void run(
          () => services.setEventVolume(target.dataset.volumeEvent, Number(target.value)),
          target.dataset.volumeEvent
        );
      }
      if (target.matches('[data-music-import]'))
        void run(() => services.importFiles([...target.files], target.dataset.musicImport));
    },
    options
  );
  root.addEventListener(
    'click',
    event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.dataset.playlistAdd) return openSongPicker(button, services, controller.signal, redraw);
      if (button.dataset.previewSong)
        void services
          .preview(button.dataset.previewSong, button.dataset.playlistContext)
          .catch(error => services.notify(error.message, true));
      if (button.hasAttribute('data-audio-settings')) void services.openAudioSettings();
      if (button.dataset.playlistRemove && !removalDialog?.open)
        removalDialog = confirmPlaylistRemoval({
          library: services.getLibrary(),
          locations: services.getLocations(),
          context: button.dataset.playlistRemove,
          id: button.dataset.songId,
          signal: controller.signal,
          remove: (context, id) =>
            save(
              context,
              playlistSongs(services.getLibrary(), context).filter(song => song !== id)
            ),
          onRemoved: redraw,
          notify: services.notify
        });
    },
    options
  );
  root.addEventListener(
    'dblclick',
    event => {
      if (event.target.closest('button,a,input,select')) return;
      const row = event.target.closest('[data-music-track]'),
        button = row?.querySelector('[data-preview-song]');
      if (button)
        void services
          .preview(button.dataset.previewSong, button.dataset.playlistContext)
          .catch(error => services.notify(error.message, true));
    },
    options
  );
}
