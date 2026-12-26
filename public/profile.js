import { horseColorName } from './horse-colors.js';
import { profileLayout } from './profile-layout.js';
import { horseGenderIcon } from './gender-icon.js';
import { horseSalePrice } from './sale-pricing.js';
import { horseCardRank } from './horse-rank.js';
import { raritySettings } from './rarity-settings.js';
import { horseTraits } from './horse-traits.js';
import { escapeHTML as e, html, raw, icon, number } from './ui.js';
import { harvestIcon } from './harvest-icons.js';
import { tamingOptions } from './taming.js';
import { displayBirthday, horseAcquisitionDate } from './dates.js';
import { horseOwner } from './horse-owner.js';

function wildActions(state) {
  const options = tamingOptions(state);
  if (!options.length)
    return html`<button class="button primary" data-action="catch" data-method="free">${raw(icon('stable'))} Tame</button>`;
  return html`${options.map(
    option => html`<div class="taming-choice">
    <button class="button primary" data-action="catch" data-method="${option.id}" ${option.available ? '' : raw('disabled')}>
      ${harvestIcon(option.id === 'lasso' ? 'lasso' : 'apple')} Tame with ${option.label}
    </button>
    <span>${number(option.owned)} owned${option.available ? '' : option.id === 'lasso' ? html` · <a href="#town/store">General Store</a>` : html` · <a href="#town/garden">Garden</a>`}</span>
  </div>`
  )}`;
}

export function profileContent(horse, state, { importPreview = false, catalog, overrideContent } = {}) {
  const rank = horseCardRank(horse, catalog);
  const rankColor = raritySettings(catalog).colors[rank.key];
  const collected = state.horses.some(h => h.id === horse.id);
  const sold = state.sold.some(h => h.id === horse.id);
  const header = `<div class="dialog-top">${collected && !importPreview ? html`<button type="button" class="button secondary compact-action care-guide-button" aria-haspopup="dialog" title="Learn how to groom, pet, and feed your horse">${raw(icon('info'))} Care guide</button><span data-care-name></span>` : ''}${sold ? '<span class="eyebrow">FROM THE ARCHIVES</span>' : ''}<button class="icon-button" data-action="close-profile" aria-label="Close horse profile">${icon('close')}</button></div>`;
  const info = `<div class="horse-name-row"><h2 id="profile-title" tabindex="0"><span class="horse-gender"><span class="horse-gender-label" role="img" aria-label="${horse.gender === 'Female' ? 'Female' : 'Male'}">${horseGenderIcon(horse.gender)}</span></span>${collected ? `<button class="horse-name-text" data-action="rename-horse" data-id="${horse.id}" aria-label="Rename horse">${e(horse.name || horse.species)}</button>` : e(horse.name || horse.species)}</h2></div><p class="muted horse-species-gender"><span>${e(horse.species)}</span></p>
  <dl class="horse-facts">${[
    ['Owner', horse.owner || (collected || sold || horse.originalOwner || importPreview ? horseOwner(horse) : 'None')],
    ['Origin', horse.origin],
    ['Size', `${horse.size} (${horse.sizePercent}%)`],
    ['Birthday', horseAcquisitionDate(horse) ? displayBirthday(horseAcquisitionDate(horse)) : 'Not caught yet'],
    ['Personality', horse.personality.name],
    ['Rarity', rank.label]
  ]
    .map(
      ([label, value]) =>
        `<div><dt>${label}</dt><dd><span${label === 'Rarity' && rankColor ? ` style="color:${rankColor}"` : ''}>${e(value)}</span></dd></div>`
    )
    .join('')}</dl>`;
  const notes = `${importPreview ? `<section class="horse-notes"><h3>Notes</h3><div class="horse-text-display">${e(horse.notes || '')}</div></section>` : collected ? `<section class="horse-notes"><h3>Notes</h3><button type="button" class="horse-text-display" data-action="edit-horse-text" data-form="horse-notes-form" aria-label="Edit notes">${e(horse.notes || '') || '<span class="muted empty-horse-notes">Click to add notes</span>'}</button><form hidden id="horse-notes-form" data-id="${horse.id}"><textarea aria-label="Notes" id="horse-notes" name="notes" rows="5" maxlength="4000" placeholder="Write notes about this horse...">${e(horse.notes || '')}</textarea></form></section>` : `<section class="horse-notes horse-wild-description"><h3>Description</h3><p class="horse-text-display">${e(horse.personalityDescription ?? horse.personality.description ?? '')}</p></section>`}`;
  const colors = `<h3 class="profile-palette-heading">Palette</h3><div class="color-regions">${Object.entries(
    horse.palette.colors
  )
    .map(
      ([name, color]) =>
        `<div><span style="background:${color}" title="${horseColorName(color)}"></span><small>${e(name)}</small><code>${horseColorName(color)}</code></div>`
    )
    .join('')}</div>`;
  const traits = `${horseTraits(horse)}`;
  const mutations = `<div class="horse-mutations-heading"><h3>Mutations</h3></div>${`<ol class="horse-mutations mutation-slots">${Array.from(
    { length: 4 },
    (_, index) => {
      const saved = horse.mutations?.[index];
      // Current definitions keep existing horses' mutation cards up to date.
      // Unknown/deleted definitions retain their saved text; rolls stay untouched.
      const definitions = catalog?.mutations || [];
      const mutation =
        (saved && typeof saved === 'object'
          ? definitions.find(m => saved.systemId && m.systemId === saved.systemId) ||
            definitions.find(m => saved.id && m.id === saved.id)
          : undefined) ||
        (saved &&
          (typeof saved === 'string' || (!saved.id && !saved.systemId)) &&
          definitions.find(
            m => m.name === (typeof saved === 'string' ? saved : saved.name) && (!saved.type || m.type === saved.type)
          )) ||
        saved;
      return `<li class="mutation-slot ${mutation ? '' : 'is-empty'}">${mutation ? `<div class="mutation-slot-text"><strong>${e(typeof mutation === 'string' ? mutation : mutation.name)}</strong>${typeof mutation === 'object' && mutation.description ? `<span class="mutation-description">: ${e(mutation.description)}</span>` : ''}</div>` : `<span class="mutation-slot-lock" role="img" aria-label="Locked mutation slot">${icon('lock')}</span>`}</li>`;
    }
  ).join('')}</ol>`}`;
  const actions = `<div class="profile-actions ${importPreview ? 'import-preview-actions' : ''}">${importPreview ? '<button type="button" class="button secondary" data-action="cancel-import">Cancel Import</button><button type="button" class="button primary" data-action="confirm-import">Import</button>' : sold ? `<span class="gold-text">Sold for ${number(horse.soldFor)} gold · ${e(new Date(horse.soldAt).toLocaleDateString())}</span>` : `${collected ? '' : wildActions(state)}${collected ? `<button class="button secondary horse-export" data-action="export-horse" data-id="${horse.id}" title="Export Horse" aria-label="Export Horse">${icon('upload')}</button><button class="button secondary" data-action="sell" data-id="${horse.id}">${icon('coin')} Sell for ${number(horseSalePrice(horse, state.settings).total)} gold</button>` : ''}`}${sold ? `<button class="text-button" data-action="delete-horse" data-id="${horse.id}">Delete Horse</button>` : ''}</div>`;
  return profileLayout(horse, {
    state,
    canCare: collected && !sold && !importPreview,
    header,
    info,
    notes,
    colors,
    traits,
    mutations,
    actions,
    overrideContent,
    importPreview
  });
}
