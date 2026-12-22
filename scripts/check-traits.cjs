// Run with: node_modules/.bin/electron scripts/check-traits.cjs
// For a scroll-only regression check, append --scroll-only (no CRUD, zones, or screenshots).
// For control alignment only, append --layout-only.
// All saves and Chromium storage live in a fresh temporary directory.
const { app, BrowserWindow } = require('electron');
const { mkdir, writeFile } = require('node:fs/promises');
const { createRunDirectory } = require('./lib/run-directory.cjs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const scrollOnly = process.argv.includes('--scroll-only');
const started = performance.now();

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('mute-audio');
app.on('window-all-closed', () => {});
const deadline = setTimeout(() => {
  console.error('Traits smoke timed out');
  app.exit(1);
}, 60000);
(async () => {
  const directory = createRunDirectory('gallorin-traits-smoke-');
  app.setPath('userData', directory);
  process.env.HORSE_DATA_DIR = join(directory, 'data');
  process.env.PORT = '0';
  await app.whenReady();
  const backend = await import(pathToFileURL(resolve(__dirname, '../server.js')).href);
  const origin = await backend.serverReady;
  const result = await fetch(origin + '/api/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({
      type: 'save-profile',
      payload: { name: 'Trait tester', about: 'i<3horses', avatarSeed: 11 }
    })
  });
  if (!result.ok) throw new Error(await result.text());
  const window = new BrowserWindow({
    show: false,
    width: 1440,
    height: 1100,
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  window.webContents.setAudioMuted(true);
  if (!window.webContents.isAudioMuted()) throw new Error('UI checks must remain muted');
  const errors = [];
  window.webContents.on('console-message', details => {
    if (details.level === 'error') errors.push(details.message);
  });
  await window.loadURL(origin + '/#dev/traits');
  const run = async fn => {
    const result = await window.webContents.executeJavaScript(
      '(async()=>{try{return {value:await (' + fn.toString() + ')()}}catch(error){return {failure:error.stack}}})()'
    );
    if (result.failure) throw new Error(result.failure);
    return result.value;
  };
  const wait = async fn => {
    for (let i = 0; i < 100; i++) {
      if (await run(fn)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Timed out: ' + fn.toString());
  };
  const finish = async label => {
    if (errors.length) throw new Error(errors.join('\n'));
    window.destroy();
    await backend.closeGameServer();
    clearTimeout(deadline);
    console.log(
      `${label} passed in ${((performance.now() - started) / 1000).toFixed(2)}s (muted). Isolated data: ${directory}`
    );
    app.exit(0);
  };
  await wait(() => !!document.querySelector('.species-manager'));
  if (process.argv.includes('--species-navigation')) {
    await run(() => {
      const get = s => document.querySelector(s);
      const search = get('#definition-search');
      search.value = 'rare';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      const group = get('[data-filter="groupBy"]');
      group.value = 'tier';
      group.dispatchEvent(new Event('change', { bubbles: true }));
      const tier = get('[data-filter="tier"]');
      tier.value = '2';
      tier.dispatchEvent(new Event('change', { bubbles: true }));
      if (document.querySelectorAll('.definition-list details').length !== 1) throw Error('Incorrect rarity groups');
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      const row = document.activeElement;
      if (row.dataset.rarityTier !== '2') throw Error('Arrow navigation missed matching species');
      row.click();
      get('#species-tab-traits').click();
      if (
        get('#definition-search').value !== 'rare' ||
        get('[data-filter="tier"]').value !== '2' ||
        !get('.definition-list details .selected')
      )
        throw Error('Lost species browser state');
      const query = get('#trait-search');
      query.value = get('[data-trait-values]').value.split('\n')[0];
      query.dispatchEvent(new Event('input', { bubbles: true }));
      if (!get('details[open] [data-jump]') || get('#species-tab-overview').disabled)
        throw Error('Search should reveal traits without dirtying the form');
      get('[data-action="species-preview"]').click();
      get('dialog[open] [data-gallery-close]').click();
      get('#species-tab-palettes').click();
      get('[data-action="palette-group-toggle"]').click();
      get('#assigned-only').click();
      if (get('[data-zone-palette-choice]:not(:checked)')) throw Error('Assigned filter includes unchecked choices');
      get('#species-palettes-form [type=reset]').click();
      get('#species-tab-overview').click();
      get('.species-match button').click();
      globalThis.originalSpecies = get('.species-manager').dataset.speciesId;
      get('[popovertarget="species-actions"]').click();
      get('#species-actions [data-action="duplicate-definition"]').click();
      const name = get('#definition-form [name=name]');
      if (!name.value.endsWith(' copy') || get('#definition-form').dataset.id) throw Error('Invalid duplicate draft');
      globalThis.newName = name.value;
      name.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: 's', bubbles: true }));
    });
    await wait(() => !!document.querySelector('.species-manager').dataset.speciesId);
    await run(async () => {
      const { catalog } = await (await fetch('/api/state')).json();
      const copy = catalog.species.find(s => s.name === globalThis.newName);
      const original = catalog.species.find(s => s.id === globalThis.originalSpecies);
      if (!copy || copy.id === original.id || JSON.stringify(copy.traits) !== JSON.stringify(original.traits))
        throw Error('Duplicate did not preserve traits');
    });
    window.setContentSize(800, 640);
    await wait(() => !!document.querySelector('.species-switch').offsetWidth);
    await run(() => {
      document
        .querySelector('.species-switch')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true }));
      if (!document.querySelector('#species-browser:popover-open')) throw Error('Ctrl+F did not open drawer');
      document.querySelector('.definition-list details button').click();
      if (document.querySelector('#species-browser:popover-open') || !document.activeElement.matches('.species-switch'))
        throw Error('Drawer selection did not restore focus');
    });
    await finish('Species navigation and duplication');
    return;
  }
  if (process.argv.includes('--species-list-case-only')) {
    await run(() => {
      const row = document.querySelector('.species-manager .definition-list-item');
      if (getComputedStyle(row).textTransform !== 'none') throw new Error('Species list still forces uppercase');
      if (!/[a-z]/.test(row.querySelector('strong').innerText)) throw new Error('Species name is not title case');
      if (!row.querySelector('small').innerText.includes(' Traits')) throw new Error('Trait count is not title case');
    });
    await finish('Species list title case check');
    return;
  }
  if (process.argv.includes('--species-palettes-only')) {
    await run(() => document.querySelector('#species-tab-palettes').click());
    await wait(() => !!document.querySelector('#species-palettes-form'));
    for (const width of [1200, 1000, 1440]) {
      window.setSize(width, 1100);
      await window.webContents.executeJavaScript(
        'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))'
      );
      await run(() => {
        const form = document.querySelector('#species-palettes-form');
        const controls = [
          ...form.querySelectorAll(
            '.zone-palette-controls input, .zone-palette-controls select, .zone-palette-controls button'
          )
        ].map(el => el.getBoundingClientRect());
        const columns = getComputedStyle(form.querySelector('.zone-palette-controls')).gridTemplateColumns.split(
          ' '
        ).length;
        const rows = columns === 2 ? [controls.slice(0, 2), controls.slice(2)] : [controls];
        if (rows.some(row => row.some(rect => Math.abs(rect.bottom - row[0].bottom) > 1)))
          throw new Error('Responsive palette controls lost their alignment');
      });
    }
    await run(() => {
      const form = document.querySelector('#species-palettes-form');
      if (form.querySelector('details')) throw new Error('Species palettes should be inline');
      const controls = [
        ...form.querySelectorAll(
          '.zone-palette-controls input, .zone-palette-controls select, .zone-palette-controls button'
        )
      ].map(el => el.getBoundingClientRect());
      if (controls.some(rect => Math.abs(rect.bottom - controls[0].bottom) > 1))
        throw new Error('Species palette controls should share one aligned row');
      const toggle = form.querySelector('[data-action="zone-toggle-all"]');
      toggle.click();
      if (!form.querySelector('[name="palettePool"]:checked')) throw new Error('Select all failed');
      const search = form.querySelector('#zone-palette-search');
      search.value = 'no matching palette';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      if (!form.querySelector('[name="palettePool"]:checked')) throw new Error('Search lost selections');
      toggle.click();
      if (form.querySelector('[name="palettePool"]:checked')) throw new Error('Unselect all missed filtered palettes');
      form.querySelector('[type="reset"]').click();
    });
    await wait(() => !!document.querySelector('#species-palettes-form'));
    await run(() => {
      const form = document.querySelector('#species-palettes-form');
      const choice = form.querySelector('[data-zone-palette-choice]');
      const sort = form.querySelector('#zone-palette-sort');
      sort.value = 'name';
      sort.dispatchEvent(new Event('change', { bubbles: true }));
      const direction = form.querySelector('[data-action="zone-palette-sort-direction"]');
      direction.click();
      if (direction.dataset.direction !== 'desc') throw new Error('Palette direction did not change');
      const type = form.querySelector('#zone-palette-type');
      if (type.options.length > 1) {
        type.selectedIndex = 1;
        type.dispatchEvent(new Event('change', { bubbles: true }));
        type.selectedIndex = 0;
        type.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const currentChoice = form.querySelector(`[data-zone-palette-choice="${choice.dataset.zonePaletteChoice}"]`);
      document.body.dataset.paletteTestId = currentChoice.dataset.zonePaletteChoice;
      document.body.dataset.paletteTestChecked = String(!currentChoice.checked);
      currentChoice.click();
      form.querySelector('[type="submit"]').click();
    });
    await wait(() => !!document.querySelector('#species-palettes-form [type="submit"][hidden]'));
    await run(() => document.querySelector('#species-tab-overview').click());
    await wait(() => !!document.querySelector('#definition-form'));
    await run(() => document.querySelector('#species-tab-palettes').click());
    await wait(() => !!document.querySelector('#species-palettes-form'));
    await run(() => {
      const choice = document.querySelector(`[data-zone-palette-choice="${document.body.dataset.paletteTestId}"]`);
      if (String(choice.checked) !== document.body.dataset.paletteTestChecked)
        throw new Error('Saved palette selection was lost');
    });
    await finish('Species palette controls and save check');
    return;
  }
  if (process.argv.includes('--nav-scrollbar-only')) {
    await run(() => {
      const root = document.documentElement;
      const original = root.style.getPropertyValue('--gold-soft');
      const nav = document.querySelector('#sidebar nav');
      try {
        root.style.setProperty('--gold-soft', '#12AB34');
        const first = getComputedStyle(nav).scrollbarColor;
        root.style.setProperty('--gold-soft', '#BA43CD');
        const second = getComputedStyle(nav).scrollbarColor;
        if (!first || first === second) throw new Error('Navigation scrollbar does not follow theme colors');
      } finally {
        if (original) root.style.setProperty('--gold-soft', original);
        else root.style.removeProperty('--gold-soft');
      }
    });
    await finish('Navigation scrollbar theme check');
    return;
  }
  if (process.argv.includes('--layout-only')) {
    await run(() => {
      const search = document.querySelector('#definition-search').getBoundingClientRect();
      const sort = document.querySelector('.species-filter-toggle').getBoundingClientRect();
      const tab = document.querySelector('#species-tab-overview').getBoundingClientRect();
      const list = document.querySelector('.species-manager .library-list-panel').getBoundingClientRect();
      const details = document.querySelector('.species-manager #species-tab-panel').getBoundingClientRect();
      if (sort.left < search.right) throw new Error('Filter is not right of Search');
      if (Math.abs(search.top - sort.top) > 1 || Math.abs(sort.top - tab.top) > 1)
        throw new Error('Search, sort and species tabs are not aligned');
      if (Math.abs(list.top - details.top) > 1) throw new Error('Species list and details panels are not aligned');
      if (Math.abs(tab.left - details.left) > 1)
        throw new Error('Species tabs are not at the left edge of the details');
      const fields = ['name', 'rarityTier', 'event'].map(name =>
        document.querySelector(`.species-manager [name="${name}"]`).getBoundingClientRect()
      );
      if (fields.some(field => Math.abs(field.top - fields[0].top) > 1) || fields[2].left < fields[1].right)
        throw new Error('Name, Rarity and Group fields are not aligned in order');
    });
    for (const width of [800, 1024, 1100, 1101, 1280, 1440]) {
      window.setContentSize(width, width === 800 ? 640 : 768);
      await run(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if ((await run(() => innerWidth)) !== width) throw new Error('Did not resize to ' + width);
      await run(() => {
        const rect = s => document.querySelector(s).getBoundingClientRect();
        const browse = rect('.species-switch');
        const create = rect('.species-manager [data-action="new-definition"]');
        if (innerWidth <= 1100) {
          if (
            !browse.width ||
            browse.right > create.left ||
            Math.abs(browse.top - create.top) > 1 ||
            document.querySelector('.species-switch').textContent.trim() !== 'Browse Species'
          )
            throw Error('Compact species actions must share a row');
        } else if (browse.width) throw Error('Duplicate desktop navigation');
        const form = document.querySelector('#definition-form');
        const name = form.querySelector('[name="name"]').value;
        if (form.querySelector('h2') || !name)
          throw Error('Only the Name field should identify the species in Overview');
        for (const tab of ['traits', 'palettes', 'zones', 'overview']) {
          document.querySelector('#species-tab-' + tab).click();
          const tabs = rect('.species-tabs');
          const menu = rect('[popovertarget="species-actions"]');
          if (!menu.width || menu.left < tabs.right || menu.top < tabs.top - 1 || menu.bottom > tabs.bottom + 1)
            throw Error('Misaligned species menu on ' + tab);
          if (tab !== 'overview' && !document.querySelector('#species-tab-panel h2').textContent.includes(name))
            throw Error('Missing species context on ' + tab);
        }
      });
    }
    await finish('Species control layout check');
    return;
  }
  if (process.argv.includes('--trait-controls-only')) {
    await run(() => {
      if (document.querySelector('.species-detail-heading h2')) throw new Error('Redundant species heading remains');
      document.querySelector('[data-action="species-tab"][data-tab="traits"]').click();
      if (!document.querySelector('#trait-search')) throw new Error('Missing trait search');
      const add = document.querySelector('[data-action="add-trait-category"]');
      if (add.closest('form')?.id !== 'traits-form') throw new Error('Add category is outside the Traits card');
      add.click();
      const category = document.querySelector('#trait-rows').lastElementChild.querySelector('[data-trait-category]');
      category.value = 'Control test';
      category.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#traits-form button[type="reset"]').click();
      if (
        document.querySelector('#trait-rows').lastElementChild.querySelector('[data-trait-category]').value ===
        'Control test'
      )
        throw new Error('Cancel retained the test category');
    });
    await finish('Traits controls check');
    return;
  }
  if (scrollOnly) {
    await run(() => {
      const list = document.querySelector('.species-manager .definition-list');
      const selected = document.querySelector('.species-manager').dataset.speciesId;
      list.scrollTop = 360;
      const scroll = list.scrollTop;
      if (scroll <= 0) throw new Error('Species list did not scroll');
      list.children[6].click();
      if (Math.abs(document.querySelector('.species-manager .definition-list').scrollTop - scroll) > 1)
        throw new Error('Species selection reset list scrolling');
      [...document.querySelectorAll('.species-manager .definition-list-item')]
        .find(row => row.dataset.id === selected)
        .click();
      if (Math.abs(document.querySelector('.species-manager .definition-list').scrollTop - scroll) > 1)
        throw new Error('Repeated species selection reset list scrolling');
    });
    await finish('Species scroll check');
    return;
  }
  await run(() => {
    if (location.hash !== '#dev/species') throw new Error('Legacy traits route did not redirect');
    if (document.querySelector('#sidebar a[href="#dev/traits"]'))
      throw new Error('Standalone traits navigation remains');
    const sort = document.querySelector('#species-sort');
    const selected = document.querySelector('.species-manager').dataset.speciesId;
    sort.value = 'rarity';
    sort.dispatchEvent(new Event('change', { bubbles: true }));
    const rank = [4, 3, 2, 1, 0];
    const ranks = [...document.querySelectorAll('.species-manager .definition-list-item')].map(row =>
      rank.indexOf(Number(row.dataset.rarityTier))
    );
    if (ranks.some((value, i) => i > 0 && value < ranks[i - 1])) throw new Error('Species rarity sorting failed');
    if (document.querySelector('.species-manager').dataset.speciesId !== selected)
      throw new Error('Sorting changed the selected species');
    sort.value = 'name';
    sort.dispatchEvent(new Event('change', { bubbles: true }));
    const list = document.querySelector('.species-manager .definition-list');
    list.scrollTop = 360;
    const scroll = list.scrollTop;
    if (scroll <= 0) throw new Error('Species list did not scroll');
    list.children[6].click();
    if (Math.abs(document.querySelector('.species-manager .definition-list').scrollTop - scroll) > 1)
      throw new Error('Species selection reset list scrolling');
    [...document.querySelectorAll('.species-manager .definition-list-item')]
      .find(row => row.dataset.id === selected)
      .click();
    if (Math.abs(document.querySelector('.species-manager .definition-list').scrollTop - scroll) > 1)
      throw new Error('Repeated species selection reset list scrolling');
    document.querySelector('.species-manager .definition-list').scrollTop = 0;
    document.querySelector('[data-action="species-tab"][data-tab="traits"]').click();
  });
  await wait(() => !!document.querySelector('#traits-form'));
  await run(() => {
    document.querySelector('[data-action="add-trait-category"]').click();
    const row = document.querySelector('#trait-rows').lastElementChild;
    row.querySelector('input').value = 'Smoke category';
    const values = row.querySelector('textarea');
    values.value = 'Smoke trait\nSecond trait';
    values.dispatchEvent(new Event('input', { bubbles: true }));
    if (!document.querySelector('.species-tabs [data-tab=overview]').disabled)
      throw new Error('Species switch could lose edits');
    document.querySelector('#traits-form').requestSubmit();
  });
  await wait(
    () =>
      !!document.querySelector('.species-tabs [data-tab=overview]') &&
      !document.querySelector('.species-tabs [data-tab=overview]').disabled
  );
  await run(async () => {
    const data = await (await fetch('/api/state')).json();
    const species = data.catalog.species.find(s => s.id === document.querySelector('#traits-form').dataset.id);
    if (species.traits['Smoke category']?.length !== 2) throw new Error('Create did not persist');
    const row = [...document.querySelectorAll('.trait-category-card')].find(
      r => r.querySelector('input').value === 'Smoke category'
    );
    const values = row.querySelector('textarea');
    values.value = 'Renamed trait';
    values.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#traits-form').requestSubmit();
  });
  await wait(() => !document.querySelector('.species-tabs [data-tab=overview]').disabled);
  await run(() => {
    const row = [...document.querySelectorAll('.trait-category-card')].find(
      r => r.querySelector('input').value === 'Smoke category'
    );
    if (row.querySelector('textarea').value !== 'Renamed trait') throw new Error('Rename did not persist');
    row.querySelector('textarea').value = '';
    row.querySelector('textarea').dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#traits-form').requestSubmit();
  });
  await wait(() => !document.querySelector('.species-tabs [data-tab=overview]').disabled);
  await run(() => {
    if (document.querySelector('[data-action="load-supplied-traits"]')) throw new Error('Manual trait loading remains');
    document.querySelector('[data-action="add-trait-category"]').click();
    document.querySelector('#traits-form button[type="reset"]').click();
    if (document.querySelector('.species-tabs [data-tab=overview]').disabled)
      throw new Error('Cancel did not restore species switching');
    if ([...document.querySelectorAll('.trait-category-card')].some(r => !r.querySelector('input').value))
      throw new Error('Cancel kept draft category');
  });
  const output = join(directory, 'screenshots');
  await mkdir(output, { recursive: true });
  const capture = async name => {
    await run(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await writeFile(join(output, name), (await window.webContents.capturePage()).toPNG());
  };
  await run(() => {
    document.activeElement.blur();
    scrollTo(0, 0);
  });
  await capture('traits-desktop.png');
  await run(() => document.querySelector('[data-action="species-tab"][data-tab="zones"]').click());
  await capture('species-spawning.png');
  await run(() => {
    const assign = document.querySelector('[data-action="species-assign"]');
    if (!assign) throw new Error('Missing unassigned zone');
    globalThis.assignment = document.querySelector('#species-zone').value;
    assign.click();
    const species = document.querySelector('.species-manager').dataset.speciesId;
    const row = [...document.querySelectorAll('[data-zone-species]')].find(el => el.dataset.zoneSpecies === species);
    if (!row?.querySelector('input').checked || !row.closest('details').open)
      throw new Error('Assignment did not reveal and select the current species');
    document.querySelector('#zone-form').requestSubmit();
  });
  await wait(
    () =>
      !document.querySelector('dialog[open]') &&
      [...document.querySelectorAll('[data-action="species-open-zone"]')].some(
        b => b.dataset.id === globalThis.assignment
      )
  );
  await run(() => {
    const edit = document.querySelector('[data-action="species-open-zone"]');
    if (!edit) throw new Error('Species spawning overview is empty');
    globalThis.expectedZone = edit.dataset.id;
    edit.click();
  });
  await wait(() => !!document.querySelector('#zone-form'));
  await run(() => {
    if (document.querySelector('#zone-form').dataset.id !== globalThis.expectedZone)
      throw new Error('Opened wrong zone');
    if (location.hash !== '#dev/species') throw new Error('Zone editor left Species');
    document.querySelector('#zone-form').closest('dialog').close();
  });
  await wait(() => !!document.querySelector('.species-manager'));
  await run(() => document.querySelector('[data-action="species-tab"][data-tab="overview"]').click());
  await run(async () => {
    const data = await (await fetch('/api/state')).json();
    globalThis.zoneSnapshot = zones =>
      JSON.stringify(
        zones
          .map(zone => ({
            id: zone.id,
            enabled: zone.enabled,
            speciesPool: [...zone.speciesPool].sort(),
            creatures: [...(zone.creatures || [])].sort((a, b) => a.speciesId.localeCompare(b.speciesId))
          }))
          .sort((a, b) => a.id.localeCompare(b.id))
      );
    globalThis.zonesBefore = globalThis.zoneSnapshot(data.catalog.locations);
    const description = document.querySelector('.species-manager [name="description"]');
    description.value = 'Overview smoke edit';
    description.dispatchEvent(new Event('input', { bubbles: true }));
    if (!document.querySelector('[data-tab="traits"]').disabled)
      throw new Error('Tab switch could lose overview edits');
    document.querySelector('#definition-form').requestSubmit();
  });
  await wait(
    () => !!document.querySelector('[data-tab="traits"]') && !document.querySelector('[data-tab="traits"]').disabled
  );
  await run(async () => {
    const data = await (await fetch('/api/state')).json();
    if (globalThis.zoneSnapshot(data.catalog.locations) !== globalThis.zonesBefore)
      throw new Error('Overview save changed zone assignments');
    if (document.querySelector('.species-manager [name="description"]').value !== 'Overview smoke edit')
      throw new Error('Overview save failed');
    scrollTo(0, 0);
  });
  await capture('species-overview.png');
  await run(() => {
    document.querySelector('[data-action="species-tab"][data-tab="traits"]').click();
    scrollTo(0, 0);
  });
  window.setSize(700, 1000);
  await wait(() => document.querySelector('#sidebar').getBoundingClientRect().right <= 1);
  if (await run(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Narrow viewport overflows');
  await capture('traits-narrow.png');
  await finish('Traits UI smoke');
})().catch(error => {
  console.error(error);
  app.exit(1);
});
