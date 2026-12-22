import { html, raw, number, setHTML, icon } from './ui.js';
import { itemCount } from './store-items.js';
import {
  gardenPlots,
  nextPlot,
  ownedPlots,
  gardenPageSize,
  cropDescription,
  itemsPerHarvest,
  growthMinutes,
  secondsToHarvest,
  seeds,
  cropFamily
} from './orchard.js';
import { harvestIcon } from './harvest-icons.js';
import { HARVESTS } from './harvest-rewards.js';
import { foodSalePrice } from './item-sales.js';

function statusText(seconds) {
  if (!seconds) return 'Ready to pick';
  return `Ready in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function stage(tree, seconds, state) {
  if (!seconds) return 'ripe';
  if (tree.harvestedAt != null || seconds <= growthMinutes(state, tree.crop) * 20) return 'mature';
  return seconds > growthMinutes(state, tree.crop) * 40 ? 'seedling' : 'young';
}

function title(index, tree) {
  if (!index) return 'Permanent Apple Tree';
  return seeds.find(seed => seed.crop === (tree.crop ?? 'apple')).name.replace(/ Seed$/, '');
}

let page = 0;
function plot(tree, index, owned, next, state) {
  if (!owned.has(index)) {
    const available = index === next.index;
    return html`<button type="button" class="orchard-plot" data-slot="${index}" data-plot="" data-lock="${available ? 'next' : 'later'}" ${available ? '' : raw('disabled')}>
      <span class="orchard-bed" aria-hidden="true">${raw(icon(available ? 'coin' : 'lock'))}</span>
      <span class="plot-sign">Plot ${number(index + 1)}<small>${available ? 'Unlock · ' + number(next.price) + 'g' : 'Locked'}</small></span>
    </button>`;
  }
  if (!tree)
    return html`<button type="button" class="orchard-plot" data-plot="" data-slot="${index}">
          <span class="orchard-bed" aria-hidden="true">${raw(icon('plus'))}</span>
          <span class="plot-sign">Plant a seed</span>
        </button>`;
  const seconds = secondsToHarvest(tree, state);
  const fruit = harvestIcon(tree.crop === 'berry' ? 'strawberry' : cropFamily(tree.crop).id);
  return html`<button type="button" class="orchard-plot" data-slot="${index}" data-plot="${tree.id}" data-stage="${stage(tree, seconds, state)}">
    <span class="orchard-tree" data-crop="${tree.crop ?? 'apple'}" aria-hidden="true">${[fruit, fruit, fruit]}</span>
    <span class="plot-sign">${title(index, tree)}<small data-tree-status>${statusText(seconds)}</small></span>
  </button>`;
}

export function gardenPage(state) {
  const trees = gardenPlots(state);
  const owned = ownedPlots(state);
  const next = nextPlot(owned, state);
  const plotsPerPage = gardenPageSize(state);
  const pages = trees.length / plotsPerPage;
  page = Math.min(page, pages - 1);
  const start = page * plotsPerPage;
  const ready = trees.filter(tree => tree && !secondsToHarvest(tree, state)).length;
  return String(html`<div class="page-heading orchard-heading"><div class="garden-title"><h1>Garden</h1><button type="button" class="icon-button" data-garden-guide aria-label="Garden guide" title="Garden guide">${raw(icon('info'))}</button></div>
    <a class="button secondary" href="#town/store">General Store</a></div>
    <div class="orchard panel">
      <div class="orchard-field">
        ${trees.slice(start, start + plotsPerPage).map((tree, i) => plot(tree, start + i, owned, next, state))}
      </div>
      <div class="orchard-bar">
        <span>${number(owned.size)} plots owned · ${number(trees.filter(Boolean).length)} planted</span>
        ${pages > 1 ? html`<div class="orchard-pages"><button class="button secondary compact-action" data-turn="-1" ${page === 0 ? raw('disabled') : ''}>Previous</button> ${page + 1} / ${pages} <button class="button secondary compact-action" data-turn="1" ${page === pages - 1 ? raw('disabled') : ''}>Next</button></div>` : ''}
      </div>
      <div class="orchard-bar">
        <div><strong data-ready>${number(ready)} ready to harvest</strong>
        <div>Crops grow while you’re away.</div></div>
        <button class="button primary" data-action="harvest-all" ${ready ? '' : raw('disabled')}>Harvest All</button>
      </div>
    </div>
    <dialog class="panel inventory-operation orchard-dialog" aria-labelledby="plot-title"></dialog>`);
}

function purchasePlot(state, index) {
  const { price } = nextPlot(ownedPlots(state), state);
  const enough = state.gold >= price;
  return html`<h2 id="plot-title">Unlock plot ${number(index + 1)}?</h2>
    <p>Pay ${number(price)}g once. This plot stays yours when you change plants.</p>
    <p>${enough ? number(state.gold - price) + 'g left after purchase.' : 'You need ' + number(price - state.gold) + 'g more.'}</p>
    <div class="form-actions"><button type="button" class="button secondary" data-back>Cancel</button>
    <button type="button" class="button primary" data-action="buy-plot" data-slot="${index}" ${enough ? '' : raw('disabled')}>Unlock · ${number(price)}g</button></div>`;
}

function confirmChange(state, tree, index, seed) {
  const verb = seed ? 'Replace' : 'Remove';
  return html`<h2 id="plot-title">${verb} ${title(index, tree)}?</h2>
    <p>Ripe produce goes to Inventory. Unfinished growth and the original seed will be lost.</p>
    <p>${seed ? 'This uses 1 ' + seed.name + ' and starts a new ' + growthMinutes(state, seed.crop) + '-minute growing cycle.' : 'The plot stays unlocked.'}</p>
    <div class="form-actions"><button type="button" class="button secondary" data-back>Keep plant</button>
    <button type="button" class="button danger" data-action="${seed ? 'replace-plant' : 'clear-plot'}" data-slot="${index}" data-plant="${tree.id}" data-id="${seed?.id}">${verb} plant</button></div>`;
}

function seedPicker(state, index, replacing = false) {
  return html`<h2 id="plot-title">${replacing ? 'Choose a replacement' : 'Plant a seed'}</h2>
    ${seeds.map(
      item => html`<div class="seed-option">${harvestIcon(item.id)}<span>${item.name} · ${number(itemCount(state, item.id, item.type))} owned
    <small>${cropDescription(state, item.crop)}</small></span>
    <button type="button" class="button primary" ${replacing ? raw('data-select-seed') : raw('data-action="plant-seed"')} data-slot="${index}" data-id="${item.id}" aria-label="Plant ${item.name}" ${itemCount(state, item.id, item.type) ? '' : raw('disabled')}>${replacing ? 'Choose' : 'Plant'}</button></div>`
    )}
    <a class="button secondary" href="#town/store">Buy seeds</a>`;
}

function inspectPlant(tree, index, state) {
  const seconds = secondsToHarvest(tree, state);
  const produce = cropFamily(tree.crop).name.toLowerCase();
  const prices = HARVESTS[tree.crop ?? 'apple'].map(item => foodSalePrice({ ...item, type: 'food' }, state.settings));
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return html`<h2 id="plot-title">${title(index, tree)}</h2>
    <p data-countdown>${statusText(seconds)}</p>
    <p>${tree.plantedAt ? 'Planted ' + new Date(tree.plantedAt).toLocaleString() + '. ' : ''}${cropFamily(tree.crop).name} sell for ${number(low)}${high === low ? '' : '–' + number(high)}g each.</p>
    <button type="button" class="button primary" data-action="harvest-plot" data-id="${tree.id}" ${seconds ? raw('disabled') : ''}>Harvest ${number(itemsPerHarvest(state, tree.crop))} ${produce}</button>
    ${
      index
        ? html`<div class="garden-plant-actions"><button type="button" class="button secondary" data-replace>Replace plant</button>
    <button type="button" class="button secondary" data-clear>Remove plant</button></div>`
        : ''
    }`;
}

export function bindGarden(root, state, render) {
  const trees = gardenPlots(state);
  const start = page * gardenPageSize(state);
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
  function show(content) {
    setHTML(
      dialog,
      html`<form method="dialog">
      <button class="icon-button" aria-label="Close">${raw(icon('close'))}</button>
      ${content}
    </form>`
    );
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector('[data-back]') || dialog.querySelector('.icon-button')).focus();
  }
  root.querySelector('[data-garden-guide]').onclick = () => {
    selected = null;
    dialog.onclick = null;
    show(html`<h2 id="plot-title">Garden guide</h2>
      <p><strong>Plant.</strong> Buy seeds at the General Store and choose an empty plot. Unlock more plots with gold. The permanent apple tree is yours from the start.</p>
      <p><strong>Harvest.</strong> Plants regrow after picking. They keep growing even while the game is closed. Each item is drawn from the plant’s crop family. Common varieties drop more often by default.</p>
      <p><strong>Collect.</strong> Choose a ripe plant or use Harvest All to collect every ready plot across all pages. Produce goes to Inventory.</p>
      <p><strong>Replant.</strong> Replacing or removing a plant collects ripe produce. Unfinished growth is lost, and the plot stays yours.</p>`);
  };
  plots.forEach(
    (button, offset) =>
      (button.onclick = () => {
        const index = start + offset;
        selected = trees[index];
        const inspect = () => show(inspectPlant(selected, index, state));
        if (selected) inspect();
        else show(button.dataset.lock ? purchasePlot(state, index) : seedPicker(state, index));
        dialog.onclick = event => {
          const control = event.target.closest('button');
          if (!control) return;
          if (control.hasAttribute('data-back')) return selected ? inspect() : dialog.close();
          if (control.hasAttribute('data-replace')) show(seedPicker(state, index, true));
          if (control.hasAttribute('data-clear')) show(confirmChange(state, selected, index));
          if (control.hasAttribute('data-select-seed'))
            show(
              confirmChange(
                state,
                selected,
                index,
                seeds.find(seed => seed.id === control.dataset.id)
              )
            );
        };
      })
  );
  const timer = setInterval(() => {
    let ready = 0;
    trees.forEach((tree, index) => {
      if (!tree) return;
      const seconds = secondsToHarvest(tree, state);
      if (!seconds) ready++;
      const button = plots[index - start];
      if (!button) return;
      if (button.dataset.stage !== 'ripe') {
        button.dataset.stage = stage(tree, seconds, state);
        button.querySelector('[data-tree-status]').textContent = statusText(seconds);
      }
      if (dialog.open && selected === tree && dialog.querySelector('[data-countdown]')) {
        dialog.querySelector('[data-countdown]').textContent = statusText(seconds);
        dialog.querySelector('[data-action]').disabled = seconds > 0;
      }
    });
    all.disabled = !ready;
    root.querySelector('[data-ready]').textContent = number(ready) + ' ready to harvest';
  }, 1000);
  return () => clearInterval(timer);
}
