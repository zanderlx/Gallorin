import { closestHorseColor, horseColorName, families, spectrum } from './horse-colors.js';
import { html, icon, raw, setHTML } from './ui.js';

export function horseSwatch(label, value, attributes, showName = true) {
  const hex = closestHorseColor(value);
  const name = horseColorName(hex);
  return html`<button type="button" class="horse-swatch" data-horse-swatch="${label}" aria-haspopup="dialog" aria-label="${label} · ${name}" style="--swatch:${hex}"></button><input type="hidden" value="${hex}" ${attributes}>${showName ? html`<output class="horse-color-name">${name}</output>` : ''}`;
}
export function syncHorseSwatch(button) {
  const input = button.nextElementSibling;
  const name = horseColorName(input.value);
  button.style.setProperty('--swatch', input.value);
  button.setAttribute('aria-label', button.dataset.horseSwatch + ' · ' + name);
  const output = input.nextElementSibling;
  if (output?.matches('.horse-color-name')) output.textContent = name;
}

export function openHorseColorPicker(button) {
  const input = button.nextElementSibling;
  const dialog = document.createElement('dialog');
  dialog.className = 'horse-color-picker';
  dialog.setAttribute('aria-labelledby', 'horse-color-title');
  setHTML(
    dialog,
    html`<div class="dialog-top"><h2 id="horse-color-title">${button.getAttribute('aria-label')}</h2><button type="button" class="button secondary" data-cancel>Cancel</button></div>
<div class="horse-color-filters">
<label class="zone-field">Find a color<input autofocus type="search" placeholder="Color name"></label>
<label class="zone-field">Color family<select data-family><option value="">All colors</option>${families.map(f => html`<option>${f}</option>`)}</select></label>
<label class="zone-field">Sort by<select data-sort><option>Hue</option><option>Lightest</option><option>Darkest</option><option>Name</option></select></label>
</div><div class="horse-color-options"></div>
<div class="horse-color-pages"><button type="button" class="icon-button" aria-label="Previous colors">${raw(icon('arrow'))}</button><output></output><button type="button" class="icon-button" aria-label="Next colors">${raw(icon('arrow'))}</button></div>`
  );
  const search = dialog.querySelector('input');
  const family = dialog.querySelector('[data-family]');
  const order = dialog.querySelector('[data-sort]');
  const grid = dialog.querySelector('.horse-color-options');
  const [prev, next] = dialog.querySelectorAll('.horse-color-pages button');
  const size = 18;
  let page = Math.floor(spectrum.findIndex(c => c.hex === input.value) / size);
  function render() {
    const query = search.value.toLowerCase().replaceAll(' ', '');
    const list = spectrum.filter(
      c => (!family.value || family.value === families[c.family]) && c.name.toLowerCase().includes(query)
    );
    if (order.value === 'Lightest') list.sort((x, y) => y.L - x.L);
    if (order.value === 'Darkest') list.sort((x, y) => x.L - y.L);
    if (order.value === 'Name') list.sort((x, y) => x.name.localeCompare(y.name));
    const start = page * size;
    const visible = list.slice(start, start + size);
    setHTML(
      grid,
      html`${visible.map(c => html`<button type="button" data-preset="${c.hex}" aria-pressed="${c.hex === input.value}"><span style="background:${c.hex}">${c.hex === input.value ? raw(icon('check')) : ''}</span>${c.name}</button>`)}`
    );
    prev.disabled = !page;
    next.disabled = start + size >= list.length;
    dialog.querySelector('output').textContent = list.length
      ? start + 1 + '–' + (start + visible.length) + ' of ' + list.length
      : 'No matching colors';
  }
  dialog.oninput = () => {
    page = 0;
    render();
  };
  prev.onclick = () => {
    page--;
    render();
  };
  next.onclick = () => {
    page++;
    render();
  };
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
  grid.onclick = event => {
    const choice = event.target.closest('[data-preset]');
    if (!choice) return;
    input.value = choice.dataset.preset;
    syncHorseSwatch(button);
    dialog.close();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  grid.onkeydown = event => {
    const step = { ArrowUp: -6, ArrowDown: 6, ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = [...grid.children].indexOf(event.target) + step;
    if (index >= size && !next.disabled) {
      page++;
      render();
    } else if (index < 0 && !prev.disabled) {
      page--;
      render();
    } else if (index < 0 || index >= grid.children.length) return;
    grid.children[Math.min((index + size) % size, grid.children.length - 1)].focus();
  };
  dialog.onclose = () => dialog.remove();
  render();
  document.body.append(dialog);
  dialog.showModal();
}
