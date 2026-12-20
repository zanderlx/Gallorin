import { html, setHTML, icon, raw } from './ui.js';
import { musicTracks, playlistSongs, formatMusicDuration } from './music-context.js';
import { isSoundEffect } from './music-effects.js';
import { limits } from './limits.js';

export function availableSongs(library, playlist) {
  const existing = new Set(playlistSongs(library, playlist));
  return musicTracks(library).filter(song => !isSoundEffect(song) && !existing.has(song.id));
}

export function openSongPicker(trigger, services, signal, redraw) {
  const context = trigger.dataset.playlistAdd;
  const name = trigger.closest('[data-playlist]').querySelector('h3').textContent;
  const dialog = document.createElement('dialog');
  dialog.className = 'music-song-dialog song-picker';
  dialog.setAttribute('aria-labelledby', 'song-picker-title');
  setHTML(
    dialog,
    html`<header><h2 id="song-picker-title">Add songs to ${name}</h2>
   <button type="button" class="music-dialog-close" aria-label="Close" data-cancel>${raw(icon('close'))}</button></header>
 <div class="song-filters">
 <label>Find songs<input type="search" placeholder="Title or artist…" autofocus></label>
 <label>Sort by<select><option value="name">Title</option><option value="artist">Artist</option><option value="durationSeconds">Duration</option></select></label>
 <button type="button" class="button secondary" data-import>Import MP3s</button>
 <input type="file" accept=".mp3,audio/mpeg" multiple hidden>
 </div>
 <div class="song-bulk"><button type="button" class="text-button" data-all></button>
 <button type="button" class="text-button" data-clear>Clear selection</button>
 <label><input type="checkbox" data-review> Selected only</label></div>
 <div class="song-results"></div>
 <div class="song-picker-note">Imports stay in All Songs even if you cancel.</div>
 <div role="alert" class="music-song-error"></div>
 <footer class="music-dialog-actions"><output aria-live="polite"></output>
 <button type="button" class="button secondary" data-cancel>Cancel</button>
 <button type="button" class="button primary" data-add>Add songs</button></footer>`
  );
  const q = selector => dialog.querySelector(selector);
  const list = q('.song-results'),
    search = q('[type=search]'),
    order = q('select'),
    review = q('[data-review]'),
    files = q('[type=file]');
  const all = q('[data-all]'),
    add = q('[data-add]'),
    clear = q('[data-clear]'),
    error = q('[role=alert]');
  const selected = new Set();
  const capacity = limits.playlistSongs - playlistSongs(services.getLibrary(), context).length;
  let songs = availableSongs(services.getLibrary(), context);
  let matches = [],
    busy = false,
    modified = false;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  function update() {
    const full = selected.size >= capacity;
    const remaining = matches.filter(song => !selected.has(song.id)).length;
    all.textContent = 'Select results (' + matches.length + ')';
    all.disabled = busy || !remaining || remaining + selected.size > capacity;
    clear.disabled = busy || !selected.size;
    add.disabled = busy || !selected.size;
    q('output').textContent = selected.size + ' selected' + (full ? ' · Playlist full' : '');
    for (const box of list.querySelectorAll('input')) {
      box.checked = selected.has(box.value);
      box.disabled = busy || (!box.checked && full);
    }
  }
  function render() {
    const term = search.value.trim().toLowerCase();
    matches = songs.filter(
      song => (!review.checked || selected.has(song.id)) && (song.name + ' ' + song.artist).toLowerCase().includes(term)
    );
    matches.sort((a, b) => {
      const key = order.value;
      const diff =
        key === 'durationSeconds' ? (a[key] ?? Infinity) - (b[key] ?? Infinity) : collator.compare(a[key], b[key]);
      return diff || collator.compare(a.name, b.name);
    });
    setHTML(
      list,
      html`${
        matches.length
          ? matches.map(
              song => html`<label>
     <input type="checkbox" value="${song.id}"><span>${song.name}</span><small>${song.artist}</small><small>${formatMusicDuration(song.durationSeconds)}</small>
   </label>`
            )
          : html`<p>${!songs.length ? 'All library songs are already in this playlist.' : review.checked && !selected.size ? 'No songs selected.' : 'No matching songs.'}</p>`
      }`
    );
    list.scrollTop = 0;
    update();
  }
  search.oninput = order.onchange = review.onchange = render;
  list.onchange = event => {
    const box = event.target;
    if (box.checked) selected.add(box.value);
    else selected.delete(box.value);
    if (review.checked) {
      const next = box.closest('label').nextElementSibling || box.closest('label').previousElementSibling;
      box.closest('label').remove();
      matches = matches.filter(song => song.id !== box.value);
      if (next) next.querySelector('input').focus();
      else {
        render();
        review.focus();
      }
    }
    update();
  };
  all.onclick = () => {
    for (const song of matches) selected.add(song.id);
    update();
  };
  clear.onclick = () => {
    selected.clear();
    review.checked = false;
    render();
  };
  function setBusy(value) {
    busy = value;
    dialog.querySelectorAll('input,button,select').forEach(el => (el.disabled = value));
    update();
  }
  q('[data-import]').onclick = () => files.click();
  files.onchange = async () => {
    if (!files.files.length) return;
    setBusy(true);
    error.textContent = '';
    const before = new Set(songs.map(song => song.id));
    try {
      await services.importFiles([...files.files], 'music');
    } catch (err) {
      error.textContent = err.message;
    } finally {
      files.value = '';
      songs = availableSongs(services.getLibrary(), context);
      const imported = songs.filter(song => !before.has(song.id));
      if (imported.length) {
        modified = true;
        search.value = '';
        review.checked = true;
        for (const song of imported.slice(0, capacity - selected.size)) selected.add(song.id);
        if (selected.size === capacity)
          error.textContent += ' Playlist limit reached. Check your selection before adding.';
      }
      setBusy(false);
      render();
    }
  };
  add.onclick = async () => {
    setBusy(true);
    error.textContent = '';
    try {
      await services.addSongs(context, [...selected]);
      modified = true;
      dialog.close();
      services.notify(`${selected.size} ${selected.size === 1 ? 'song' : 'songs'} added to ${name}.`);
    } catch (err) {
      error.textContent = err.message;
      setBusy(false);
    }
  };
  const dismiss = () => {
    dialog.close();
    dialog.remove();
  };
  signal.addEventListener('abort', dismiss, { once: true });
  dialog.oncancel = event => {
    if (busy) event.preventDefault();
  };
  for (const button of dialog.querySelectorAll('[data-cancel]')) button.onclick = () => dialog.close();
  dialog.onclose = () => {
    signal.removeEventListener('abort', dismiss);
    dialog.remove();
    if (signal.aborted || !modified) return;
    redraw();
    document.querySelector(`[data-playlist-add="${CSS.escape(context)}"]`)?.focus({ preventScroll: true });
  };
  render();
  document.body.append(dialog);
  dialog.showModal();
}
