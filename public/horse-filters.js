import { html, raw, icon } from './ui.js';
import { horseCardRank } from './horse-rank.js';

export function horseFilters(horses, catalog) {
  const species = [...new Set(horses.map(h => h.species))].sort((a, b) => a.localeCompare(b));
  const ranks = new Map(
    horses.map(h => {
      const rank = horseCardRank(h, catalog);
      return [rank.key, rank.label];
    })
  );
  return html`<button type="button" class="button secondary stable-filter-button" aria-haspopup="dialog" aria-controls="horse-filters" aria-label="Filter horses" title="Filter horses">${raw(icon('filter'))}<span hidden></span></button>
  <dialog id="horse-filters" aria-labelledby="horse-filter-title">
    <form method="dialog">
      <div class="dialog-top"><h2 id="horse-filter-title">Filter horses</h2>
        <button type="submit" class="icon-button" aria-label="Close filters">${raw(icon('close'))}</button>
      </div>
      <div class="horse-folder-form-body">
        <label class="zone-field">Species<select name="species"><option value="">All species</option>${species.map(name => html`<option>${name}</option>`)}</select></label>
        <label class="zone-field">Rarity<select name="rarity"><option value="">All rarities</option>${['cosmic', 'ultra-rare', 'rare', 'uncommon', 'common', 'none'].filter(key => ranks.has(key)).map(key => html`<option value="${key}">${ranks.get(key)}</option>`)}</select></label>
        <label class="zone-field">Gender<select name="gender"><option value="">All genders</option><option>Female</option><option>Male</option></select></label>
        <label><input type="checkbox" name="favorite"> Favorites only</label>
        <label><input type="checkbox" name="request"> Has Bond request</label>
        <label><input type="checkbox" name="grouped" checked> Group by folder</label>
        <div class="form-actions"><button type="button" class="button secondary" data-clear-filters>Clear filters</button>
        <button type="submit" class="button primary">Done</button></div>
      </div>
    </form>
  </dialog>`;
}

export function readHorseFilters(root) {
  const form = root.querySelector('#horse-filters form');
  if (!form) return { grouped: false, filters: {} };
  const { grouped, ...values } = Object.fromEntries(new FormData(form));
  const filters = Object.fromEntries(Object.entries(values).filter(([, value]) => value));
  return { grouped: Boolean(grouped), filters };
}

export function bindHorseFilters(root, redraw) {
  const dialog = root.querySelector('#horse-filters');
  if (!dialog) return;
  const button = root.querySelector('.stable-filter-button');
  const form = dialog.querySelector('form');
  const sort = root.querySelector('#horse-sort');
  let restoreCustom = false;
  sort.addEventListener('change', () => {
    restoreCustom = false;
  });
  button.onclick = () => dialog.showModal();
  const refresh = () => {
    const { grouped, filters } = readHorseFilters(root);
    const count = Object.keys(filters).length;
    const badge = button.querySelector('span');
    badge.hidden = !count;
    badge.textContent = count || '';
    button.title = count ? `Filter horses (${count} active)` : 'Filter horses';
    button.setAttribute('aria-label', button.title);
    sort.querySelector('[value=custom]').disabled = !grouped;
    if (!grouped && sort.value === 'custom') {
      restoreCustom = true;
      sort.value = 'name';
    } else if (grouped && restoreCustom) {
      sort.value = 'custom';
      restoreCustom = false;
    }
    root.querySelector('#horse-sort-help').textContent = grouped
      ? 'Choose Custom to drag horses into folders or reorder them.'
      : 'Turn on Group by folder in filters to use Custom order.';
    redraw();
  };
  form.onchange = refresh;
  form.querySelector('[data-clear-filters]').onclick = () => {
    const grouped = form.elements.grouped.checked;
    form.reset();
    form.elements.grouped.checked = grouped;
    refresh();
  };
}
