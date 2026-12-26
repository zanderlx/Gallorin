import { html, setHTML } from './ui.js';
import { harvestIcon } from './harvest-icons.js';
import { cosmicRates, shoeById, totalChance, shoeTime } from './cosmic-rules.js';
import { locationsFor } from './zones.js';

export function cosmicHud(notify) {
  const hud = document.createElement('div');
  hud.id = 'cosmic-hud';
  hud.hidden = true;
  document.body.append(hud);
  let previous,
    count = 0;
  function update(state, catalog) {
    const active = state.activeShoe;
    const time = active && shoeTime(active);
    const shoe = time && shoeById(active.id);
    const waiting = state.waitingCosmics ?? [];
    const sightings = locationsFor(catalog, state).flatMap(zone =>
      (state.encounters[zone.id] ?? []).filter(h => h.specialSpawn).map(h => h.specialSpawn + ' · ' + zone.name)
    );
    const total = waiting.length + sightings.length;
    const message = waiting.length ? waiting.join(', ') + ' · Visit any Wilds zone.' : '';
    if (total > count && !document.hidden) notify('Cosmic sighting! ' + (message || sightings.join(', ')));
    if (!document.hidden || total < count) count = total;
    const odds =
      shoe &&
      Math.min(
        100,
        Number((totalChance(cosmicRates(state.settings, catalog.spawning)) * active.multiplier).toFixed(6))
      );
    const full = total >= (state.settings.cosmics?.limit ?? 3);
    const key = JSON.stringify([full, shoe?.id, shoe && active.endsAt, odds, waiting, sightings]);
    if (key !== previous) {
      previous = key;
      document.body.classList.toggle('shoe-active', !!shoe);
      hud.hidden = !shoe && !total;
      if (!hud.hidden)
        setHTML(
          hud,
          html`<button type="button" class="cosmic-indicator" aria-describedby="cosmic-details" aria-label="Cosmic sightings and horseshoe boost">
       ${shoe ? html`${harvestIcon(shoe.id)}<span data-shoe-time></span>` : ''}
       ${total ? html`<span class="cosmic-count">✦ ${total}</span>` : ''}
      </button>
      <div role="tooltip" id="cosmic-details">
        ${shoe ? html`<strong>${shoe.name}</strong><span>${active.multiplier}× Cosmic odds · ${odds}% per bonus roll</span><span>Every ${active.step / 60000} min and at expiry</span>` : ''}
        ${full ? html`<strong>Limit reached. Tame a Cosmic to resume rolls.</strong>` : ''}
        ${message ? html`<strong>${message}</strong>` : ''}
        ${sightings.map(text => html`<span>${text}</span>`)}
      </div>`
        );
      else hud.replaceChildren();
    }
    if (shoe) hud.querySelector('[data-shoe-time]').textContent = time;
    for (const button of document.querySelectorAll('[data-use-shoe]')) {
      const disabled = !!shoe || full;
      if (button.disabled === disabled) continue;
      button.disabled = disabled;
      button.title = full ? 'Tame a Cosmic to resume rolls.' : shoe ? 'Wait for the active horseshoe to finish.' : '';
    }
  }
  hud.addEventListener('keydown', event => {
    if (event.key === 'Escape') hud.querySelector('button')?.blur();
  });
  return update;
}
