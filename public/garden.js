import { html, raw, number, setHTML, icon } from './ui.js';
import { itemCount, storeItems } from './store-items.js';
import { gardenPlots, plotsPerPage, applesPerHarvest, growthMinutes, secondsToHarvest, seedId } from './orchard.js';
import { harvestIcon } from './harvest-icons.js';
import { foodSalePrice } from './item-sales.js';

function statusText(seconds) {
  if (!seconds) return 'Ready to pick';
  return `Ready in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function stage(tree, seconds) {
  if (!seconds) return 'ripe';
  if (tree.harvestedAt != null || seconds <= growthMinutes * 20) return 'mature';
  return seconds > growthMinutes * 40 ? 'seedling' : 'young';
}

function title(index) {
  return index ? 'Apple Tree ' + number(index) : 'Permanent Apple Tree';
}

let page = 0;
function plot(tree, index) {
  if (!tree)
    return html`<button type="button" class="orchard-plot" data-plot="" data-slot="${index}">
          <span class="orchard-bed" aria-hidden="true">${raw(icon('plus'))}</span>
          <span class="plot-sign">Plot ${number(index + 1)}<small>Plant a seed</small></span>
        </button>`;
  const seconds = secondsToHarvest(tree);
  return html`<button type="button" class="orchard-plot" data-slot="${index}" data-plot="${tree.id}" data-stage="${stage(tree, seconds)}">
    <span class="orchard-tree" aria-hidden="true">${[1, 2, 3].map(() => harvestIcon('apple'))}</span>
    <span class="plot-sign">${title(index)}<small data-tree-status>${statusText(seconds)}</small></span>
  </button>`;
}

export function gardenPage(state) {
  const trees = gardenPlots(state);
  const pages = trees.length / plotsPerPage;
  page = Math.min(page, pages - 1);
  const start = page * plotsPerPage;
  const ready = trees.filter(tree => tree && !secondsToHarvest(tree)).length;
  const seeds = itemCount(state, seedId, 'materials');
  return String(html`<div class="page-heading orchard-heading"><h1>Garden</h1>
    <a class="button secondary" href="#inventory/food">${harvestIcon('apple')}${number(itemCount(state, 'apple', 'food'))} red apples owned</a></div>
    <div class="orchard panel">
      <div class="orchard-field">
        ${trees.slice(start, start + plotsPerPage).map((tree, i) => plot(tree, start + i))}
      </div>
      <div class="orchard-bar">
        <span>${number(seeds)} apple tree seeds</span>
        ${pages > 1 ? html`<div class="orchard-pages"><button class="button secondary compact-action" data-turn="-1" ${page === 0 ? raw('disabled') : ''}>Previous</button> ${page + 1} / ${pages} <button class="button secondary compact-action" data-turn="1" ${page === pages - 1 ? raw('disabled') : ''}>Next</button></div>` : ''}
      </div>
      <div class="orchard-bar">
        <div><strong data-ready>${number(ready)} ready to harvest</strong>
        <div>${applesPerHarvest} apples per tree every ${growthMinutes} minutes, even while away.</div></div>
        <button class="button primary" data-action="harvest-all" ${ready ? '' : raw('disabled')}>Harvest All</button>
      </div>
    </div>
    <dialog class="panel inventory-operation orchard-dialog" aria-labelledby="plot-title"></dialog>`);
}

function seedPicker(state, index) {
  const seeds = storeItems.filter(item => item.crop && (item.id === seedId || itemCount(state, item.id, item.type)));
  return html`<h2 id="plot-title">Plant a seed</h2>
    ${seeds.map(
      item => html`<div class="seed-option">${harvestIcon(item.id)}<span>${item.name} · ${number(itemCount(state, item.id, item.type))} owned
    <small>${item.id === seedId ? 'First harvest in ' + growthMinutes + ' minutes' : 'Not yet plantable'}</small></span>
    ${item.id === seedId && itemCount(state, item.id, item.type) ? html`<button type="button" class="button primary" data-action="plant-apple-tree" data-slot="${index}">Plant</button>` : ''}</div>`
    )}
    <a class="button secondary" href="#town/store">Buy seeds</a>`;
}

function inspectTree(tree, index, state) {
  const seconds = secondsToHarvest(tree);
  const price = foodSalePrice({ type: 'food', rarity: 'common' }, state.settings);
  return html`<h2 id="plot-title">${title(index)}</h2>
    <p data-countdown>${statusText(seconds)}</p>
    <p>${tree.plantedAt ? 'Planted ' + new Date(tree.plantedAt).toLocaleString() + '. ' : ''}Pick ${applesPerHarvest} red apples for taming or sell them for ${number(price)}g each.</p>
    <button type="button" class="button primary" data-action="harvest-apple-tree" data-id="${tree.id}" ${seconds ? raw('disabled') : ''}>Harvest ${applesPerHarvest} apples</button>`;
}

export function bindGarden(root, state, render) {
  const trees = gardenPlots(state);
  const start = page * plotsPerPage;
  for (const button of root.querySelectorAll('[data-turn]'))
    button.onclick = () => {
      page += Number(button.dataset.turn);
      render();
      root.querySelector('[data-plot]').focus();
    };
  const dialog = root.querySelector('.orchard-dialog');
  const plots = [...root.querySelectorAll('[data-plot]')];
  const all = root.querySelector('[data-action="harvest-all"]');
  let selected;
  plots.forEach((button, offset) =>
    button.addEventListener('click', () => {
      const index = start + offset;
      selected = trees[index];
      setHTML(
        dialog,
        html`<form method="dialog">
      <button class="icon-button" aria-label="Close" autofocus>${raw(icon('close'))}</button>
      ${selected ? inspectTree(selected, index, state) : seedPicker(state, index)}
    </form>`
      );
      dialog.showModal();
    })
  );
  const timer = setInterval(() => {
    let ready = 0;
    trees.forEach((tree, index) => {
      if (!tree) return;
      const seconds = secondsToHarvest(tree);
      if (!seconds) ready++;
      const button = plots[index - start];
      if (!button) return;
      if (button.dataset.stage !== 'ripe') {
        button.dataset.stage = stage(tree, seconds);
        button.querySelector('[data-tree-status]').textContent = statusText(seconds);
      }
      if (dialog.open && selected === tree) {
        dialog.querySelector('[data-countdown]').textContent = statusText(seconds);
        dialog.querySelector('[data-action]').disabled = seconds > 0;
      }
    });
    all.disabled = !ready;
    root.querySelector('[data-ready]').textContent = number(ready) + ' ready to harvest';
  }, 1000);
  return () => clearInterval(timer);
}
