import { normalizePaletteColors, closestHorseColor } from './horse-colors.js';
import { rarityTier, systemID, validateThresholds, defaultSpeciesTiers } from './spawn-config.js';
import { withCosmicEyes, cosmicEyeColors, cosmicEyeId } from './cosmic-types.js';
import { mutatedPalettes } from './mutated-palettes.js';
import { isUnusedTraitCategory } from './unused-traits.js';
export const regions = ['Coat Top', 'Coat Bottom', 'Hair', 'Hoof', 'Nose', 'Sock', 'Keratin', 'Paint', 'Pattern'];
export const traitCategories = ['Mane', 'Tail', 'Pattern', 'Paint', 'Cosmetic', 'Keratin', 'Ears', 'Whiskers'];
export const themeTokens = [
  'bg',
  'panel',
  'panel-deep',
  'sidebar',
  'border',
  'gold',
  'gold-soft',
  'text',
  'muted',
  'burgundy',
  'green'
];
export const defaultThemes = [
  {
    id: 'default',
    name: 'Gallorin Original',
    description: 'The original mahogany, burgundy, and antique gold.',
    colors: [
      '#1d1b18',
      '#28231f',
      '#211d1a',
      '#211b19',
      '#463c30',
      '#d2b477',
      '#a58a5d',
      '#eee5d6',
      '#b6aa98',
      '#6d343c',
      '#a3bd91'
    ]
  },
  {
    id: 'pastel-rose',
    name: 'Rosewater',
    description: 'Blush pink, warm ivory, and dusty rose.',
    colors: [
      '#211a20',
      '#30232d',
      '#281f27',
      '#241b23',
      '#69505f',
      '#efb9d1',
      '#d9a3bd',
      '#fae9f1',
      '#d2b8c6',
      '#8a4965',
      '#b6d9bc'
    ]
  },
  {
    id: 'pastel-lavender',
    name: 'Lavender Cloud',
    description: 'Lilac clouds and soft plum accents.',
    colors: [
      '#1c1927',
      '#292336',
      '#231e30',
      '#201b2e',
      '#5b4d73',
      '#d6b9f4',
      '#bba7d5',
      '#f1eafa',
      '#c5b9d7',
      '#74518d',
      '#b6d9bd'
    ]
  },
  {
    id: 'pastel-mint',
    name: 'Mint Meadow',
    description: 'Pale sage, cream, and eucalyptus.',
    colors: [
      '#17231f',
      '#22332b',
      '#1d2c25',
      '#1a2822',
      '#496c59',
      '#b2dfc5',
      '#a1c8b2',
      '#eaf6ee',
      '#b6cfc0',
      '#3c705b',
      '#b5deaf'
    ]
  },
  {
    id: 'pastel-sky',
    name: 'Bluebell Morning',
    description: 'Powder blue with soft periwinkle accents.',
    colors: [
      '#191f2b',
      '#232e3e',
      '#1e2736',
      '#1c2533',
      '#4d6180',
      '#b7d4f8',
      '#a2bedf',
      '#eaf1fc',
      '#bacbdf',
      '#4d6591',
      '#b5d8bd'
    ]
  },
  {
    id: 'pastel-peach',
    name: 'Peach Blossom',
    description: 'Apricot cream and warm terracotta.',
    colors: [
      '#261b17',
      '#35251e',
      '#2e201a',
      '#2a1d18',
      '#76533f',
      '#f1c4a3',
      '#d5ac8d',
      '#fff0e4',
      '#d9bcaa',
      '#87492e',
      '#b9d9b7'
    ]
  },
  {
    id: 'pastel-lemon',
    name: 'Lemon Chiffon',
    description: 'Butter yellow and honeyed gold.',
    colors: [
      '#242117',
      '#312c1d',
      '#292619',
      '#272318',
      '#726441',
      '#e8d59b',
      '#cebd87',
      '#faf5e4',
      '#d1c7a9',
      '#75601e',
      '#bbd9af'
    ]
  },
  {
    id: 'pastel-aqua',
    name: 'Sea Glass',
    description: 'Soft turquoise and lagoon teal.',
    colors: [
      '#142526',
      '#1d3335',
      '#192c2e',
      '#17292b',
      '#426e70',
      '#a5dedc',
      '#91c9c9',
      '#e6f8f5',
      '#adcecd',
      '#28686b',
      '#b6d9ba'
    ]
  },
  {
    id: 'pastel-slate',
    name: 'Silver Mist',
    description: 'Pearl gray and smoky indigo.',
    colors: [
      '#1d202b',
      '#282d3b',
      '#222735',
      '#202431',
      '#56617a',
      '#c5cde8',
      '#adb8d5',
      '#eef0fa',
      '#bdc5d9',
      '#505c83',
      '#b7d8c1'
    ]
  }
].map(t => ({ ...t, colors: Object.fromEntries(themeTokens.map((key, i) => [key, t.colors[i]])) }));

// Older saves stored two palettes or a single palette that needed conversion.
const mix = (hex, target, ratio) =>
  '#' +
  hex
    .slice(1)
    .match(/../g)
    .map((v, i) =>
      Math.round(parseInt(v, 16) * (1 - ratio) + parseInt(target.slice(1).match(/../g)[i], 16) * ratio)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
export function normalizeSiteTheme(theme) {
  const result = { ...theme };
  if (result.id === 'default' && result.name === 'Aetherion Original') result.name = 'Gallorin Original';
  if (theme.darkColors) result.colors = theme.darkColors;
  else if (theme.scheme === 'light') {
    const preset = defaultThemes.find(t => t.id === theme.id);
    result.colors = preset ? { ...preset.colors } : legacyDarkColors(theme.colors);
  }
  delete result.scheme;
  delete result.lightColors;
  delete result.darkColors;
  return result;
}
function legacyDarkColors(c) {
  return {
    bg: mix(c.bg, '#101018', 0.9),
    panel: mix(c.panel, '#191923', 0.85),
    'panel-deep': mix(c['panel-deep'], '#111119', 0.88),
    sidebar: mix(c.sidebar, '#111119', 0.9),
    border: mix(c.border, '#222232', 0.6),
    gold: mix(c.gold, '#ffffff', 0.65),
    'gold-soft': mix(c['gold-soft'], '#ffffff', 0.6),
    text: '#f2edf6',
    muted: '#c9bfd3',
    burgundy: c.burgundy,
    green: '#b7d9bf'
  };
}
export const baseAtmospheres = [
  {
    id: 'forest',
    name: 'Evergreen Forest',
    encounterTitle: 'Among the whispering trees',
    tint: '#426553',
    description: 'Soft moss and fireflies beneath an ancient canopy.'
  },
  {
    id: 'autumn',
    name: 'Amber Woodland',
    encounterTitle: 'Beyond the amber leaves',
    tint: '#7a3b22',
    description: 'Copper leaves drift between warm lanterns.'
  },
  {
    id: 'moonlit',
    name: 'Moonlit Grove',
    encounterTitle: 'Under a sky full of wishes',
    tint: '#49375f',
    description: 'Silver moonlight and quiet, starlit magic.'
  },
  {
    id: 'frost',
    name: 'Frosted Forest',
    encounterTitle: 'Where the silver branches shimmer',
    tint: '#87a8bb',
    description: 'Gentle hoofprints wind through glittering frost.'
  },
  {
    id: 'meadow',
    name: 'Sunlit Meadow',
    encounterTitle: 'Across the flowering hills',
    tint: '#73965d',
    description: 'Wildflowers and soft hills beneath an open sky.'
  },
  {
    id: 'coast',
    name: 'Sapphire Coast',
    encounterTitle: 'Along the sapphire shore',
    tint: '#327d96',
    description: 'Sea stacks, white surf, and a distant lighthouse.'
  },
  {
    id: 'desert',
    name: 'Ember Dunes',
    encounterTitle: 'Beyond the sunset sands',
    tint: '#b97549',
    description: 'Wind-carved sandstone and rolling dunes at sunset.'
  }
];
export const definitionKinds = {
  species: 'Species',
  palettes: 'Palettes',
  eyes: 'Eye colors',
  personalities: 'Personalities',
  mutations: 'Mutations',
  items: 'Items & potions',
  themes: 'Item themes',
  atmospheres: 'Zone atmospheres',
  siteThemes: 'Themes'
};
export function normalizeCatalog(source) {
  const catalog = structuredClone(source);
  for (const kind of Object.keys(definitionKinds)) {
    const entries =
      catalog[kind] || (kind === 'atmospheres' ? baseAtmospheres : kind === 'siteThemes' ? defaultThemes : []);
    catalog[kind] = entries.map((entry, i) => {
      const item = typeof entry === 'string' ? { name: entry } : entry;
      return { ...item, id: item.id || `${kind}-${i}`, description: item.description || '' };
    });
  }
  catalog.species = catalog.species.map(s => ({
    ...s,
    rarityTier: rarityTier(s),
    attributes: s.attributes || {},
    traits: s.traits || catalog.traits?.[s.name] || Object.fromEntries(traitCategories.map(k => [k, []]))
  }));
  catalog.siteThemes = catalog.siteThemes.map(normalizeSiteTheme);
  catalog.personalities = catalog.personalities.map(p => ({
    ...p,
    systemId: p.systemId || p.id,
    behaviorTags: p.behaviorTags || []
  }));
  catalog.palettes.forEach(normalizePaletteColors);
  catalog.palettes = catalog.palettes.map(p => ({
    ...p,
    group: p.group === 'Other' ? 'Developer' : p.group,
    global: p.global ?? !p.speciesIds?.length,
    speciesIds: p.speciesIds || [],
    assetSkins: p.assetSkins || []
  }));
  catalog.eyes = withCosmicEyes(
    catalog.eyes.map(p => ({ ...p, textureId: p.textureId || '', layers: p.layers || [] }))
  );
  catalog.traits = Object.fromEntries(catalog.species.map(s => [s.name, s.traits]));
  catalog.locations = catalog.locations.map(l => ({
    ...l,
    atmosphere: l.atmosphere || (l.id === 'hallowhoof' ? 'autumn' : 'forest'),
    speciesPool:
      l.speciesPool ||
      (l.id === 'hallowhoof'
        ? ['Ghoulsteed', 'Hauntmare', 'Calaverita']
        : catalog.species
            .filter(s => l.id !== 'aetherion' || Object.hasOwn(defaultSpeciesTiers, s.name.toLowerCase()))
            .map(s => s.name)),
    palettePool:
      l.palettePool ||
      (l.id === 'hallowhoof' ? ['Pumpkin', 'Ghoulish', 'Monochrome'] : ['Natural Gold', 'Amethyst', 'Emerald'])
  }));
  return catalog;
}
export function catalogFor(original, state) {
  const catalog = normalizeCatalog(state.library || original);
  for (const preset of baseAtmospheres.slice(4))
    if (!catalog.atmospheres.some(a => a.id === preset.id) && !state.deletedBuiltinAtmospheres?.includes(preset.id))
      catalog.atmospheres.push(structuredClone(preset));
  if (state.library)
    for (const mutation of original.mutations.filter(m => m.id?.startsWith('cosmic-') && m.type === 'Mutated'))
      if (!catalog.mutations.some(m => m.id === mutation.id || (m.type === mutation.type && m.name === mutation.name)))
        catalog.mutations.push(structuredClone(mutation));
  for (const palette of mutatedPalettes)
    if (
      !catalog.palettes.some(p => p.id === palette.id || p.name.toLowerCase() === palette.name.toLowerCase()) &&
      !state.deletedBuiltinPalettes?.includes(palette.id)
    ) {
      const copy = structuredClone(palette);
      normalizePaletteColors(copy);
      catalog.palettes.push(copy);
    }
  for (const theme of defaultThemes)
    if (!catalog.siteThemes.some(t => t.id === theme.id) && !state.deletedWebsiteThemes?.includes(theme.id))
      catalog.siteThemes.push(structuredClone(theme));
  return catalog;
}
export function draftDefinition(kind) {
  return {
    name: '',
    description: '',
    rarityTier: 4,
    attributes: {},
    speciesIds: [],
    assetSkins: [],
    textureId: '',
    layers: [],
    behaviorTags: [],
    systemId: '',
    thresholds: {},
    event: '',
    restriction: '',
    group: 'Custom',
    rarity: kind === 'eyes' ? 'Common' : 'Custom',
    type: kind === 'mutations' ? 'Standard' : 'Accessory',
    price: 0,
    theme: '',
    weight: 0,
    sizeShift: 0,
    global: true,
    traits: Object.fromEntries(traitCategories.map(k => [k, []])),
    colors:
      kind === 'palettes'
        ? Object.fromEntries(regions.map(r => [r, closestHorseColor('#d6b4df')]))
        : kind === 'siteThemes'
          ? { ...defaultThemes[1].colors }
          : ['#8a689e'],
    encounterTitle: 'A new companion awaits',
    tint: '#8c709f'
  };
}
export function validateDefinition(kind, input) {
  if (!Object.hasOwn(definitionKinds, kind) || !input || typeof input !== 'object')
    throw new Error('Choose a valid definition to edit.');
  const text = (key, max = 100, required = false) => {
    const value = input[key] ?? '';
    if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
      throw new Error(`${key} must ${required ? 'contain text and ' : ''}be ${max} characters or fewer.`);
    return value.trim();
  };
  const color = value => {
    if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value))
      throw new Error('Enter each color as a six-digit hex value, such as #D6B4DF.');
    return value.toUpperCase();
  };
  const number = (key, nullable = false) => {
    if (nullable && (input[key] === null || input[key] === '')) return null;
    if (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < 0 || input[key] > 1000000)
      throw new Error(`${key} must be between 0 and 1,000,000.`);
    return input[key];
  };
  const result = { name: text('name', 80, true), description: text('description', 4000) };
  const strings = (key, max = 100) => {
    const values = input[key] ?? [];
    if (
      !Array.isArray(values) ||
      values.length > 10000 ||
      values.some(v => typeof v !== 'string' || !v.trim() || v.length > max)
    )
      throw new Error(`${key} must contain valid text entries.`);
    return [...new Set(values.map(v => v.trim()))];
  };
  if (['species', 'palettes', 'eyes', 'mutations', 'personalities'].includes(kind)) {
    result.systemId =
      text('systemId', 100) ||
      (kind === 'mutations' ? `${systemID(input.type || 'Standard')}-${systemID(result.name)}` : systemID(result.name));
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(result.systemId))
      throw new Error('System IDs use letters, digits, underscores, and hyphens.');
  }
  if (kind === 'species') {
    if (input.palettePool !== undefined) result.palettePool = strings('palettePool');
    const tier = input.rarityTier ?? 4;
    if (!Number.isInteger(tier) || tier < 0 || tier > 4)
      throw new Error('Choose a valid rarity from Common through Cosmic.');
    result.rarityTier = tier;
    const attributes = input.attributes ?? {};
    if (
      !attributes ||
      typeof attributes !== 'object' ||
      Array.isArray(attributes) ||
      Object.keys(attributes).length > 30 ||
      Object.entries(attributes).some(
        ([k, v]) =>
          !/^[a-zA-Z][a-zA-Z0-9_]{0,59}$/.test(k) ||
          ['constructor', 'prototype', '__proto__'].includes(k) ||
          !Number.isFinite(v)
      )
    )
      throw new Error('Base attributes must be named finite numbers.');
    result.attributes = structuredClone(attributes);
    const traits = input.traits;
    if (!traits || typeof traits !== 'object' || Array.isArray(traits) || Object.keys(traits).length > 30)
      throw new Error('Provide up to 30 trait categories.');
    const entries = Object.entries(traits).map(([key, values]) => {
      if (
        !key.trim() ||
        key.length > 60 ||
        ['__proto__', 'constructor', 'prototype'].includes(key) ||
        !Array.isArray(values) ||
        values.length > 100 ||
        values.some(v => typeof v !== 'string' || !v.trim() || v.length > 100)
      )
        throw new Error('Trait categories need a name and up to 100 trait names of 100 characters or fewer.');
      return [key.trim(), [...new Set(values.map(v => v.trim()))]];
    });
    if (new Set(entries.map(([key]) => key.toLowerCase())).size !== entries.length)
      throw new Error('Each trait category needs a different name.');
    result.traits = Object.fromEntries(entries.filter(([category]) => !isUnusedTraitCategory(category)));
    result.traitsComplete = !!(result.traits.Mane?.length && result.traits.Tail?.length);
    result.event = text('event') || null;
    result.restriction = text('restriction') || null;
  }
  if (kind === 'palettes') {
    if (
      input.variationPercent != null &&
      (typeof input.variationPercent !== 'number' ||
        !Number.isFinite(input.variationPercent) ||
        input.variationPercent < 0 ||
        input.variationPercent > 100)
    )
      throw new Error('Color variance must be between 0 and 100%.');
    result.variationPercent = input.variationPercent ?? null;
    result.speciesIds = strings('speciesIds');
    result.assetSkins = strings('assetSkins', 200);
    if (input.global !== undefined && typeof input.global !== 'boolean')
      throw new Error('Choose whether the palette is global.');
    result.global = input.global ?? !result.speciesIds.length;
    result.colors = Object.fromEntries(regions.map(r => [r, closestHorseColor(color(input.colors?.[r]))]));
    Object.assign(result, { group: text('group', 80, true), complete: true });
  }
  if (kind === 'eyes') {
    if (!Array.isArray(input.colors) || !input.colors.length || input.colors.length > 6)
      throw new Error('Choose one to six eye colors.');
    result.colors = input.colors.map(color);
    result.rarity = text('rarity', 60, true);
    if (input.cosmicType) {
      if (!Object.hasOwn(cosmicEyeColors, input.cosmicType)) throw new Error('Choose a valid Cosmic horse type.');
      result.cosmicType = input.cosmicType;
      result.colors = [cosmicEyeColors[input.cosmicType]];
      result.name = input.cosmicType;
      result.rarity = 'Cosmic';
      result.systemId = cosmicEyeId(input.cosmicType);
    } else if (result.rarity === 'Cosmic') throw new Error('Cosmic eyes are reserved for Cosmic artwork.');
    result.textureId = text('textureId', 200) || `eye-${systemID(result.name)}`;
    if (!Array.isArray(input.layers ?? []) || (input.layers || []).length > 20)
      throw new Error('Provide up to 20 eye layers.');
    result.layers = (input.layers || []).map((layer, i) => {
      if (
        !layer ||
        typeof layer !== 'object' ||
        Array.isArray(layer) ||
        typeof layer.textureId !== 'string' ||
        layer.textureId.length > 200 ||
        (layer.opacity !== undefined && (!Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1))
      )
        throw new Error('Eye layers need textureId and optional opacity from 0 to 1.');
      return {
        id: String(layer.id || `layer-${i + 1}`).slice(0, 100),
        textureId: layer.textureId,
        ...(layer.color ? { color: color(layer.color) } : {}),
        opacity: layer.opacity ?? 1
      };
    });
  }
  if (kind === 'mutations') {
    result.emoji = text('emoji', 32);
    Object.assign(result, {
      type: text('type', 60, true),
      weight: number('weight', true),
      thresholds: validateThresholds(input.thresholds)
    });
    result.sizeShift = input.sizeShift ?? (result.name === 'Dwarfism' ? -1 : result.name === 'Gigantism' ? 1 : 0);
    if (!Number.isInteger(result.sizeShift) || Math.abs(result.sizeShift) > 10)
      throw new Error('Size shift must be an integer between -10 and 10.');
    if (result.weight !== null && !Number.isInteger(result.weight))
      throw new Error('Mutation weights must be whole ticket counts.');
  }
  if (kind === 'personalities') {
    result.behaviorTags = strings('behaviorTags');
    result.emoji = text('emoji', 32);
  }
  if (kind === 'items')
    Object.assign(result, {
      type: text('type', 60, true),
      rarity: text('rarity', 60, true),
      price: number('price'),
      theme: text('theme')
    });
  if (kind === 'themes') result.event = text('event');
  if (kind === 'atmospheres')
    Object.assign(result, { tint: color(input.tint), encounterTitle: text('encounterTitle', 100, true) });
  if (kind === 'siteThemes') result.colors = Object.fromEntries(themeTokens.map(k => [k, color(input.colors?.[k])]));
  return result;
}
