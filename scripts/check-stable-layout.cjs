const { visualThemes, applyVisualTheme } = require('./visual-themes.cjs');
const assert = require('node:assert/strict');
const { writeFile } = require('node:fs/promises');
const { join } = require('node:path');

module.exports = async function checkLayout({ win, run, wait, directory, origin }) {
  console.log('Layout diagnostics:', directory);
  const capture = async name => {
    await new Promise(resolve => setTimeout(resolve, 300));
    await writeFile(join(directory, name + '.png'), (await win.webContents.capturePage()).toPNG());
  };
  await run(() => {
    const search = document.querySelector('#horse-search');
    const query = value => {
      search.value = value;
      search.dispatchEvent(new Event('input', { bubbles: true }));
    };
    query('Willow');
    if (!document.querySelector('[data-music-group=unfiled][open] .horse-card'))
      throw Error('Search did not reveal Willow');
    query('missing horse');
    if (!document.querySelector('.stable-results').textContent.includes('No horses match'))
      throw Error('Missing empty result');
    query('');
    if (
      document.querySelector('[data-music-group=unfiled]').open ||
      !document.querySelector('[data-music-group=favorites]').open
    )
      throw Error('Search changed saved folders');
    const slider = document.querySelector('#horse-grid-size');
    slider.value = '4';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-music-toggle-all]').click();
  });
  await wait(async () => {
    const { stableLayout } = await (await fetch('/api/state')).json();
    return stableLayout.columns === 4 && stableLayout.open.length === 2;
  });
  await win.loadURL(origin + '/?reload=layout#stable/all');
  await wait(
    () =>
      document.querySelector('#horse-grid-size')?.value === '4' &&
      document.querySelectorAll('[data-music-group][open]').length === 2
  );
  win.webContents.debugger.attach();
  await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
  const themes = await visualThemes();
  const { workAreaSize } = require('electron').screen.getPrimaryDisplay();
  console.log('Desktop work area:', workAreaSize);
  for (const theme of themes) {
    if (theme !== 'default') {
      await run(() => (location.hash = 'dev/appearance'));
      await wait(() => !!document.querySelector('.theme-grid'));
      await applyVisualTheme(win, theme);
      await run(() => (location.hash = 'stable/all'));
      await wait(() => !!document.querySelector('#horse-sort'));
    }
    assert.equal(await run(() => document.documentElement.dataset.theme), theme);
    await run(() => {
      const sort = document.querySelector('#horse-sort');
      if (sort.value === 'custom') {
        const grouped = document.querySelector('#horse-filters [name=grouped]');
        grouped.click();
        if (sort.value !== 'name' || !sort.querySelector('[value=custom]').disabled)
          throw Error('Flat mode needs an automatic sort');
        grouped.click();
        if (sort.value !== 'custom') throw Error('Switching views discarded custom order');
      }
      sort.value = 'name';
      sort.dispatchEvent(new Event('change', { bubbles: true }));
      if (
        document.querySelectorAll('[data-music-group]').length !== 2 ||
        document.querySelector('[data-folder-horse][draggable=true]')
      )
        throw Error('Sorting lost folders or allowed reordering');
      document.querySelector('.stable-filter-button').click();
      const form = document.querySelector('#horse-filters form');
      for (const name of ['gender', 'species', 'rarity']) {
        const field = form.elements[name];
        field.selectedIndex = 1;
        field.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (document.querySelector('.stable-filter-button span').textContent !== '3')
        throw Error('Wrong active filter count');
      form.querySelector('[data-clear-filters]').click();
      form.elements.favorite.click();
      if (
        document.querySelectorAll('.horse-card').length !== 1 ||
        !document.querySelector('.horse-card-open').textContent.includes('Ash')
      )
        throw Error('Favorites failed');
      form.elements.grouped.click();
      if (document.querySelector('.horse-folders') || !document.querySelector('[data-horse-folder-new]').hidden)
        throw Error('Flat grid failed');
      form.elements.grouped.click();
      form.querySelector('[data-clear-filters]').click();
      if (document.querySelectorAll('.horse-card').length !== 3 || !document.querySelector('.horse-folders'))
        throw Error('Reset failed');
      form.querySelector('.primary').click();
    });
    for (const [width, height] of [
      [workAreaSize.width, workAreaSize.height],
      [1920, 1080],
      [1440, 960],
      [1421, 768],
      [1420, 768],
      [1280, 800],
      [1201, 768],
      [1200, 768],
      [1101, 768],
      [1100, 768],
      [1024, 768],
      [901, 768],
      [900, 640],
      [800, 640]
    ]) {
      win.setContentSize(width, height);
      await new Promise(resolve => setTimeout(resolve, 150));
      for (let mode = 0; mode < 2; mode++) {
        const metrics = await run(() => {
          const sortField = document.querySelector('#horse-sort');
          sortField.value = sortField.value === 'custom' ? 'name' : 'custom';
          sortField.dispatchEvent(new Event('change', { bubbles: true }));
          const button = document.querySelector('.stable-filter-button');
          button.focus();
          const search = document.querySelector('#horse-search').getBoundingClientRect();
          const rect = button.getBoundingClientRect();
          if (
            document.documentElement.scrollWidth > innerWidth ||
            rect.right > innerWidth ||
            Math.abs(rect.top - search.top) > 4 ||
            document.activeElement !== button
          )
            throw Error('Toolbar layout or focus failed at ' + innerWidth);
          const player = document.querySelector('.music-player').getBoundingClientRect();
          const toolbar = document.querySelector('.collection-toolbar').getBoundingClientRect();
          const slider = document.querySelector('.stable-grid-control').getBoundingClientRect();
          const sort = document.querySelector('.stable-sort-controls').getBoundingClientRect();
          const gap = parseFloat(getComputedStyle(document.querySelector('.collection-toolbar')).columnGap);
          const toolsWidth = document.querySelector('.stable-view-controls').getBoundingClientRect().width;
          const wide = 200 + rect.right - search.right + gap + toolsWidth <= toolbar.width + 0.5;
          const collection = document.querySelector('#collection-grid').getBoundingClientRect();
          if (
            Math.abs(slider.bottom - sort.bottom) > 2 ||
            slider.right > sort.left ||
            (wide ? rect.right > slider.left || Math.abs(search.bottom - sort.bottom) > 2 : slider.top < search.bottom)
          )
            return {
              failure: 'Unexpected toolbar rows',
              viewport: innerWidth,
              toolbar: toolbar.toJSON(),
              search: search.toJSON(),
              slider: slider.toJSON(),
              sort: sort.toJSON()
            };
          const icons = [...document.querySelectorAll('.horse-folder-toolbar > button:not([hidden])')];
          return {
            singleRow: wide,
            custom: sortField.value === 'custom',
            width: search.width,
            leftInset: search.left - collection.left,
            rightInset: collection.right - sort.right,
            playerOffset: (toolbar.left + toolbar.right - player.left - player.right) / 2,
            iconWidths: icons.map(icon => icon.getBoundingClientRect().width)
          };
        });
        if (metrics.custom && [1920, 1440, 1280, 1024, 901, 800].includes(width)) {
          await wait(() => {
            const cards = [...document.querySelectorAll('[data-music-group][open] .horse-card')];
            return (
              cards.length === 3 &&
              cards.every(
                card => card.checkVisibility({ opacityProperty: true }) && card.getBoundingClientRect().height > 0
              )
            );
          });
          await capture(theme + '-' + width);
        }
        const context = `${theme} at ${width}px: ${JSON.stringify(metrics)}`;
        assert.ok(metrics.width >= 200 && metrics.width <= 480, context);
        assert.ok(
          Math.abs(metrics.leftInset) < 1 && Math.abs(metrics.rightInset) < 1 && Math.abs(metrics.playerOffset) < 1,
          context
        );
        if (width === 800 && metrics.custom) assert.ok(metrics.singleRow, context);
        assert.deepEqual(metrics.iconWidths, [44, 44, 44], context);
      }
      if (width === 800) {
        await run(() => document.querySelector('.stable-filter-button').click());
        await capture(theme + '-filters');
        await run(() => {
          const dialog = document.querySelector('#horse-filters');
          if (
            !dialog.open ||
            dialog.scrollWidth > dialog.clientWidth ||
            dialog.querySelector('.primary').getBoundingClientRect().bottom > innerHeight
          )
            throw Error('Filters clipped');
          dialog.close();
        });
      }
    }
    win.setContentSize(1440, 960);
  }
  win.webContents.debugger.detach();
};
