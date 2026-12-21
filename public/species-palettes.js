import { html } from './ui.js';
import { zonePalettePicker, zonePaletteOptions } from './zone-palettes.js';
import { speciesPaletteNames } from './species-palette-rules.js';

export function speciesPalettesPanel(species, catalog) {
  const selected = speciesPaletteNames(species, catalog);
  const count = zonePaletteOptions(catalog).filter(p => selected.includes(p.name)).length;
  return html`<form id="species-palettes-form" class="panel" data-id="${species.id}"><div class="panel-heading"><h2>${species.name} Palettes</h2></div><p>Applies in all zones. Zones can add more palettes.</p><div class="species-palette-info"><label><input type="checkbox" id="assigned-only"> Assigned only</label><span data-assigned role="status">${count} assigned</span><small>Select All includes hidden palettes.</small></div>${zonePalettePicker(catalog, selected, true)}<div class="form-actions"><button class="button primary" type="submit">Save Palettes</button><button class="button secondary" type="reset">Cancel Changes</button></div></form>`;
}
