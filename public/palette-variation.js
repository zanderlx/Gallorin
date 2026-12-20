import { normalizePaletteColors, varyHorseColor } from './horse-colors.js';
// Mix toward white or black within the configured limit; preserve the base hue.
export function varyPalette(palette, rng, percent = 25) {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100)
    throw new Error('Color variation must be between 0 and 100%.');
  const strength = percent / 100;
  const result = structuredClone(palette);
  normalizePaletteColors(result);
  const baseColors = result.colors;
  const tone = (rng() - 0.5) * strength * 1.2;
  result.colors = Object.fromEntries(
    Object.entries(baseColors).map(([region, hex]) => {
      const shift = Math.max(-strength, Math.min(strength, tone + (rng() - 0.5) * strength * 0.8));
      return [region, varyHorseColor(hex, shift, strength)];
    })
  );
  result.colorVariation = { baseColors };
  return result;
}
