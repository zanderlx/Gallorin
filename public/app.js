import { rateKey } from './cosmic-rules.js';
import { cosmicHud } from './cosmic-hud.js';
import { openHorseColorPicker } from './horse-color-picker.js';
import { bindSpeciesBrowser, filterSpecies, rememberSpeciesScroll, initSpeciesKeys } from './species-browser.js';
import { speciesPaletteNames } from './species-palette-rules.js';
import { traitGalleryPage, bindTraitGallery, openTraitGallery } from './trait-gallery.js';
import { setProvidedHorseArtwork } from './art.js';
import { watchRequests } from './bond-dialog.js';
import { careItemsPage, bindCareItems } from './care-items.js';
import { bindHorseFilters, readHorseFilters } from './horse-filters.js';
import { bindHorseFolders } from './horse-folders.js';
import { bindTextButtonSounds } from './button-sounds.js';
import { regularEyes } from './cosmic-types.js';
import { bindEncounterCooldown } from './encounter-cooldown.js';
import { bindPagePanel } from './context-panel.js';
import { bindNavigationDisclosures } from './navigation-disclosures.js';
import { createMusicPlayer } from './music-player.js';
import { createChangelog } from './changelog-ui.js';
import { horseOverrideControls, bindHorseUpdates } from './horse-updates.js';
import { createGoldFeedback } from './gold-feedback.js';
import { openEmojiPicker } from './emoji-picker.js';
import { createDefinitionTransfers } from './definition-transfer.js';
import { createPaletteTransfers } from './palette-transfer.js';
import { palettesManagerPage, createPaletteEditor, bindPaletteLibrary } from './palettes-manager.js';
import { updateZonePalettes, syncZonePaletteChoice } from './zone-palettes.js';
import { syncZoneSelectionButtons, setZoneSelection, zoneAllSelected } from './zone-selection.js';
import { developerPage, bindDeveloper } from './developer-settings.js';
import { harvestIcon } from './harvest-icons.js';
import { bindInventory } from './inventory.js';
import { generalStorePage, bindStore, browseCareSupplies } from './general-store.js';
import { questBoardPage, bindQuestBoard } from './quest-board.js';
import { careStatus, careRules } from './care-rules.js';
import { careObjectives, questPeriods, questPreviews, questsDue } from './quest-rules.js';
import { gardenPlants, secondsToHarvest } from './orchard.js';
import { gardenPage, bindGarden } from './garden.js';
import { foragingPage, bindForaging } from './foraging.js';
import { handleInvalidHex, validHex, hexInputValue, protectHexSelection } from './hex-inputs.js';
import { raritiesManagerPage, readRaritySettings, syncRarityControls } from './rarities-manager.js';
import { defaultRaritySettings, rarityNames, raritySettings } from './rarity-settings.js';
import { horseCardRank } from './horse-rank.js';
import { tamingCost } from './taming.js';
import { saleQuoteBreakdown } from './sale-quote.js';
import { horseSalePrice } from './sale-pricing.js';
import { personalityForm, togglePersonalities } from './personalities-manager.js';
import { closePersonalityEditor } from './personality-editor.js';
import { eyesManagerPage, createEyeEditor, updateEyeGrid, labelEyeColors } from './eyes-manager.js';
import {
  mutationsManagerPage,
  createMutationEditor,
  updateMutationGrid,
  toggleMutations
} from './mutations-manager.js';
import { readTraitsForm, traitRow, syncTraitRows, keepTraitArrowOnLine } from './traits-editor.js';
import {
  speciesManagerPage,
  syncSpeciesControls,
  updateSpeciesSort,
  speciesDeleteConfirmation
} from './species-manager.js';
import { createHorseTransfers } from './horse-transfer-ui.js';
import { startHorseRename } from './horse-inline-name.js';
import { createHorseDialogs } from './horse-dialogs.js';
import {
  card,
  icon,
  sidebar,
  navigationSection,
  escapeHTML as e,
  number,
  setHTML,
  appendHTML,
  raw,
  html
} from './ui.js';
import { wildPage, stablePage, collectionCards, savesPage, plannedPage, routeTitle } from './pages.js';
import { profileContent } from './profile.js';
import { bindCare } from './horse-care.js';
import { bindProfileTabs, selectProfileTab } from './profile-layout.js';
import { bindHorseArtViewer } from './horse-art-viewer.js';
import { locationsFor, newZoneDraft, randomZone, validateZone } from './zones.js';
import {
  zoneEditorPage,
  zoneEditorForm,
  createZoneEditor,
  syncZoneEditor,
  updateZoneSpecies,
  applyZonePreset
} from './zone-editor.js';
import { draftDefinition, validateDefinition } from './definitions.js';
import {
  editorRoutes,
  libraryEditorPage,
  readDefinitionForm,
  colorControl,
  applyWebsiteTheme
} from './library-editor.js';
import { keeperPage, avatarSVG } from './keeper.js';
import {
  trackForms,
  updateFormState,
  formSignature,
  formBaseline,
  restoreBaseline,
  setFormStatus
} from './form-state.js';

let state,
  catalog,
  defaults,
  appVersion,
  busy = false;
let stableLayout = { columns: 5, open: ['favorites'] };
let layoutWrite = Promise.resolve();
function saveStableLayout(next) {
  if (JSON.stringify(next) === JSON.stringify(stableLayout)) return;
  stableLayout = next;
  layoutWrite = layoutWrite
    .then(() => request('/api/stable-layout', next))
    .catch(() => notify('Could not save layout preferences.', true));
}
const panelPreferences = {
  get: key => stableLayout.panels?.[key],
  set: (key, value) => saveStableLayout({ ...stableLayout, panels: { ...stableLayout.panels, [key]: value } })
};
function rememberFolders(grid) {
  if (!grid.querySelector('.horse-folders:not([data-filtered])') || grid.classList.contains('horse-drag-active'))
    return;
  const open = [...grid.querySelectorAll('[data-music-group]')]
    .filter(folder => (folder.dataset.expanding ? folder.dataset.expanding === 'true' : folder.open))
    .map(folder => folder.dataset.musicGroup);
  saveStableLayout({ ...stableLayout, open });
}
let foraging;
const forageLayoutObserver = new ResizeObserver(syncResponsiveMenu);
let selectedSpeciesId,
  speciesTab = 'overview',
  speciesSort = 'rarity',
  speciesSortDirection = 'asc';
let route = location.hash.slice(1) || 'wilds/aetherion';
let routeVersion = 0,
  pendingDeletion;
const openGroups = new Set();
let pageCleanup = () => {};
const $ = selector => document.querySelector(selector);
const main = $('#main');
initSpeciesKeys(main);
const musicPlayer = createMusicPlayer({
  notify,
  getLocations: () => (catalog && state ? locationsFor(catalog, state) : [])
});
bindTextButtonSounds(
  document,
  () => musicPlayer.playEvent('effect/button-click'),
  error => notify(error.message, true)
);
const openChangelog = createChangelog({
  loadSource: async () => (await request('/api/changelog')).changelog,
  getVersion: () => appVersion
});
document.addEventListener('click', event => {
  if (event.target.closest('#game-menu')) {
    if (window.desktopMenu) window.desktopMenu.openGameMenu();
    else document.dispatchEvent(new Event('gallorin-audio-settings'));
  }
  if (event.target.closest('#sidebar-changelog')) void openChangelog();
});
bindProfileTabs();
const horseArtViewer = bindHorseArtViewer();
const profile = $('#profile');
const prepareCare = bindCare(profile, { getState: () => state, action, inspect });
const confirmation = $('#confirm');
const personalityCreation = document.createElement('dialog');
personalityCreation.className = 'personality-creation-dialog';
personalityCreation.setAttribute('aria-label', 'Create Personality');
document.body.append(personalityCreation);
personalityCreation.addEventListener('close', () => {
  if (!personalityCreation.open) personalityCreation.replaceChildren();
});
personalityCreation.addEventListener('cancel', event => {
  event.preventDefault();
  closePersonalityEditor(personalityCreation.querySelector('form'), () => personalityCreation.close());
});
const eyeEditor = createEyeEditor(
  draft => libraryEditorPage('eyes', catalog, state, draft),
  () => regularEyes(catalog.eyes)
);
const definitionTransfers = Object.fromEntries(
  ['eyes', 'mutations'].map(kind => [
    kind,
    createDefinitionTransfers(kind, {
      getCatalog: () => catalog,
      openDraft: draft => showDefinition(kind, draft),
      notify
    })
  ])
);
const paletteTransfers = createPaletteTransfers({
  getCatalog: () => catalog,
  openDraft: draft => showDefinition('palettes', { ...draft, imported: true }),
  notify
});
const paletteEditor = createPaletteEditor(draft => libraryEditorPage('palettes', catalog, state, draft));
const mutationEditor = createMutationEditor(draft => libraryEditorPage('mutations', catalog, state, draft));
const zoneEditor = createZoneEditor(draft => zoneEditorForm(catalog, draft));

const horseUpdates = bindHorseUpdates({
  root: profile,
  getState: () => state,
  getCatalog: () => catalog,
  preview: (payload, signal) => request('/api/action', { type: 'preview-horse-updates', payload }, signal),
  apply: (payload, signal) => action('apply-horse-updates', payload, signal),
  onApplied: () => {
    render();
    if (profile.open) inspect(profile.dataset.horseId);
  }
});

const horseDialogs = createHorseDialogs({
  getState: () => state,
  findHorse,
  save: action,
  notify,
  onSaved: async (id, kind) => {
    if (kind === 'catch') {
      profile.close();
      render();
      main.focus({ preventScroll: true });
    } else {
      render();
      inspect(id);
    }
  }
});
const horseTransfers = createHorseTransfers({
  getCatalog: () => catalog,
  getState: () => state,
  save: action,
  notify,
  onImported: () => {
    render();
  }
});
async function request(path, body, signal) {
  const response = await fetch(
    path,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }
      : { signal }
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to save. Please try again.');
  return result;
}
const updateCosmics = cosmicHud(notify);
let checkingCosmics = false;
async function checkCosmics(entering = false) {
  if (!entering && checkingCosmics) return;
  const version = routeVersion;
  const zone = route.startsWith('wilds/') ? route.split('/')[1] : null;
  const before = state;
  checkingCosmics = true;
  try {
    const status = await request('/api/action', {
      type: 'cosmic-status',
      payload: { zone, known: state.encounters[zone]?.map(h => h.id) }
    });
    if (version !== routeVersion || before !== state) return;
    state.waitingCosmics = status.waiting;
    const horses = state.encounters[zone];
    if (horses && status.arrivals.length) {
      const previous = { ...state, encounters: { ...state.encounters, [zone]: [...horses] } };
      for (const horse of status.arrivals) {
        if (horses.some(h => h.id === horse.id)) continue;
        horses.push(horse);
        // Leave the current inspection, keyboard focus and search cooldown intact.
        const grid = main.querySelector('.encounters .horse-grid');
        if (!entering && grid) appendHTML(grid, raw(card(horse, state, 'wild', catalog)));
      }
      if (!entering) void musicPlayer.spawnEffects(previous, state, zone).catch(error => notify(error.message, true));
    }
    updateCosmics(state, catalog);
  } finally {
    checkingCosmics = false;
  }
}
const showGoldChange = createGoldFeedback();
const updateEncounterCooldown = bindEncounterCooldown(
  () => state,
  () => {
    void musicPlayer.playEvent('effect/respawn-ready').catch(error => notify(error.message, true));
  }
);
async function action(type, payload, signal) {
  return (await actionWithResult(type, payload, signal)).state;
}
async function actionWithResult(type, payload, signal) {
  const result = await request('/api/action', { type, payload }, signal);
  const goldChange = result.state.gold - state.gold;
  const previousState = state;
  state = result.state;
  if (
    type.startsWith('care-') &&
    route === 'stable/all' &&
    $('#collection-grid') &&
    (JSON.stringify(previousState.bonds?.offers) !== JSON.stringify(state.bonds?.offers) ||
      previousState.horses.find(h => h.id === payload.id)?.skills.bond.level !==
        state.horses.find(h => h.id === payload.id)?.skills.bond.level)
  )
    updateStableSort(undefined, { animate: false });
  updateTownBadges();
  updateEncounterCooldown();
  if (route.startsWith('wilds/'))
    void musicPlayer
      .spawnEffects(previousState, state, route.split('/')[1])
      .catch(error => notify(error.message, true));
  if (type === 'sell') void musicPlayer.playEvent('effect/horse-sold').catch(error => notify(error.message, true));
  showGoldChange(goldChange);
  if (result.catalog) catalog = result.catalog;
  updateCosmics(state, catalog);
  return result;
}
function notify(message, error = false, onDismiss) {
  const toast = document.createElement('div');
  toast.className = `notification-toast ${error ? 'error' : ''}`;
  setHTML(toast, html`${message}`);
  toast.setAttribute('role', error ? 'alert' : 'status');
  $('#toast').append(toast);
  setTimeout(
    () => {
      toast.remove();
      onDismiss?.();
    },
    error ? 8000 : 4500
  );
}
const pendingHarvest = [];
let visibleHarvest = 0;
function notifyHarvest(items) {
  pendingHarvest.push(...items);
  showNextHarvest();
}
function showNextHarvest() {
  while (visibleHarvest < 7 && pendingHarvest.length) {
    const { id, name, count, art } = pendingHarvest.shift();
    const message = html`<span class="harvest-notice"><span>Added to Inventory: </span>${harvestIcon(art ?? id)}<span>${name} ×${number(count)}.</span></span>`;
    visibleHarvest++;
    notify(message, false, () => {
      visibleHarvest--;
      showNextHarvest();
    });
  }
}
let gardenBadgeTimer;
function updateGardenBadge() {
  clearTimeout(gardenBadgeTimer);
  const now = Date.now();
  const remaining = gardenPlants(state).reduce(
    (soonest, tree) => Math.min(soonest, secondsToHarvest(tree, state, now)),
    Infinity
  );
  const badge = $('#sidebar .garden-badge');
  if (remaining > 0) {
    badge?.remove();
    gardenBadgeTimer = setTimeout(updateGardenBadge, Math.min(remaining * 1000, 2147483647));
    return;
  }
  const label = openGroups.has('Town')
    ? $('#sidebar a[href="#town/garden"] > span')
    : $('#sidebar [data-group="Town"] summary > span');
  if (!label || label.contains(badge)) return;
  if (badge) label.append(badge);
  else
    appendHTML(
      label,
      html`<span class="garden-badge" role="img" title="Garden harvest ready" aria-label="Garden harvest ready">🍎</span>`
    );
}
function updateTownBadges() {
  updateGardenBadge();
  const ready = Object.keys(questPeriods).some(period =>
    state.quests[period].items.some(q => !questPreviews[q.id] && !q.claimed && q.progress === q.target)
  );
  const badge = $('#sidebar .quest-badge');
  if (!ready) return badge?.remove();
  const label = openGroups.has('Town')
    ? $('#sidebar a[href="#town/quests"] > span')
    : $('#sidebar [data-group="Town"] summary > span');
  if (!label || label.contains(badge)) return;
  if (badge) label.append(badge);
  else
    appendHTML(
      label,
      html`<span class="quest-badge" role="img" title="Quest rewards ready to claim" aria-label="Quest rewards ready to claim">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M12 8C6 9 3 6 5 3c2-3 6 0 7 5Zm0 0c6 1 9-2 7-5-2-3-6 0-7 5Z" fill="none" stroke="currentColor" stroke-width="1.8"/>
          <path d="M2 9h20v4H2zM4 14h7v8H4zm9 0h7v8h-7z"/>
        </svg>
      </span>`
    );
}

function renderChrome() {
  const navigationScroll = $('#sidebar nav')?.scrollTop ?? 0;
  for (const details of $('#sidebar').querySelectorAll('details')) {
    if (details.dataset.navExpanded ? details.dataset.navExpanded === 'true' : details.open)
      openGroups.add(details.dataset.group);
    else openGroups.delete(details.dataset.group);
  }
  applyWebsiteTheme(catalog, state);
  // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
  $('#sidebar').innerHTML = sidebar(route, state, openGroups, catalog, appVersion);
  updateTownBadges();
  bindNavigationDisclosures($('#sidebar'), {
    onChange: (group, open) => {
      if (open) openGroups.add(group);
      else openGroups.delete(group);
      if (group === 'Town') updateTownBadges();
    },
    onWildsOpen: () => {
      location.hash = 'wilds/aetherion';
    }
  });
  // The nav element is replaced above; keep the player's place in the sidebar.
  $('#sidebar nav').scrollTop = navigationScroll;
  const section = navigationSection(route);
  const sectionName = section.label || section.title;
  const definitionKind =
    route === 'dev/rarities' ? 'rarities' : route === 'dev/traits' ? 'species' : editorRoutes[route.split('/')[1]];
  const definitionPath = section.title === 'Compendium' && definitionKind ? `data/config/${definitionKind}.json` : '';
  const menuLabel = window.desktopMenu ? 'Game menu and settings' : 'Audio settings';
  setHTML(
    $('#topbar'),
    html`<div class="breadcrumb">
      <button class="icon-button mobile-menu" data-action="menu" aria-label="Open navigation" aria-expanded="${String(document.body.classList.contains('nav-open'))}">${raw(icon('menu'))}</button>
      ${raw(icon(section.icon))}<span>${sectionName}</span><span class="crumb-separator">/</span>
      <strong${definitionPath ? html` title="${definitionPath}"` : ''}>${routeTitle(route, locationsFor(catalog, state))}</strong>
    </div>
    <div class="header-right">
      <div class="gold-balance" role="group" aria-label="Current gold balance">${raw(icon('coin'))}<strong>${number(state.gold)}</strong><span>GOLD</span></div>
      <button type="button" class="icon-button" id="game-menu" title="${menuLabel}" aria-label="${menuLabel}" aria-haspopup="dialog">${raw(icon('cog'))}</button>
      <a href="#dev/profile" class="keeper-avatar" title="My Profile" aria-label="Open my profile" ${route === 'dev/profile' ? raw('aria-current="page"') : ''}>${raw(avatarSVG(state.keeper?.avatarSeed ?? 11))}</a>
    </div>`
  );
}
function pageContent(pageRoute, pageState = state) {
  const state = pageState;
  const [section, page] = pageRoute.split('/');
  const route = pageRoute;
  const locations = locationsFor(catalog, state);
  if (section === 'wilds' && locations.some(l => l.id === page && l.enabled))
    return wildPage(
      locations.find(l => l.id === page),
      state,
      locations,
      catalog
    );
  else if (route === 'town/quests') return questBoardPage(state);
  else if (route === 'town/garden') return gardenPage(state);
  else if (route === 'town/store') return generalStorePage(state);
  else if (route === 'activities/foraging') return foragingPage();
  else if (route === 'stable/breeding') return plannedPage(route, state);
  else if (section === 'stable') return stablePage(page, state, catalog, stableLayout.open);
  else if (navigationSection(route).title === 'Developer Settings') return developerPage(state, defaults);
  else if (route === 'dev/care-items') return careItemsPage(state);
  else if (route === 'dev/saves') return savesPage(state);
  else if (route === 'dev/trait-gallery') return traitGalleryPage();
  else if (route === 'dev/music') return musicPlayer.page();
  else if (route === 'dev/profile') return keeperPage(state);
  else if (route === 'dev/locations' || route === 'dev/atmospheres') return zoneEditorPage(catalog, state);
  else if (section === 'dev' && page === 'rarities') return raritiesManagerPage(catalog);
  else if (section === 'dev' && page === 'eyes') return eyesManagerPage(catalog);
  else if (section === 'dev' && page === 'colors') return palettesManagerPage(catalog);
  else if (section === 'dev' && page === 'mutations') return mutationsManagerPage(catalog);
  else if (section === 'dev' && page === 'species')
    return speciesManagerPage(
      catalog,
      state,
      catalog.species.find(s => s.id === selectedSpeciesId),
      speciesTab,
      speciesSort,
      speciesSortDirection
    );
  else if (section === 'dev' && Object.hasOwn(editorRoutes, page))
    return libraryEditorPage(editorRoutes[page], catalog, state);
  else return plannedPage(route, state);
}
function render() {
  pageCleanup();
  pageCleanup = () => {};
  forageLayoutObserver.disconnect();
  if (foraging && !foraging.suspend()) {
    foraging.dispose();
    foraging = undefined;
  }
  setProvidedHorseArtwork(state.settings.providedHorseArtwork);
  main.classList.toggle(
    'management',
    /^(stable|inventory|dev)\//.test(route) && !['stable/all', 'dev/colors'].includes(route)
  );
  renderChrome();
  if (route === 'activities/foraging' && foraging) foraging.restore();
  else {
    // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
    main.innerHTML = pageContent(route);
  }
  if (route.startsWith('inventory/')) {
    pageCleanup = bindInventory(main, route, state, { action, render, notify });
    updateCosmics(state, catalog);
  }
  if (route === 'dev/care-items') bindCareItems(main, state, { action, render, notify });
  if (route === 'town/store') pageCleanup = bindStore(main, state, { action, render, notify });
  if (route === 'town/quests') pageCleanup = bindQuestBoard(main, state, { action, notify, renderChrome });
  if (route === 'town/garden') pageCleanup = bindGarden(main, state, render);

  if (main.querySelector('.dev-workspace')) {
    const workspace = bindDeveloper(main, state, defaults, {
      route,
      action,
      notify,
      onSaved: () => {
        setProvidedHorseArtwork(state.settings.providedHorseArtwork);
        renderChrome();
      }
    });
    guardDeveloper = workspace.guard;
    pageCleanup = () => {
      workspace.dispose();
      guardDeveloper = null;
    };
  }
  if (route === 'stable/all' || route === 'dev/colors' || main.querySelector('.encounters')) {
    const disposeLibrary = route === 'dev/colors' ? bindPaletteLibrary(main, catalog, action, notify) : null;
    const disposePanel = bindPagePanel(main, route, state, catalog, panelPreferences);
    pageCleanup = () => {
      disposeLibrary?.();
      disposePanel();
    };
  }
  if (route === 'activities/foraging' && !foraging)
    foraging = bindForaging(main, {
      getSettings: () => state.settings.activities,
      playEffect: event => void musicPlayer.playEvent(event).catch(error => notify(error.message, true)),
      complete: async (counts, roundId) => {
        await action('complete-forage', { counts, roundId });
        return state.foragingReceipts.find(receipt => receipt.id === roundId).rewards;
      },
      notify
    });
  if (route === 'activities/foraging') forageLayoutObserver.observe(main.querySelector('.foraging'));
  syncResponsiveMenu();
  updateEncounterCooldown();
  if (route === 'dev/trait-gallery') bindTraitGallery(main, catalog);
  if (route === 'dev/music') musicPlayer.bind(main);
  void musicPlayer.route(route).then(() => {
    if (route === 'dev/music') {
      // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
      main.innerHTML = musicPlayer.page();
      musicPlayer.bind(main);
    }
  });
  if ($('#horse-grid-size')) {
    const stableGridColumns = stableLayout.columns;
    if (route === 'stable/all')
      pageCleanup = watchRequests(main, {
        getState: () => state,
        actionWithResult,
        notify,
        redraw: () => updateStableSort(undefined, { animate: false })
      });
    const grid = $('#collection-grid');
    const collection = grid.closest('.stable-collection');
    bindHorseFilters(collection, () => updateStableSort(undefined, { animate: false }));
    collection.addEventListener(
      'toggle',
      event => {
        if (event.target.matches('[data-music-group]')) rememberFolders(grid);
      },
      true
    );
    collection.addEventListener('click', event => {
      if (event.target.closest('[data-music-toggle-all], [data-music-group] > summary'))
        queueMicrotask(() => rememberFolders(grid));
    });
    $('#horse-grid-size').value = String(stableGridColumns);
    $('#horse-grid-size').setAttribute('aria-valuetext', `${stableGridColumns} horses per row`);
    $('#horse-grid-value').textContent = stableGridColumns;
    $('#horse-grid-size')
      .closest('.stable-grid-slider')
      .style.setProperty('--grid-position', `${((stableGridColumns - 3) / 3) * 100}%`);
    $('#collection-grid').style.setProperty('--stable-grid-columns', stableGridColumns);
    $('[data-action="sort-direction"]').disabled = $('#horse-sort').value === 'custom';
    $('[data-action="sort-direction"]').hidden = $('#horse-sort').value === 'custom';
    bindHorseFolders($('#collection-grid'), {
      getState: () => state,
      action,
      redraw: options => updateStableSort(undefined, options)
    });
  }
  document.title = `Gallorin v${appVersion} · ${routeTitle(route, locationsFor(catalog, state))}`;
  trackForms(main);
  if (main.querySelector('.species-manager')) bindSpeciesBrowser(main);
}

document.addEventListener('click', event => {
  if (event.target.closest('[data-care-shop]')) browseCareSupplies();
});
let guardDeveloper;
async function navigate({ initializeNavigation = false, discard = false } = {}) {
  const destination = location.hash;
  if (
    !discard &&
    guardDeveloper?.(() => {
      history.replaceState(null, '', destination || '#wilds/aetherion');
      void navigate({ discard: true });
    })
  ) {
    history.replaceState(null, '', '#' + route);
    return;
  }
  const version = ++routeVersion;
  foraging?.pause();
  route = location.hash.slice(1) || 'wilds/aetherion';
  if (
    route.startsWith('wilds/') &&
    !locationsFor(catalog, state).some(zone => zone.enabled && route === `wilds/${zone.id}`)
  ) {
    const available = locationsFor(catalog, state).find(zone => zone.enabled);
    route = available ? `wilds/${available.id}` : 'stable/all';
    history.replaceState(null, '', `#${route}`);
  }
  const careId = route.startsWith('stable/care/') ? route.slice('stable/care/'.length) : '';
  if (careObjectives.includes(careId)) {
    route = 'stable/all';
    history.replaceState(null, '', '#' + route);
  }
  const movedRoutes = {
    'dev/horse-updates': 'stable/all',
    'dev/traits': 'dev/species',
    'dev/zone-settings': 'dev/settings',
    'dev/editor': 'dev/settings',
    'dev/generator': 'dev/settings',
    'dev/spawn': 'dev/settings',
    'dev/edit-mode': 'dev/settings',
    'dev/roadmap': 'dev/settings',
    'stable/favorites': 'stable/all',
    'breeding/stable': 'stable/breeding',
    'breeding/history': 'stable/all',
    'stable/sold': 'stable/all'
  };
  if (movedRoutes[route]) {
    route = movedRoutes[route];
    history.replaceState(null, '', '#' + route);
  }
  if (navigationSection(route).title === 'Developer Settings' && state.settings.developerSettingsVisible !== true) {
    route = 'dev/profile';
    history.replaceState(null, '', '#' + route);
  }
  if (initializeNavigation) {
    openGroups.clear();
    openGroups.add(navigationSection(route).title);
  }
  closeMenu();
  if (profile.open) profile.close();
  if (confirmation.open) confirmation.close();
  horseDialogs.close();
  horseArtViewer.close();
  document.querySelector('.bond-dialog')?.close();
  document.querySelector('.trait-gallery-dialog')?.close();
  eyeEditor.dialog.close();
  mutationEditor.dialog.close();
  paletteEditor.dialog.close();
  zoneEditor.close();
  try {
    await checkCosmics(true);
    if (version !== routeVersion) return;
    if (route === 'stable/all' && state.horses.length) await action('refresh-bonds');
    else if (questsDue(state)) await action('refresh-quests');
    if (
      route.startsWith('wilds/') &&
      (!state.encounters[route.split('/')[1]] || state.waitingCosmics?.length) &&
      locationsFor(catalog, state).some(l => l.id === route.split('/')[1] && l.enabled)
    )
      await action('visit', { locationId: route.split('/')[1] });
    if (version !== routeVersion) return;
    render();
    main.querySelector('.inventory-tabs a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const resume = main.querySelector(
      '.foraging-dialog:has([data-foraging-restart]:not([hidden])) [data-foraging-start]'
    );
    (resume || main).focus({ preventScroll: true });
    if (route !== 'dev/colors') window.scrollTo({ top: 0 });
    if (careObjectives.includes(careId)) {
      const item = state.quests.daily.items.find(item => item.id === careId);
      const rules = careRules(state);
      const horse =
        state.horses.find(
          h => !careStatus(h, careId, rules).blocked && (!item?.distinct || !item.horseIds.includes(h.id))
        ) || state.horses[0];
      if (horse) inspect(horse.id, { id: careId });
      else notify('Tame a horse in the Wilds to start care.');
    }
  } catch (error) {
    notify(error.message, true);
  }
}
function findHorse(id) {
  return [...state.horses, ...state.sold, ...Object.values(state.encounters).flat()].find(h => h.id === id);
}
function readZoneForm(form) {
  const values = new FormData(form);
  return {
    id: form.dataset.id || undefined,
    name: values.get('name'),
    subtitle: locationsFor(catalog, state).find(l => l.id === form.dataset.id)?.subtitle || '',
    description: values.get('description'),
    atmosphere: values.get('atmosphere'),
    appearance: { tint: values.get('color:zone-tint') },
    creatures: values.getAll('speciesPool').map(name => {
      const sp = catalog.species.find(s => s.name === name);
      return { speciesId: sp.id, weight: Number(values.get(`weight:${sp.id}`)) };
    }),
    tags: String(values.get('tags') || '')
      .split(/\r?\n/)
      .map(tag => tag.trim())
      .filter(Boolean),
    enabled: form.elements.enabled.checked,
    speciesPool: values.getAll('speciesPool'),
    palettePool: values.getAll('palettePool')
  };
}
function focusZoneSpecies(assign) {
  const row = [...$('#zone-form').querySelectorAll('[data-zone-species]')].find(
    el => el.dataset.zoneSpecies === main.querySelector('.species-manager').dataset.speciesId
  );
  if (!row) return;
  row.closest('details').open = true;
  const choice = row.querySelector('input');
  if (assign && !choice.checked) choice.click();
  row.querySelector('input[type=number]').focus();
  row.scrollIntoView({ block: 'center' });
}
function showZoneDraft(draft) {
  zoneEditor.open(draft);
  trackForms(zoneEditor.dialog);
  if (!draft.id && draft.name) restoreBaseline($('#zone-form'), 'unsaved-generated-draft');
  $('#zone-form input[name="name"]').focus({ preventScroll: true });
}
function showDefinition(kind, draft) {
  if (kind === 'species') {
    showSpecies(draft, draft.id ? speciesTab : 'overview');
    return;
  }
  if (kind === 'palettes') {
    paletteEditor.open(draft, panelPreferences, catalog);
    trackForms(paletteEditor.dialog);
    if (!draft.id && draft.name)
      restoreBaseline(paletteEditor.dialog.querySelector('#definition-form'), 'new-palette-copy');
    return;
  }
  if (kind === 'mutations') {
    mutationEditor.open(draft);
    trackForms(mutationEditor.dialog);
    if (draft?.imported) restoreBaseline(mutationEditor.dialog.querySelector('#definition-form'), 'imported-mutation');
    return;
  }
  if (kind === 'personalities') {
    render();
    personalityCreation.setAttribute('aria-label', draft.id ? 'Edit Personality' : 'Create Personality');
    // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
    personalityCreation.innerHTML = personalityForm(draft);
    if (!personalityCreation.open) personalityCreation.showModal();
    trackForms(personalityCreation);
    personalityCreation.querySelector('[name=name]').focus();
    return;
  }
  if (kind === 'eyes') {
    eyeEditor.open(draft);
    trackForms(eyeEditor.dialog);
    if (!draft?.id && draft?.name) restoreBaseline(eyeEditor.dialog.querySelector('#definition-form'), 'new-eye-draft');
    return;
  }
  // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
  main.innerHTML = libraryEditorPage(kind, catalog, state, draft);
  trackForms(main);
  if (!draft.id && draft.name) restoreBaseline($('#definition-form'), 'unsaved-duplicate-draft');
  if (kind === 'siteThemes') window.scrollTo(0, 0);
  $('#definition-form input[name="name"]')?.focus({ preventScroll: kind !== 'siteThemes' });
}
function showSpecies(draft, tab = speciesTab) {
  rememberSpeciesScroll(main);
  const previous = main.querySelector('.species-manager')?.dataset.speciesId;
  selectedSpeciesId = draft?.id;
  speciesTab = tab;
  setHTML(main, raw(speciesManagerPage(catalog, state, draft, tab, speciesSort, speciesSortDirection)));
  trackForms(main);
  if (draft && !draft.id && draft.name) restoreBaseline($('#definition-form'), 'unsaved-species-draft');
  syncSpeciesControls(main);
  bindSpeciesBrowser(main);
  if (draft && !draft.id) {
    const form = $('#definition-form');
    form.dataset.returnSpecies = previous || '';
    form.elements.namedItem('name').select();
  }
}
function inspect(id, care) {
  const horse = findHorse(id);
  if (!horse) return;
  const currentTab =
    profile.dataset.horseId === id
      ? profile.querySelector('[data-profile-tab][aria-selected="true"]')?.dataset.profileTab
      : 'overview';
  profile.dataset.horseId = id;
  const rankColor = raritySettings(catalog).colors[horseCardRank(horse, catalog).key];
  // Reapply on every horse so an unranked profile cannot inherit the previous border.
  profile.toggleAttribute('data-rarity-border', Boolean(rankColor));
  if (rankColor) profile.style.setProperty('--profile-rarity-color', rankColor);
  else profile.style.removeProperty('--profile-rarity-color');
  // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
  profile.innerHTML = profileContent(horse, state, {
    catalog,
    overrideContent: horseOverrideControls(horse, state, catalog)
  });
  horseUpdates.initialize();
  prepareCare(care);
  selectProfileTab(profile, care ? 'care' : currentTab || 'overview');
  trackForms(profile);
  if (!profile.open) profile.showModal();
}
function closeMenu() {
  document.body.classList.remove('nav-open');
  $('.workspace').inert = false;
  syncResponsiveMenu();
  $('.mobile-menu')?.setAttribute('aria-expanded', 'false');
}
function syncResponsiveMenu() {
  const scene = route === 'activities/foraging' && main.querySelector('.foraging-scene');
  const sidebarWidth = innerWidth <= 1200 ? 240 : 264;
  const tight = !!scene && innerWidth > 900 && scene.getBoundingClientRect().left < sidebarWidth + 16;
  document.body.classList.toggle('foraging-nav-collapsed', tight);
  // Keep centered tables, Garden plots and quest actions clear of the sidebar.
  const drawer =
    innerWidth > 900 &&
    ((route === 'dev/music' && innerWidth < 1300) ||
      (['town/garden', 'town/quests'].includes(route) && innerWidth < 1150));
  document.body.classList.toggle('centered-nav-collapsed', drawer);
  const mobile = matchMedia('(max-width: 900px)').matches || tight || drawer;
  if (!mobile) document.body.classList.remove('nav-open');
  const opened = document.body.classList.contains('nav-open');
  $('#sidebar').inert = mobile && !opened;
  $('.workspace').inert = mobile && opened;
  $('.mobile-menu')?.setAttribute('aria-expanded', String(mobile && opened));
}
function askToSell(id) {
  const { method, name } = horseDialogs.pendingTame(id) || {};
  confirmation.classList.remove('eye-delete-confirm');
  const horse = findHorse(id);
  const quote = horseSalePrice(horse, state.settings);
  const cost = method && tamingCost(state, method);
  setHTML(
    confirmation,
    html`<div class="dialog-top"><button class="icon-button" data-action="cancel-sell" aria-label="Cancel sale">${raw(icon('close'))}</button></div>
    <h2 id="confirm-title">Sell ${name || horse.name || horse.species}?</h2>
    <p>${cost ? 'Selling uses ' + cost + '. ' : ''}You’ll receive <strong>${number(quote.total)} gold</strong>. This horse will leave your care, and its full profile will be kept in your sold-horse history.</p>
    ${raw(saleQuoteBreakdown(quote))}
    <div class="form-actions"><button class="button secondary" data-action="cancel-sell" autofocus>Keep this horse</button>
    <button class="button primary" data-action="confirm-sell" data-id="${id}">Sell horse</button></div>`
  );
  confirmation.showModal();
}
function updateAvatarPreview() {
  const form = $('#keeper-form');
  if (!form) return;
  const seed = Number(form.elements.avatarSeed.value);
  // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
  $('#keeper-preview').innerHTML = avatarSVG(seed);
  form
    .querySelectorAll('[data-seed]')
    .forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.seed) === seed)));
  updateFormState(form);
}
function askToDelete(type, payload, name, detail, verb = type === 'delete-profile' ? 'Reset' : 'Delete') {
  pendingDeletion = { type, payload };
  confirmation.classList.toggle(
    'eye-delete-confirm',
    type === 'delete-definition' && ['eyes', 'mutations', 'palettes', 'species'].includes(payload.kind)
  );
  if (type === 'delete-definition' && payload.kind === 'species') {
    setHTML(confirmation, speciesDeleteConfirmation(name));
    confirmation.showModal();
    return;
  }
  // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
  confirmation.innerHTML = `<div class="dialog-top"><h2 id="confirm-title">${verb} ${e(name)}?</h2></div><p class="delete-warning">${e(detail)} This is saved immediately. The previous save is kept in your backup folder.</p><div class="form-actions"><button class="button secondary" data-action="cancel-delete" autofocus>${verb === 'Release' ? 'Keep horse' : 'Keep It'}</button><button class="button danger" data-action="confirm-delete">${verb === 'Release' ? 'Release horse' : `Confirm ${verb}`}</button></div>`;
  confirmation.showModal();
}
function updateStableSort(direction = $('[data-action="sort-direction"]')?.dataset.direction, { animate = true } = {}) {
  const grid = $('#collection-grid');
  const custom = $('#horse-sort').value === 'custom';
  if (custom) direction = 'asc';
  rememberFolders(grid);
  const { grouped, filters } = readHorseFilters(grid.closest('.stable-collection'));
  grid.classList.toggle('stable-instant-update', !animate);
  const toggle = $('[data-action="sort-direction"]');
  toggle.dataset.direction = direction;
  toggle.disabled = custom;
  toggle.hidden = custom;
  const label = custom
    ? 'Custom order. Drag horses to rearrange.'
    : direction === 'asc'
      ? 'Ascending order. Switch to descending'
      : 'Descending order. Switch to ascending';
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
  setHTML(
    grid,
    raw(
      collectionCards(
        route.split('/')[1],
        state,
        $('#horse-search').value,
        $('#horse-sort').value,
        catalog,
        direction,
        { grouped, filters, open: stableLayout.open }
      )
    )
  );
  grid.classList.toggle('custom-horse-grid', grouped);
  bindHorseFolders(grid, { getState: () => state, action, redraw: options => updateStableSort(direction, options) });
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || busy) return;
  const { action: intent, id } = button.dataset;
  button.closest('#species-actions:popover-open')?.hidePopover();
  if (intent === 'species-tab') {
    const species = catalog.species.find(s => s.id === main.querySelector('.species-manager').dataset.speciesId);
    showSpecies(species, button.dataset.tab);
    const selectedTab = main.querySelector('.species-tabs [aria-selected="true"]');
    selectedTab?.focus({ preventScroll: true });
    selectedTab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }
  if (intent === 'species-assign') {
    showZoneDraft(locationsFor(catalog, state).find(z => z.id === $('#species-zone').value));
    focusZoneSpecies(true);
    return;
  }
  if (intent === 'species-preview') return openTraitGallery(button, catalog);
  if (intent === 'species-open-zone') {
    showZoneDraft(locationsFor(catalog, state).find(z => z.id === id));
    focusZoneSpecies(false);
    return;
  }
  if (['toggle-mutation', 'toggle-all-mutations', 'toggle-mutation-section'].includes(intent))
    return toggleMutations(main, button);
  if (['toggle-personality', 'toggle-all-personalities'].includes(intent)) return togglePersonalities(main, button);
  if (intent === 'cancel-definition-import') return button.closest('dialog')?.close();
  if (intent === 'import-definition') return definitionTransfers[button.dataset.kind]?.importDefinition();
  if (intent === 'export-definition') {
    try {
      definitionTransfers[button.dataset.kind]?.exportDefinition(id);
    } catch (error) {
      notify(error.message, true);
    }
    return;
  }
  if (intent === 'import-palette') return paletteTransfers.importPalette();
  if (intent === 'export-palette') {
    try {
      paletteTransfers.exportPalette(id);
    } catch (error) {
      notify(error.message, true);
    }
    return;
  }
  if (intent === 'choose-personality-emoji') {
    const input = button.closest('form').elements.emoji;
    openEmojiPicker({
      value: input.value,
      onSelect: emoji => {
        input.value = emoji;
        button.textContent = emoji;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    return;
  }
  if (intent === 'sort-direction') {
    if ($('#horse-sort')?.value === 'custom') return;
    updateStableSort(button.dataset.direction === 'asc' ? 'desc' : 'asc');
    return;
  }
  if (intent === 'eye-sort-direction') {
    button.dataset.direction = button.dataset.direction === 'asc' ? 'desc' : 'asc';
    updateEyeGrid(main, catalog);
    return;
  }
  if (intent === 'palette-group-toggle') {
    const choices = [...button.closest('.zone-palette-group').querySelectorAll('[data-zone-palette-choice]')];
    const checked = choices.some(c => !c.checked);
    for (const choice of choices) {
      choice.checked = checked;
      syncZonePaletteChoice(button.form, choice);
    }
    const form = button.form;
    updateZonePalettes(form, catalog);
    syncZoneSelectionButtons(form);
    updateFormState(form);
    syncSpeciesControls(main);
    (
      [...form.querySelectorAll('[data-group]')].find(b => b.dataset.group === button.dataset.group) ||
      form.querySelector('#assigned-only')
    ).focus({ preventScroll: true });
    return;
  }
  if (intent === 'zone-toggle-all') {
    const form = button.closest('form');
    setZoneSelection(form, button.dataset.pool, !zoneAllSelected(form, button.dataset.pool));
    if (form.id === 'species-palettes-form') {
      updateZonePalettes(form, catalog);
      syncZoneSelectionButtons(form);
      syncSpeciesControls(main);
    } else syncZoneEditor(form, catalog, readZoneForm(form));
    updateFormState(form);
    return;
  }
  if (intent === 'zone-palette-sort-direction') {
    button.dataset.direction = button.dataset.direction === 'asc' ? 'desc' : 'asc';
    updateZonePalettes(button.closest('form'), catalog);
    return;
  }
  if (intent === 'zone-species-sort-direction') {
    button.dataset.direction = button.dataset.direction === 'asc' ? 'desc' : 'asc';
    updateZoneSpecies($('#zone-form'), catalog);
    return;
  }
  if (intent === 'mutation-sort-direction') {
    button.dataset.direction = button.dataset.direction === 'asc' ? 'desc' : 'asc';
    updateMutationGrid(main, catalog);
    return;
  }
  if (intent === 'choose-avatar') {
    $('#keeper-form').elements.avatarSeed.value = button.dataset.seed;
    updateAvatarPreview();
    return;
  }
  if (intent === 'cancel-delete') {
    pendingDeletion = null;
    confirmation.close();
    return;
  }
  if (intent === 'delete-profile')
    return askToDelete(
      'delete-profile',
      {},
      'Profile',
      'Reset your display name, About Me, and avatar. Horses and progress stay unchanged.'
    );
  if (intent === 'delete-horse') {
    const owned = state.horses.some(h => h.id === id);
    if (!owned && !state.sold.some(h => h.id === id)) return;
    return askToDelete(
      'delete-horse',
      { id },
      findHorse(id)?.name || findHorse(id)?.species || 'Horse',
      owned
        ? 'Release this horse from your stable. Releasing gives no gold.'
        : 'Remove this horse from the sold archive. This does not reverse the sale.',
      owned ? 'Release' : 'Delete'
    );
  }
  if (intent === 'delete-zone')
    return askToDelete(
      'delete-zone',
      { id },
      locationsFor(catalog, state).find(z => z.id === id)?.name || 'Zone',
      'Remove this zone and its wild encounters. Collected horses and sold records stay unchanged.'
    );
  if (intent === 'delete-definition') {
    const kind = button.dataset.kind;
    if (kind === 'palettes')
      return askToDelete(
        'delete-definition',
        { kind, id },
        catalog.palettes.find(p => p.id === id)?.name || 'Palette',
        'Remove this palette from future use. Matching zone pools are updated; zones with empty pools close.'
      );
    if (kind === 'mutations')
      return askToDelete(
        'delete-definition',
        { kind, id },
        catalog.mutations.find(m => m.id === id)?.name || 'Mutation',
        'Remove this mutation from future spawns. Existing horses keep their saved mutations.'
      );
    if (kind === 'siteThemes')
      return askToDelete(
        'delete-definition',
        { kind, id },
        catalog.siteThemes.find(theme => theme.id === id).name,
        state.settings.websiteTheme === id
          ? 'Deleting this theme restores Gallorin Original.'
          : 'Remove this theme from Appearance & Themes.'
      );
    if (kind === 'eyes')
      return askToDelete(
        'delete-definition',
        { kind, id },
        catalog.eyes.find(eye => eye.id === id)?.name || 'Eye Color',
        catalog.eyes.find(eye => eye.id === id)?.cosmicType
          ? 'Reset this Cosmic artwork eye color to its default. Generated Eye Color traits stay unchanged.'
          : 'Remove this eye color from future spawns. Existing horses keep their saved eye colors.'
      );
    return askToDelete(
      'delete-definition',
      { kind, id },
      catalog[kind].find(d => d.id === id)?.name || 'Entry',
      'Remove this option from future use. Existing horse details stay unchanged. Matching zone pools are updated. Zones with empty pools close. Deleted atmospheres use a remaining atmosphere. Deleted item themes are cleared.'
    );
  }
  if (intent === 'import-horse') return horseTransfers.importHorse();
  if (intent === 'export-horse') return horseTransfers.exportHorse(id);
  if (intent === 'catch') return horseDialogs.open(profile.dataset.horseId, 'catch', button.dataset.method);
  if (intent === 'edit-horse-text') {
    const form = profile.querySelector('#' + button.dataset.form);
    if (!form) return;
    button.hidden = true;
    form.hidden = false;
    form.querySelector('textarea').focus();
    return;
  }
  if (intent === 'rename-horse')
    return startHorseRename(button, { horse: findHorse(id), save: action, onSaved: render, notify });
  if (intent === 'inspect') return inspect(id);
  if (intent === 'close-profile') return profile.close();
  if (intent === 'cancel-sell') return confirmation.close();
  if (intent === 'sell') return askToSell(id);
  if (intent === 'new-zone') return showZoneDraft(newZoneDraft());
  if (intent === 'edit-zone') return showZoneDraft(locationsFor(catalog, state).find(l => l.id === id));
  if (intent === 'default-rarity-colors') {
    const form = $('#rarity-settings-form');
    for (const key of Object.keys(rarityNames)) {
      form.elements.namedItem(`enabled:${key}`).checked = !!defaultRaritySettings.colors[key];
      form.elements.namedItem(`glow:${key}`).checked = defaultRaritySettings.glow[key];
      const color = defaultRaritySettings.colors[key] || '#8D949E';
      form.elements.namedItem(`color:${key}`).value = color;
      form.querySelector(`[data-color-picker="${key}"]`).value = color;
    }
    syncRarityControls(form);
    updateFormState(form);
    return;
  }
  if (intent === 'close-personality-editor')
    return closePersonalityEditor($('#definition-form'), () => {
      if (personalityCreation.open) personalityCreation.close();
      else render();
    });
  if (intent === 'close-theme') {
    render();
    main.querySelector('.theme-card[aria-pressed="true"]')?.focus();
    return;
  }
  if (intent === 'new-definition') return showDefinition(button.dataset.kind, draftDefinition(button.dataset.kind));
  if (intent === 'edit-definition' && button.dataset.kind === 'species') {
    const drawer = button.closest(':popover-open');
    showDefinition(
      'species',
      catalog.species.find(d => d.id === id)
    );
    const next = drawer ? main.querySelector('.species-switch') : main.querySelector('.definition-list-item.selected');
    next?.focus({ preventScroll: true });
    main.querySelector('.species-detail-heading').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (intent === 'edit-definition')
    return showDefinition(
      button.dataset.kind,
      catalog[button.dataset.kind].find(d => d.id === id)
    );
  if (intent === 'duplicate-definition') {
    const kind = button.dataset.kind,
      copy = structuredClone(catalog[kind].find(d => d.id === id));
    if (kind === 'species') copy.palettePool = speciesPaletteNames(copy, catalog);
    delete copy.id;
    let suffix = 1,
      name = `${copy.name.slice(0, 65)} copy`;
    while (catalog[kind].some(d => d.name.toLowerCase() === name.toLowerCase()))
      name = `${copy.name.slice(0, 65)} copy ${++suffix}`;
    copy.name = name;
    if (copy.systemId) {
      const base = copy.systemId.slice(0, 85);
      let suffix = 1,
        id = `${base}-copy`;
      while (catalog[kind].some(d => d.systemId === id)) id = `${base}-copy-${++suffix}`;
      copy.systemId = id;
    }
    return showDefinition(kind, copy);
  }
  if (intent === 'add-trait-category') {
    appendHTML($('#trait-rows'), raw(traitRow()));
    syncTraitRows(main);
    $('#trait-rows').lastElementChild.querySelector('input').focus();
    updateFormState($('#traits-form') || $('#definition-form'));
    syncSpeciesControls(main);
    return;
  }
  if (intent === 'add-eye-color') {
    const rows = [...$('#eye-color-rows').children];
    if (rows.length >= 6) return notify('You can combine up to six eye colors.', true);
    const key = crypto.randomUUID();
    // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
    $('#eye-color-rows').insertAdjacentHTML(
      'beforeend',
      `<div class="eye-color-row">${colorControl(key, '#8A689E', 'Additional eye color')}<button class="text-button" type="button" data-action="remove-eye-color">Remove color</button></div>`
    );
    updateFormState($('#traits-form') || $('#definition-form'));
    return;
  }
  if (intent === 'remove-eye-color') {
    if ($('#eye-color-rows').querySelectorAll('.eye-color-row').length === 1) return;
    button.closest('.eye-color-row').remove();
    const tile = $('#eye-color-rows').querySelector('.eye-add-tile');
    if (tile) tile.hidden = false;
    labelEyeColors($('#eye-color-rows'));
    updateFormState($('#traits-form') || $('#definition-form'));
    return;
  }
  if (intent === 'random-zone') {
    const editingId = $('#zone-form').dataset.id;
    const baseline = formBaseline($('#zone-form'));
    showZoneDraft({ ...randomZone(catalog, locationsFor(catalog, state)), ...(editingId ? { id: editingId } : {}) });
    restoreBaseline($('#zone-form'), baseline);
    setFormStatus($('#zone-status'), 'A new idea is ready. Adjust anything you like, then save your zone.');
    return;
  }
  if (intent === 'menu') {
    const opened = document.body.classList.toggle('nav-open');
    syncResponsiveMenu();
    button.setAttribute('aria-expanded', String(opened));
    if (opened) $('#sidebar a').focus();
    return;
  }
  busy = true;
  // The busy guard blocks duplicate searches without flashing the cooldown styling.
  button.disabled = intent !== 'search';
  try {
    if (intent === 'confirm-delete') {
      if (!pendingDeletion) return;
      await action(pendingDeletion.type, pendingDeletion.payload);
      personalityCreation.close();
      eyeEditor.dialog.close();
      mutationEditor.dialog.close();
      paletteEditor.dialog.close();
      zoneEditor.close();
      pendingDeletion = null;
      confirmation.close();
      profile.close();
      render();
      notify('Removed and saved.');
    } else if (
      ['plant-seed', 'buy-plot', 'replace-plant', 'clear-plot', 'harvest-plot', 'harvest-all'].includes(intent)
    ) {
      const { slot, plant } = button.dataset;
      const { harvest } = await actionWithResult(
        intent,
        slot === undefined ? { id } : { id, plot: Number(slot), plantId: plant }
      );
      render();
      const target =
        slot !== undefined
          ? main.querySelector(`[data-slot="${slot}"]`)
          : [...main.querySelectorAll('[data-plot]')].find(plot => plot.dataset.plot === id);
      (target || main).focus({ preventScroll: true });
      const messages = {
        'buy-plot': 'Plot unlocked.',
        'clear-plot': 'Plot cleared.',
        'replace-plant': 'New seed planted.',
        'plant-seed': 'Seed planted.'
      };
      if (messages[intent]) notify(messages[intent]);
      if (harvest?.length) notifyHarvest(harvest);
    } else if (intent === 'apply-theme') {
      await action('website-theme', { id });
      render();
      main.querySelector('[data-action="apply-theme"][aria-pressed="true"]')?.focus({ preventScroll: true });
      notify('Theme applied.');
    } else if (intent === 'search') {
      await action('search', { locationId: route.split('/')[1] });
      render();
      main.querySelector('[data-action="search"]')?.focus({ preventScroll: true });
    } else if (intent === 'confirm-sell') {
      await action('sell', { id, ...horseDialogs.pendingTame(id) });
      horseDialogs.close();
      confirmation.close();
      profile.close();
      render();
      main.focus({ preventScroll: true });
    } else if (intent === 'favorite') {
      const folderId = button.closest('[data-music-group]')?.dataset.musicGroup;
      await action('favorite', { id });
      if ($('#collection-grid')) updateStableSort(undefined, { animate: false });
      if (profile.open) {
        inspect(id);
        profile.querySelector('[data-action="favorite"]')?.focus();
      } else {
        const folder = [...main.querySelectorAll('[data-music-group]')].find(
          folder => folder.dataset.musicGroup === folderId
        );
        const selector = `[data-action="favorite"][data-id="${id}"]`;
        (folder?.querySelector(selector) || main.querySelector(selector) || folder?.querySelector('summary'))?.focus({
          preventScroll: true
        });
      }
    } else if (intent === 'open-local-save') {
      await window.desktopMenu.openLocalSave();
    } else if (intent === 'backup') {
      await action('backup');
      render();
      notify('A dated backup was saved in data/backups.');
    }
  } catch (error) {
    notify(error.message, true);
  } finally {
    busy = false;
    button.disabled = false;
  }
});
const horseTextForms = '#horse-description-form,#horse-notes-form';
function closeHorseText(form) {
  form.hidden = true;
  const display = profile.querySelector(`[data-form="${form.id}"]`);
  if (display) display.hidden = false;
}
function savedHorseText(form) {
  const input = form.querySelector('textarea');
  input.defaultValue = input.value;
  restoreBaseline(form, formSignature(form));
  const display = profile.querySelector(`[data-form="${form.id}"]`);
  display.replaceChildren();
  if (input.value.trim()) display.textContent = input.value;
  else {
    const placeholder = document.createElement('span');
    placeholder.className = 'muted empty-horse-notes';
    placeholder.textContent = form.id === 'horse-notes-form' ? 'Click to add notes' : 'Click to add a description';
    display.append(placeholder);
  }
  closeHorseText(form);
}
function finishHorseText(form) {
  if (!form?.isConnected || form.hidden || busy) return;
  if (formSignature(form) === formBaseline(form)) closeHorseText(form);
  else form.requestSubmit();
}
profile.addEventListener('focusout', event => {
  const form = event.target.closest(horseTextForms);
  if (form)
    setTimeout(() => {
      if (!form.contains(document.activeElement)) finishHorseText(form);
    }, 0);
});
profile.addEventListener('keydown', event => {
  const form = event.target.closest(horseTextForms);
  if (form && event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    finishHorseText(form);
  }
});
document.addEventListener('invalid', handleInvalidHex, true);
document.addEventListener('select', event => protectHexSelection(event.target), true);
document.addEventListener('selectionchange', () => protectHexSelection(document.activeElement));
document.addEventListener('submit', async event => {
  const form = event.target;
  if (
    ![
      'horse-description-form',
      'horse-notes-form',
      'keeper-form',
      'spawn-settings-form',
      'zone-form',
      'definition-form',
      'traits-form',
      'species-palettes-form',
      'rarity-settings-form'
    ].includes(form.id)
  )
    return;
  event.preventDefault();
  if (
    form.id === 'definition-form' &&
    form.dataset.kind === 'palettes' &&
    form.dataset.id &&
    formSignature(form) === formBaseline(form)
  ) {
    paletteEditor.dialog.close();
    return;
  }
  if (busy) return;
  busy = true;
  const submit = form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form));
    if (form.id === 'rarity-settings-form') {
      await action('rarity-settings', readRaritySettings(form));
      render();
      notify('Rarity colors saved.');
    } else if (form.id === 'species-palettes-form') {
      const species = catalog.species.find(s => s.id === form.dataset.id);
      const palettePool = [...form.querySelectorAll('[name="palettePool"]:checked')].map(input => input.value);
      await action('save-definition', { kind: 'species', id: species.id, values: { ...species, palettePool } });
      showSpecies(
        catalog.species.find(s => s.id === species.id),
        'palettes'
      );
      notify('Species palettes saved.');
    } else if (form.id === 'traits-form') {
      const payload = readTraitsForm(form);
      await action('save-traits', payload);
      showSpecies(
        catalog.species.find(s => s.id === payload.id),
        'traits'
      );
      notify('Traits saved.');
    } else if (form.id === 'spawn-settings-form') {
      await action('spawn-settings', { ALLOW_DUPLICATE_MUTATIONS: form.elements.ALLOW_DUPLICATE_MUTATIONS.checked });
      render();
      notify('Spawning configuration saved.');
    } else if (form.id === 'horse-description-form') {
      await action('horse-description', { id: form.dataset.id, description: values.description });
      savedHorseText(form);
      notify('Description saved.');
    } else if (form.id === 'horse-notes-form') {
      await action('horse-notes', { id: form.dataset.id, notes: values.notes });
      savedHorseText(form);
      notify('Horse notes saved.');
    } else if (form.id === 'keeper-form') {
      await action('save-profile', { name: values.name, about: values.about, avatarSeed: Number(values.avatarSeed) });
      render();
      notify('Profile saved.');
    } else if (form.id === 'definition-form') {
      const payload = readDefinitionForm(form);
      if (payload.kind === 'species') {
        payload.values.traits ??= catalog.species.find(s => s.id === payload.id)?.traits || {};
        payload.values.attributes ??= catalog.species.find(s => s.id === payload.id)?.attributes || {};
      }
      validateDefinition(payload.kind, payload.values);
      await action('save-definition', payload);
      renderChrome();
      const saved = catalog[payload.kind].find(d =>
        payload.id
          ? d.id === payload.id
          : d.name === payload.values.name.trim() &&
            (payload.kind !== 'mutations' || d.type === payload.values.type.trim())
      );
      if (payload.kind === 'siteThemes') {
        render();
        main.querySelector(`.theme-card[data-id="${CSS.escape(saved.id)}"]`)?.focus();
        notify(saved.id === state.settings.websiteTheme ? 'Theme updated.' : 'Theme saved. Select it to apply it.');
        return;
      }
      if (payload.kind === 'eyes') {
        eyeEditor.dialog.close();
        render();
      } else if (payload.kind === 'palettes') {
        paletteEditor.dialog.close();
        render();
        const card = main.querySelector('.palette-definition-card[data-id="' + CSS.escape(saved.id) + '"]');
        const target =
          card?.closest('details:not([open])')?.querySelector('summary') ||
          card ||
          main.querySelector('#palette-search');
        target?.focus({ preventScroll: true });
      } else if (payload.kind === 'mutations') {
        mutationEditor.dialog.close();
        paletteEditor.dialog.close();
        render();
      } else if (payload.kind === 'personalities') {
        personalityCreation.close();
        render();
      } else showDefinition(payload.kind, saved);
      setFormStatus(
        $('#definition-status'),
        payload.kind === 'atmospheres'
          ? 'Atmosphere saved. Choose it in a zone to use it.'
          : ['items', 'themes'].includes(payload.kind)
            ? 'Definition saved. Gameplay effects and rewards remain planned.'
            : 'Saved to the local configuration files. Future spawns use this definition.',
        'success'
      );
      notify('Your new possibilities are saved.');
    } else if (form.id === 'zone-form') {
      const draft = readZoneForm(form);
      validateZone(draft, catalog);
      await action('save-zone', draft);
      renderChrome();
      zoneEditor.close();
      render();
      notify('Zone saved.');
    }
  } catch (error) {
    setFormStatus(form.querySelector('.form-status'), error.message, 'error');
    notify(error.message, true);
  } finally {
    busy = false;
    if (submit) submit.disabled = false;
  }
});
document.addEventListener('input', event => {
  if (event.target.closest('#trait-rows')) syncTraitRows(main);
  if (event.target.id === 'horse-grid-size') {
    const count = Number(event.target.value);
    if ([3, 4, 5, 6].includes(count)) {
      saveStableLayout({ ...stableLayout, columns: count });
      $('#horse-grid-value').textContent = count;
      event.target.closest('.stable-grid-slider').style.setProperty('--grid-position', `${((count - 3) / 3) * 100}%`);
      event.target.setAttribute('aria-valuetext', `${count} horses per row`);
      $('#collection-grid').style.setProperty('--stable-grid-columns', count);
    }
  }

  if (event.target.matches('[data-color-picker]')) {
    event.target.closest('.color-inputs').querySelector('[data-color-hex]').value = event.target.value.toUpperCase();
  }
  if (event.target.matches('[data-color-hex]')) {
    const field = event.target;
    const start = field.selectionStart;
    const caret = hexInputValue(field.value.slice(0, start)).length;
    field.value = hexInputValue(field.value);
    field.setSelectionRange(caret, caret);
    if (validHex(event.target.value))
      event.target.closest('.color-inputs').querySelector('[data-color-picker]').value = event.target.value;
  }
  if (event.target.form?.id === 'rarity-settings-form') syncRarityControls(event.target.form);
  if (event.target.matches('[data-zone-palette-choice]')) syncZonePaletteChoice(event.target.form, event.target);
  if (event.target.form?.id === 'species-palettes-form') {
    const form = event.target.form;
    syncZoneSelectionButtons(form);
    if (event.target.id === 'assigned-only') updateZonePalettes(form, catalog);
    if (event.target.matches('[data-zone-palette-choice]')) {
      form.querySelector('[data-assigned]').textContent =
        form.querySelectorAll('[name="palettePool"]:checked').length + ' assigned';
      const group = event.target.closest('.zone-palette-group');
      if (group)
        group.querySelector('button').textContent = group.querySelector('input:not(:checked)')
          ? 'Select shown'
          : 'Clear shown';
      if (form.querySelector('#assigned-only').checked) {
        const choices = [...form.querySelectorAll('[data-zone-palette-choice]')];
        const index = choices.indexOf(event.target);
        updateZonePalettes(form, catalog);
        const remaining = form.querySelectorAll('[data-zone-palette-choice]');
        (remaining[index] || remaining[index - 1] || form.querySelector('#assigned-only')).focus({
          preventScroll: true
        });
      }
    }
  }
  updateFormState(event.target.form);
  syncSpeciesControls(main);
  if (event.target.id === 'eye-search') updateEyeGrid(main, catalog);
  if (event.target.id === 'definition-search' && !event.target.closest('#species-browser')) {
    const query = event.target.value.trim().toLowerCase();
    let matches = 0;
    for (const item of main.querySelectorAll('.definition-list-item,.theme-option')) {
      item.hidden = !item.dataset.search.includes(query);
      if (!item.hidden) matches++;
    }
    $('#definition-no-results').hidden = matches > 0;
  }
  if (event.target.closest('#zone-form')) syncZoneEditor($('#zone-form'), catalog, readZoneForm($('#zone-form')));
  if (event.target.id === 'zone-species-search') updateZoneSpecies($('#zone-form'), catalog);
  if (event.target.id === 'zone-palette-search') updateZonePalettes(event.target.form, catalog);
  if (event.target.id === 'horse-search') updateStableSort();
  if (event.target.id === 'mutation-search') updateMutationGrid(main, catalog);
});
document.addEventListener('change', async event => {
  if (event.target.id === 'zone-palette-sort')
    event.target.form.querySelector('[data-action="zone-palette-sort-direction"]').dataset.direction = 'asc';
  if (['zone-palette-type', 'zone-palette-sort'].includes(event.target.id))
    updateZonePalettes(event.target.form, catalog);
  if (event.target.id === 'zone-species-sort')
    $('#zone-form [data-action="zone-species-sort-direction"]').dataset.direction =
      event.target.value === 'weight' ? 'desc' : 'asc';
  if (['zone-species-rarity', 'zone-species-sort'].includes(event.target.id))
    updateZoneSpecies($('#zone-form'), catalog);
  if (
    event.target.form?.id === 'zone-form' &&
    event.target.name?.startsWith('weight:') &&
    $('#zone-species-sort').value === 'weight'
  )
    updateZoneSpecies(event.target.form, catalog);
  if (event.target.form?.id === 'zone-form' && event.target.name === 'atmosphere') {
    applyZonePreset(event.target.form, catalog);
    syncZoneEditor(event.target.form, catalog, readZoneForm(event.target.form));
    updateFormState(event.target.form);
  }
  if (event.target.matches('#species-sort,[data-action="species-sort-direction"]')) {
    speciesSort = main.querySelector('#species-sort').value;
    speciesSortDirection = main.querySelector('[data-action="species-sort-direction"]').value;
    selectedSpeciesId = main.querySelector('.species-manager').dataset.speciesId || undefined;
    updateSpeciesSort(main);
    filterSpecies(main);
    return;
  }
  if (event.target.matches('[data-disable-developer-settings]') && event.target.checked) {
    event.target.disabled = true;
    try {
      await action('disable-developer-settings');
      openGroups.delete('Developer Settings');
      render();
    } catch (error) {
      event.target.checked = false;
      event.target.disabled = false;
      notify(error.message, true);
    }
    return;
  }
  if (event.target.id === 'mutation-sort')
    main.querySelector('[data-action="mutation-sort-direction"]').dataset.direction =
      event.target.value === 'weight' ? 'desc' : 'asc';
  if (['mutation-type', 'mutation-sort', 'mutation-weights'].includes(event.target.id))
    updateMutationGrid(main, catalog);
  if (event.target.id === 'eye-sort')
    main.querySelector('[data-action="eye-sort-direction"]').dataset.direction = 'asc';
  if (['eye-rarity', 'eye-sort', 'eye-percent'].includes(event.target.id)) updateEyeGrid(main, catalog);
  if (event.target.form?.id === 'rarity-settings-form') syncRarityControls(event.target.form);
  updateFormState(event.target.form);
  syncSpeciesControls(main);
  if (event.target.id === 'horse-sort')
    updateStableSort(['recent', 'rarity', 'favorites'].includes(event.target.value) ? 'desc' : 'asc');
});
document.addEventListener('reset', event => {
  if (event.target.id === 'species-palettes-form') {
    event.preventDefault();
    showSpecies(
      catalog.species.find(s => s.id === event.target.dataset.id),
      'palettes'
    );
    return;
  }
  if (event.target.id === 'traits-form') {
    event.preventDefault();
    showSpecies(
      catalog.species.find(s => s.id === event.target.dataset.id),
      'traits'
    );
    return;
  }
  if (['horse-description-form', 'horse-notes-form'].includes(event.target.id)) {
    event.target.hidden = true;
    profile.querySelector(`[data-form="${event.target.id}"]`).hidden = false;
  }
  setTimeout(() => {
    if (event.target.id === 'rarity-settings-form') syncRarityControls(event.target);
    updateFormState(event.target);
    if (event.target.id === 'keeper-form') updateAvatarPreview();
  }, 0);
  setFormStatus(event.target.querySelector('.form-status'), '');
  if (event.target.id === 'zone-form') {
    event.preventDefault();
    showZoneDraft(locationsFor(catalog, state).find(l => l.id === event.target.dataset.id) || newZoneDraft());
  }
  if (event.target.id === 'definition-form') {
    event.preventDefault();
    const kind = event.target.dataset.kind;
    const returnId = event.target.dataset.id || event.target.dataset.returnSpecies;
    showDefinition(kind, catalog[kind].find(d => d.id === returnId) || draftDefinition(kind));
  }
});
$('.scrim').addEventListener('click', closeMenu);
document.addEventListener('click', event => {
  const swatch = event.target.closest('[data-horse-swatch]');
  if (swatch) openHorseColorPicker(swatch);
});
document.addEventListener('keydown', event => {
  keepTraitArrowOnLine(event);
  if (
    event.target.matches('[data-action="species-tab"]') &&
    ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
  ) {
    const tabs = [...main.querySelectorAll('[data-action="species-tab"]:not(:disabled)')];
    const index = tabs.indexOf(event.target);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    event.preventDefault();
    tabs[next]?.click();
    return;
  }
  if (document.querySelector('dialog[open]')) return;
  if (event.key === 'Tab' && document.body.classList.contains('nav-open') && $('.workspace').inert) {
    const focusable = [...$('#sidebar').querySelectorAll('a, button, summary')].filter(
      el => el.getClientRects().length
    );
    const first = focusable[0],
      last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  if (event.key === 'Escape' && document.body.classList.contains('nav-open')) {
    closeMenu();
    $('.mobile-menu').focus();
  }
});
for (const dialog of [profile, confirmation])
  dialog.addEventListener('click', event => {
    const bounds = dialog.getBoundingClientRect();
    if (
      event.target === dialog &&
      (event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom)
    )
      dialog.close();
  });
matchMedia('(max-width: 900px)').addEventListener('change', syncResponsiveMenu);
window.addEventListener('resize', syncResponsiveMenu);
window.addEventListener('hashchange', navigate);
try {
  ({ state, catalog, defaults, appVersion, stableLayout } = await request('/api/state'));
  // Show the saved rates when a player has edited the local spawn registry.
  defaults.cosmics = Object.fromEntries(catalog.spawning.cosmic.map(item => [rateKey(item.name), item.chance]));
  await navigate({ initializeNavigation: true });
  let cosmicError = false;
  const poll = async () => {
    try {
      await checkCosmics();
      cosmicError = false;
    } catch (error) {
      if (!cosmicError) notify(error.message, true);
      cosmicError = true;
    }
  };
  setInterval(poll, 1000);
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void poll();
  });
  syncResponsiveMenu();
  if (state.horseColorNoticePending) {
    notify('Horse colors matched to the closest presets. A backup was saved.');
    void request('/api/action', { type: 'acknowledge-horse-colors' }).catch(() =>
      notify('Could not dismiss the color update notice. It will appear again next time.', true)
    );
  }
} catch (error) {
  // eslint-disable-next-line no-restricted-syntax -- TODO(html-template): migrate to the escaping html helper
  main.innerHTML = `<section class="panel"><h1>The sanctuary couldn’t open</h1><p>${e(error.message)}</p><p>Check that the local server is running, then reload this page. Existing save files have been preserved.</p><button class="button primary" id="retry-load">Try again</button></section>`;
  $('#retry-load').addEventListener('click', () => location.reload());
}
