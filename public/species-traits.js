const expanded = new Map();
export function bindSpeciesTraits(root) {
  const search = root.querySelector('#trait-search');
  if (!search) return;
  const form = root.querySelector('#traits-form');
  const toggle = form.querySelector('[data-expand-traits]');
  const rows = () => [...form.querySelectorAll('.trait-editor-row')];
  const category = row => row.querySelector('[data-trait-category]').value;
  if (!expanded.has(form.dataset.id)) expanded.set(form.dataset.id, new Set());
  const open = expanded.get(form.dataset.id);
  const update = () => {
    const visible = rows().filter(row => !row.hidden);
    toggle.disabled = !visible.length;
    toggle.textContent = visible.every(row => row.open) ? 'Collapse all' : 'Expand all';
    form.querySelector('[data-no-traits]').hidden = !!visible.length || !search.value;
  };
  const filter = () => {
    const query = search.value.trim().toLowerCase();
    for (const row of rows()) {
      const field = row.querySelector('textarea');
      const name = category(row);
      const found = field.value.toLowerCase().indexOf(query);
      row.hidden = !!query && found < 0 && !name.toLowerCase().includes(query) && !!name;
      row.open = query ? !row.hidden : !name || open.has(name);
      row.querySelector('[data-jump]')?.remove();
      if (query && found >= 0) {
        const jump = document.createElement('button');
        jump.type = 'button';
        jump.dataset.jump = '';
        jump.className = 'text-button';
        jump.textContent = 'Go to match';
        jump.onclick = () => {
          const start = field.value.toLowerCase().indexOf(query);
          if (start < 0) return;
          field.focus({ preventScroll: true });
          field.setSelectionRange(start, start + query.length);
          const line = field.value.slice(0, start).split('\n').length - 1;
          const offset = field.getBoundingClientRect().top + line * parseFloat(getComputedStyle(field).lineHeight);
          window.scrollBy(0, offset - window.innerHeight / 2);
        };
        row.querySelector('summary').after(jump);
      }
    }
    update();
  };
  form.addEventListener(
    'toggle',
    event => {
      const row = event.target;
      if (!row.matches('.trait-editor-row')) return;
      if (!search.value.trim()) {
        if (row.open) open.add(category(row));
        else open.delete(category(row));
      }
      update();
    },
    true
  );
  form.addEventListener(
    'invalid',
    event => {
      const row = event.target.closest('.trait-editor-row');
      if (row) {
        row.hidden = false;
        row.open = true;
      }
    },
    true
  );
  toggle.onclick = () => {
    const visible = rows().filter(row => !row.hidden);
    const expand = visible.some(row => !row.open);
    for (const row of visible) row.open = expand;
    update();
  };
  search.oninput = filter;
  form.querySelector('[data-action="add-trait-category"]').onclick = () => {
    search.value = '';
    filter();
  };
  filter();
}
