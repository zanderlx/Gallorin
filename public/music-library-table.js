import { escapeHTML as e, icon, html, raw } from './ui.js';
import { musicTracks, formatMusicDuration } from './music-context.js';
import {
  comboVolumeKey,
  foragingComboEvents,
  soundEffectGroups,
  isSoundEffect,
  soundEventVolume
} from './music-effects.js';
export const rowPlay = (track, index, context = '') =>
  String(
    html`<td class="music-order"><span class="music-index-control"><span class="music-row-number">${index + 1}</span><button type="button" class="music-row-play" data-preview-song="${track.id}"${context ? html` data-playlist-context="${context}"` : ''} title="Play" aria-label="Play ${track.name}">▶</button></span></td>`
  );
export function musicLibrarySections(library) {
  return ['music', 'effect']
    .map(kind => {
      const effect = kind === 'effect',
        tracks = musicTracks(library).filter(track => isSoundEffect(track) === effect);

      return (
        (effect ? soundEventTable(library, tracks) : '') +
        '<section class="music-library" data-library-kind="' +
        kind +
        '"><header class="music-all-heading"><h2>' +
        (effect ? 'All Sound Effects' : 'All Songs') +
        '</h2><label class="button secondary music-import" role="button" tabindex="0" title="' +
        (effect ? 'Import Sound Effects' : 'Import Music') +
        '" aria-label="' +
        (effect ? 'Import Sound Effects' : 'Import Music') +
        '">' +
        icon('download') +
        (effect ? ' Import sound effects' : ' Import music') +
        '<input type="file" data-music-import="' +
        kind +
        '" accept=".mp3,audio/mpeg" multiple hidden></label></header>' +
        String(
          html`<p class="music-help">Import one or more MP3 files. Open a ${effect ? 'sound’s' : 'song’s'} options and choose ${effect ? 'Assign to select sound events.' : 'Add to select playlists.'}</p>`
        ) +
        '<div class="music-table-scroll"><table class="music-table music-library-table" data-library-table="' +
        kind +
        '"><thead><tr><th scope="col" class="music-order">#</th><th scope="col">Title</th><th scope="col" class="music-artist">Artist</th><th scope="col" class="music-duration">Duration</th>' +
        '<th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
        tracks
          .map(
            (t, index) =>
              '<tr data-music-track="' +
              e(t.id) +
              '"' +
              (effect ? ' data-sound-effect' : '') +
              '>' +
              rowPlay(t, index) +
              '<td><strong>' +
              e(t.name) +
              '</strong></td><td class="music-artist">' +
              e(t.artist) +
              '</td><td class="music-duration">' +
              formatMusicDuration(t.durationSeconds) +
              '</td>' +
              '<td class="music-row-actions"><button type="button" class="music-row-options" data-song-options="' +
              e(t.id) +
              '" aria-haspopup="menu" aria-expanded="false" title="Options" aria-label="Options for ' +
              e(t.name) +
              '">' +
              icon('more') +
              '</button></td></tr>'
          )
          .join('') +
        (!tracks.length
          ? '<tr><td colspan="' +
            5 +
            '" class="music-empty-playlist">No ' +
            (effect ? 'sound effects' : 'songs') +
            ' in this library.</td></tr>'
          : '') +
        '</tbody></table></div></section>'
      );
    })
    .join('');
}

function volumeControl(key, name, track, level, mixed = false) {
  return html`<label class="effect-volume"><input type="range" min="0" max="100" step="1" value="${level}" data-effect-volume="${track?.id || ''}" data-volume-event="${key}" aria-label="${name} sound effect volume"${!track ? ' disabled' : ''}><output>${mixed ? 'Mixed' : level + '%'}</output></label>`;
}

function soundEventTable(library, tracks) {
  const assigned = event => tracks.find(track => (library.assignments?.[event.id] || []).includes(track.id));
  const events = soundEffectGroups.flatMap(group => group.items).filter(item => !foragingComboEvents.includes(item));
  const levels = foragingComboEvents
    .filter(assigned)
    .map(event => soundEventVolume(library, event.id, assigned(event)));
  const mixed = new Set(levels).size > 1;
  const table = (
    items,
    combo
  ) => html`<div class="music-table-scroll"><table class="music-table music-library-table" data-library-table="${combo ? 'combo' : 'sound-events'}">
    <thead><tr><th scope="col" class="music-order">#</th><th scope="col" class="music-event">Event</th><th scope="col" class="music-sound-effect">Sound Effect</th>${combo ? '' : html`<th scope="col" class="music-effect-volume">Volume</th>`}<th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${items.map((event, index) => {
      const track = assigned(event);
      return html`<tr data-music-track="${track?.id || ''}" data-sound-effect data-sound-event="${event.id}">
        ${track ? raw(rowPlay(track, index, event.id)) : html`<td class="music-order"><span class="music-row-number">${index + 1}</span></td>`}
        <td class="music-event">${event.name}</td><td class="music-sound-effect">${track?.name || 'None'}</td>
        ${combo ? '' : html`<td class="music-effect-volume">${volumeControl(event.id, event.name, track, soundEventVolume(library, event.id, track))}</td>`}
        <td class="music-row-actions"><button type="button" class="music-row-options" data-song-options="${track?.id || ''}" data-sound-event="${event.id}" aria-haspopup="menu" aria-expanded="false" title="Options" aria-label="Options for ${event.name}">${raw(icon('more'))}</button></td></tr>`;
    })}</tbody></table></div>`;
  return String(html`<section class="music-library" data-library-kind="events">
    <header class="music-all-heading"><h2>Sound Events</h2></header>
    <p class="music-help">Choose Edit in an event’s options to replace its sound or silence it.</p>
    ${table(events, false)}
    <div class="combo-controls">
      <div class="combo-level"><h3>Foraging Combo</h3>${volumeControl(comboVolumeKey, 'Foraging Combo', foragingComboEvents.map(assigned).find(Boolean), levels[0] ?? 100, mixed)}</div>
      ${mixed ? html`<p>Moving this slider replaces the different volumes across all 12 steps.</p>` : ''}
      <details data-combo-sounds><summary>Customize 12 combo sounds</summary>${table(foragingComboEvents, true)}</details>
    </div></section>`);
}
