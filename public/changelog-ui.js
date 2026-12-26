import { html, icon, raw, setHTML } from './ui.js';
import { parseChangelog } from './changelog.js';
export function createChangelog({ loadSource, getVersion }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'changelog-dialog';
  dialog.setAttribute('aria-labelledby', 'changelog-title');
  setHTML(
    dialog,
    html`
    <header class="changelog-header">
      <h2 id="changelog-title">Changelog</h2>
      <button type="button" class="button secondary" data-close-changelog aria-label="Close changelog" title="Close changelog">${raw(icon('close'))}</button>
    </header>
    <nav class="changelog-pages" aria-label="Release history" hidden>
      <button type="button" class="button secondary" data-newer>&lsaquo; Newer</button>
      <select aria-label="Version"></select>
      <button type="button" class="button secondary" data-older>Older &rsaquo;</button>
    </nav>
    <div class="changelog-content" tabindex="0" role="region" aria-label="Release notes"></div>
  `
  );
  document.body.append(dialog);
  const body = dialog.querySelector('.changelog-content');
  const pages = dialog.querySelector('.changelog-pages');
  const selector = pages.querySelector('select');
  const newer = pages.querySelector('[data-newer]');
  const older = pages.querySelector('[data-older]');
  let entries;
  let initialIndex;
  let loading = false;
  const appendText = (parent, tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  };
  const showPage = index => {
    const entry = entries[index];
    selector.selectedIndex = index;
    const focused = document.activeElement;
    newer.disabled = index === 0;
    older.disabled = index === entries.length - 1;
    if ((focused === newer && newer.disabled) || (focused === older && older.disabled)) selector.focus();
    const section = document.createElement('section');
    section.className = 'changelog-release';
    if (entry.title) appendText(section, 'h3', entry.title);
    entry.summary.forEach(text => appendText(section, 'p', text));
    let phase = null;
    for (const category of entry.sections) {
      if (!category.items.length) continue;
      if (category.phase && category.phase !== phase)
        appendText(section, 'h4', category.phase, 'changelog-timeline-title');
      phase = category.phase || null;
      appendText(section, phase ? 'h5' : 'h4', category.name);
      const list = document.createElement('ul');
      if (category.groups) {
        for (const group of category.groups) {
          const item = document.createElement('li');
          appendText(item, 'strong', group.name);
          const changes = document.createElement('ul');
          group.items.forEach(text => appendText(changes, 'li', text));
          item.append(changes);
          list.append(item);
        }
      } else category.items.forEach(text => appendText(list, 'li', text));
      section.append(list);
    }

    body.replaceChildren(section);
    body.scrollTop = 0;
    body.setAttribute('aria-label', 'Release notes for v' + entry.version);
  };
  newer.onclick = () => showPage(selector.selectedIndex - 1);
  older.onclick = () => showPage(selector.selectedIndex + 1);
  selector.onchange = () => showPage(selector.selectedIndex);
  const open = async () => {
    dialog.showModal();
    if (entries) return showPage(initialIndex);
    if (loading) return;
    loading = true;
    body.textContent = 'Loading changelog…';
    try {
      const [source, version] = await Promise.all([loadSource(), getVersion()]);
      const releases = parseChangelog(source);
      const groups = new Map();
      for (const entry of releases) {
        const series = entry.version.startsWith('0.')
          ? 'Legacy'
          : 'v' + entry.version.slice(0, entry.version.lastIndexOf('.')) + '.x';
        if (!groups.has(series)) groups.set(series, []);
        const status =
          entry.date === 'Unreleased' ? 'Upcoming' : entry.date + (entry.version === version ? ' · Current' : '');
        groups.get(series).push(html`<option value="${entry.version}">v${entry.version} · ${status}</option>`);
      }
      setHTML(
        selector,
        html`${Array.from(groups, ([label, options]) => html`<optgroup label="${label}">${options}</optgroup>`)}`
      );
      entries = releases;
      initialIndex = Math.max(
        0,
        entries.findIndex(entry => entry.version === version)
      );
      pages.hidden = false;
      showPage(initialIndex);
    } catch {
      body.textContent = 'Could not load the changelog. Close and reopen this window to retry.';
    } finally {
      loading = false;
    }
  };
  dialog.querySelector('[data-close-changelog]').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  return open;
}
