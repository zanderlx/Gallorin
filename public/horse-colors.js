import { presets } from './horse-color-data.js';

// Use OKLab for perceptual distance and lightness. Keep canonical RGB values
// in saves so existing artwork, transfers and palette snapshots stay compatible.
const channels = hex =>
  hex
    .slice(1)
    .match(/../g)
    .map(pair => parseInt(pair, 16));
function lab(hex) {
  const [r, g, b] = channels(hex).map(channel => {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}
export const families = ['Red', 'Orange', 'Brown', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'Neutral'];
// Arrange low-chroma colors together and distinguish light oranges from browns.
function familyIndex(hue, lightness, chroma) {
  if (chroma < 0.029) return families.indexOf('Neutral');
  if (hue >= 328 || hue < 12 || (hue < 28 && lightness > 0.72)) return families.indexOf('Pink');
  if (hue < 36) return families.indexOf('Red');
  if (hue < 81) return families.indexOf(lightness < 0.68 ? 'Brown' : 'Orange');
  if (hue < 112) return families.indexOf('Yellow');
  if (hue < 166) return families.indexOf('Green');
  if (hue < 215) return families.indexOf('Teal');
  if (hue < 283) return families.indexOf('Blue');
  return families.indexOf('Purple');
}
const data = presets.map(([name, hex]) => {
  const [L, a, b] = lab(hex);
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const family = familyIndex(hue, L, Math.hypot(a, b));
  return { name, hex, L, a, b, family, hue, rgb: channels(hex) };
});
export const spectrum = data.slice().sort((x, y) => x.family - y.family || y.L - x.L || x.hue - y.hue);

const byHex = new Map(data.map(c => [c.hex, c]));
export function closestHorseColor(hex) {
  const exact = byHex.get(hex.toUpperCase());
  if (exact) return exact.hex;
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Choose a horse color preset.');
  return nearest(hex, data);
}

// Restrict generated variations to the configured range and keep grays neutral.
export function varyHorseColor(base, shift, strength) {
  const rgb = byHex.get(base).rgb;
  const target =
    '#' +
    rgb
      .map(v =>
        Math.round(v + (shift >= 0 ? 255 - v : v) * shift)
          .toString(16)
          .padStart(2, '0')
      )
      .join('');
  if (target.toUpperCase() === base) return base;
  const gray = rgb[0] === rgb[1] && rgb[1] === rgb[2];
  const limit = Math.ceil(255 * strength);
  return nearest(
    target,
    data.filter(
      c =>
        (!gray || (c.rgb[0] === c.rgb[1] && c.rgb[1] === c.rgb[2])) &&
        c.rgb.every((value, i) => Math.abs(value - rgb[i]) <= limit)
    )
  );
}

function nearest(hex, candidates) {
  const [L, a, b] = lab(hex);
  const distance = c => (c.L - L) ** 2 + (c.a - a) ** 2 + (c.b - b) ** 2;
  return candidates.reduce((best, c) => (distance(c) < distance(best) ? c : best)).hex;
}
export const horseColorName = hex => byHex.get(closestHorseColor(hex)).name;

export function normalizePaletteColors(palette) {
  let changed = false;
  for (const values of [palette?.colors, palette?.colorVariation?.baseColors]) {
    for (const [key, value] of Object.entries(values || {})) {
      if (!/^#[0-9a-f]{6}$/i.test(value)) continue;
      const preset = closestHorseColor(value);
      if (value !== preset) {
        values[key] = preset;
        changed = true;
      }
    }
  }
  return changed;
}

export function migrateHorseColors(horse) {
  let changed = normalizePaletteColors(horse.palette);
  function convert(target, key) {
    if (!/^#[0-9a-f]{6}$/i.test(target?.[key])) return;
    const color = closestHorseColor(target[key]);
    if (target[key] !== color) {
      target[key] = color;
      changed = true;
    }
  }
  for (const key of ['maneColor', 'tailColor']) convert(horse, key);
  for (const [key, saved] of Object.entries(horse.overrideOriginals || {})) {
    if (key === 'palette') {
      if (normalizePaletteColors(saved.value)) changed = true;
      if (normalizePaletteColors(saved.fields?.palette)) changed = true;
    } else if (key === 'maneColor' || key === 'tailColor' || key.startsWith('color:')) {
      convert(saved, 'value');
      convert(saved.fields, key);
    }
  }
  return changed;
}
