import { updateEconomyDefaults } from './economy.js';
import { advanceCosmics, atLimit, isBonus, period, placeCosmics, resumeShoe, rollCosmic, useShoe } from './cosmics.js';
import { cosmicRates, totalChance } from '../public/cosmic-rules.js';
import { questDefaults } from '../public/quest-rules.js';
import { equip, syncEquipment, migrateEquipment } from './equipment.js';
import { refreshBonds, fulfillBond } from './bonds.js';
import { saveBondItem, extraHarvest } from '../public/bond-items.js';
import { progressAfter } from '../public/bond-rules.js';
import { completeCare, groom, pet, feed } from './care.js';
import { refreshQuests, recordForaging, recordCare, claimQuest, resetQuestProgress } from './quests.js';
import { validateTownSettings } from '../public/town-settings.js';
import { validateDeveloperChanges } from '../public/developer-registry.js';
import { rememberPlots, plantSeed, harvestGarden, buyPlot, clearPlot } from './garden.js';
import { addItem, buyItem, checkout, payForTaming } from './inventory.js';
import { migrateHorseColors } from '../public/horse-colors.js';
import { forageRewards, HARVESTS } from '../public/harvest-rewards.js';
import { copyHorseOverrideField, horseOverrideValue } from '../public/horse-override-markers.js';
import { horseTraitLimits } from '../public/horse-update-fields.js';
// @ts-check
import { regularEyes, isCosmicEye, isCosmicPalette } from '../public/cosmic-types.js';
import { limits, formatLimit } from '../public/limits.js';
import { withLocalDefaults } from '../public/local-defaults.js';
import { regenerateHorse, horseFingerprint, validateHorseRules } from './horse-regeneration.js';
import { migrateHorseVersion } from '../public/horse-version.js';
import { ConfigurationFiles } from './configuration.js';
import { readHorseSkills } from '../public/skill-progress.js';
import { synchronizeCosmicPalettes } from './cosmic-palettes.js';
import { paletteAdditionsVersion, missingBundledPalettes } from './palette-additions.js';
import { updatedBundledPalettes } from './palette-updates.js';
import { traitDefaultsVersion, withTraitDefaults } from './trait-defaults.js';
import { removeUnusedTraits } from '../public/unused-traits.js';
import { validateRaritySettings } from '../public/rarity-settings.js';
import { horseSalePrice, saleModifiers, validateSaleModifiers } from '../public/sale-pricing.js';
import {
  registryKinds,
  defaultSpawnSettings,
  validateSpawnSettings,
  zoneCreatures,
  validateCreatures
} from '../public/spawn-config.js';
import { localCalendarDate } from '../public/dates.js';
import { readHorseDocument } from '../public/horse-transfer.js';
import { validateHorseName, horseRecords } from '../public/horse-fields.js';
import { mkdir, readFile, copyFile } from 'node:fs/promises';
import { replaceDurable, writeDurable, copyDurable, pruneBackups } from './durable-file.js';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { cooldownSeconds } from '../public/encounter-cooldown.js';
import { createEncounters } from './encounters.js';
import { locationsFor, validateZone } from '../public/zones.js';
import { catalogFor, validateDefinition, definitionKinds, normalizeSiteTheme } from '../public/definitions.js';
import { validateKeeper } from '../public/keeper.js';
import { moveHorseInFolders } from './horse-folders.js';
import { inventorySalePrice, inventorySaleTotal, itemSalePrices } from '../public/item-sales.js';

const snapshotIntervalMs = 60 * 60 * 1000;
const backupsPerKind = 20;
// Automatic upgrade backups. Manual `save-` backups are never pruned.
const upgradeBackupPrefixes = [
  'pre-spawning-',
  'pre-palette-additions-',
  'pre-trait-defaults-',
  'pre-unused-traits-',
  'pre-cosmic-zone-cleanup-',
  'pre-horse-version-',
  'pre-horse-skills-',
  'pre-horse-colors-',
  'pre-cosmic-palettes-',
  'pre-horse-updates-',
  'pre-owner-identity-',
  'pre-starter-lassos-',
  'pre-sound-effects-'
];

/** Applies save-format upgrades to one horse in place and reports which kinds changed. */
function upgradeHorse(horse, state) {
  const unusedTraits = removeUnusedTraits(horse);
  const version = migrateHorseVersion(horse);
  let details = false;
  if (horse.species === 'Friesan') {
    horse.species = 'Friesian';
    details = true;
  }
  const skills = readHorseSkills(horse.skills);
  skills.bond = progressAfter(skills.bond, state, 0).value;
  if (JSON.stringify(skills) !== JSON.stringify(horse.skills)) {
    horse.skills = skills;
    details = true;
  }
  return { version, details, unusedTraits, colors: migrateHorseColors(horse) };
}

function recordHorseSale(next, horse) {
  const salePricing = horseSalePrice(horse, next.settings);
  if (!Number.isSafeInteger(next.gold + salePricing.total))
    throw new Error('This sale would exceed the supported gold balance.');
  next.sold.push({ ...horse, soldAt: new Date().toISOString(), soldFor: salePricing.total, salePricing });
  next.gold += salePricing.total;
  next.transactions.push({
    id: randomUUID(),
    type: 'Horse sold',
    horseId: horse.id,
    horseName: horse.name,
    species: horse.species,
    amount: salePricing.total,
    salePricing,
    at: new Date().toISOString()
  });
}

export class GameStore {
  constructor(directory, catalog, defaults, options = {}) {
    this.directory = directory;
    this.catalog = catalog;
    this.defaults = defaults;
    /** @type {Promise<unknown>} */
    this.queue = Promise.resolve();
    this.files = new ConfigurationFiles(directory);
    this.rng = options.rng;
    this.cosmicRng = options.cosmicRng;
    this.horseUpdatePreviews = new Map();
    /** @type {import('./types.js').SaveState | undefined} */
    this.state = undefined;
  }
  async init() {
    await mkdir(join(this.directory, 'player'), { recursive: true });
    await mkdir(join(this.directory, 'backups'), { recursive: true });
    this.file = join(this.directory, 'player', 'save.json');
    let existingSave = true;
    try {
      this.state = JSON.parse(await readFile(this.file, 'utf8'));
      if (
        this.state.version !== 1 ||
        !Array.isArray(this.state.horses) ||
        !Array.isArray(this.state.sold) ||
        !this.state.settings
      )
        throw new Error('Invalid save structure');
    } catch (error) {
      if (error.code !== 'ENOENT')
        throw new Error(`Cannot read save; existing file has been preserved. ${error.message}`, { cause: error });
      existingSave = false;
      // The starter grant must survive the player save that configured it.
      await this.files.recover({});
      let startingLassos = this.defaults.startingLassos ?? 5;
      try {
        startingLassos = await this.files.json('starting-lassos.json');
      } catch (readError) {
        if (readError.code !== 'ENOENT') throw readError;
      }
      validateDeveloperChanges({ startingLassos }, this.defaults);
      this.state = {
        version: 1,
        keeperId: randomUUID(),
        gold: this.defaults.startingGold,
        settings: { ...structuredClone(this.defaults), startingLassos },
        horses: [],
        sold: [],
        starterLassosGranted: true,
        equipmentVersion: 1,
        economyVersion: 1,
        inventory: startingLassos ? [{ id: 'lasso', name: 'Lassos', type: 'gear', count: startingLassos }] : [],
        transactions: [],
        encounters: {},
        searches: {},
        createdAt: new Date().toISOString(),
        savedAt: null
      };
      await this.persist(this.state, false);
    }
    resumeShoe(this.state, Date.now());
    if (existingSave) updateEconomyDefaults(this.state);
    this.state.settings = withLocalDefaults(this.defaults, this.state.settings);
    delete this.state.settings.websiteThemeMode;
    if (this.state.library?.siteThemes)
      this.state.library.siteThemes = this.state.library.siteThemes.map(normalizeSiteTheme);
    this.state.customLocations ??= [];
    this.state.settings.saleModifiers = validateSaleModifiers(saleModifiers(this.state.settings));
    if (existingSave) await this.files.recover(this.state);
    if (!(await this.files.exists())) {
      if (existingSave)
        await copyFile(this.file, join(this.directory, 'backups', `pre-spawning-${Date.now()}-${randomUUID()}.json`));
      const seeded = this.files.seed(catalogFor(this.catalog, this.state), this.state);
      const next = this.snapshot();
      await this.files.commit(seeded, async revision => {
        await this.files.read(seeded.catalog);
        next.configurationRevision = revision;
        next.paletteAdditionsVersion = paletteAdditionsVersion;
        next.traitDefaultsVersion = traitDefaultsVersion;
        await this.persist(next);
      });
      this.state = next;
    }
    await this.addBundledPalettes();
    await this.addDefaultTraits();
    await this.removeUnusedSpeciesTraits();
    await this.upgradeHorses();
    if (this.state.equipmentVersion !== 1) {
      const next = this.snapshot();
      migrateEquipment(next);
      await copyFile(
        this.file,
        join(this.directory, 'backups', 'pre-equipment-' + Date.now() + '-' + randomUUID() + '.json')
      );
      await this.persist(next, false);
      this.state = next;
    }
    await this.initializeOwnerIdentity();
    await this.readConfiguration();
    if (!this.state.starterLassosGranted) await this.grantLegacyLassos();
    await this.pruneOldBackups();
    this.nextBase = atLimit(this.state) ? Infinity : Date.now() + period(this.state);
    return this;
  }
  async grantLegacyLassos() {
    // Earlier saves have no receipt. The current stack cannot tell us what was spent.
    const next = this.snapshot();
    addItem(next, { id: 'lasso', name: 'Lassos', type: 'gear', count: 5 });
    next.starterLassosGranted = true;
    await copyFile(this.file, join(this.directory, 'backups', `pre-starter-lassos-${Date.now()}-${randomUUID()}.json`));
    await this.persist(next, false);
    this.state = next;
  }
  async initializeOwnerIdentity() {
    const legacyHorses = [...this.state.horses, ...this.state.sold].filter(horse => !horse.originalOwner);
    if (this.state.keeperId && !legacyHorses.length) return;
    const next = this.snapshot();
    next.keeperId ??= randomUUID();
    // Legacy stable/archive horses predate owner provenance; future imports always carry it.
    for (const horse of [...next.horses, ...next.sold])
      horse.originalOwner ??= { id: next.keeperId, name: next.keeper?.name || 'Horsekeeper' };
    await copyFile(this.file, join(this.directory, 'backups', `pre-owner-identity-${Date.now()}-${randomUUID()}.json`));
    await this.persist(next);
    this.state = next;
  }
  // Retired categories are removed without changing other traits or spawn assignments.
  async removeUnusedSpeciesTraits() {
    const species = await this.files.json('species.json');
    if (!species.map(removeUnusedTraits).some(Boolean)) return;
    const configuration = await this.files.read(catalogFor(this.catalog, this.state));
    const next = this.snapshot();
    for (const entry of next.library?.species || []) removeUnusedTraits(entry);
    for (const traits of Object.values(next.library?.traits || {})) removeUnusedTraits({ traits });
    const backup = `pre-unused-traits-${Date.now()}-${randomUUID()}`;
    await copyFile(this.file, join(this.directory, 'backups', `${backup}.json`));
    await copyFile(this.files.path('species.json'), join(this.directory, 'backups', `${backup}-species.json`));
    await this.files.commit(
      configuration,
      async revision => {
        next.configurationRevision = revision;
        await this.persist(next);
      },
      { 'species.json': species }
    );
    this.state = next;
  }

  // One-time additive upgrade; later trait edits and removals remain intentional.
  async addDefaultTraits() {
    if ((this.state.traitDefaultsVersion || 0) >= traitDefaultsVersion) return;
    const configuration = await this.files.read(catalogFor(this.catalog, this.state));
    const original = await this.files.json('species.json');
    const species = withTraitDefaults(this.catalog, original);
    const next = this.snapshot();
    next.traitDefaultsVersion = traitDefaultsVersion;
    if (JSON.stringify(species) === JSON.stringify(original)) {
      await this.persist(next);
      this.state = next;
      return;
    }
    const backup = `pre-trait-defaults-${Date.now()}-${randomUUID()}`;
    await copyFile(this.file, join(this.directory, 'backups', `${backup}.json`));
    await copyFile(this.files.path('species.json'), join(this.directory, 'backups', `${backup}-species.json`));
    await this.files.commit(
      configuration,
      async revision => {
        await this.files.read(catalogFor(this.catalog, this.state));
        next.configurationRevision = revision;
        await this.persist(next);
      },
      { 'species.json': species }
    );
    this.state = next;
  }

  // One-time upgrade: adds bundled palettes and updates untouched defaults, preserving local customizations.
  async addBundledPalettes() {
    if ((this.state.paletteAdditionsVersion || 0) >= paletteAdditionsVersion) return;
    const configuration = await this.files.read(catalogFor(this.catalog, this.state));
    const additions = missingBundledPalettes(this.catalog, configuration.catalog, this.state);
    const registry = await this.files.json('palettes.json');
    const updated = updatedBundledPalettes(this.catalog, registry, this.state);
    const next = this.snapshot();
    next.paletteAdditionsVersion = paletteAdditionsVersion;
    if (!additions.length && updated.every((palette, i) => palette === registry[i])) {
      await this.persist(next);
      this.state = next;
      return;
    }
    const backup = `pre-palette-additions-${Date.now()}-${randomUUID()}`;
    await copyFile(this.file, join(this.directory, 'backups', `${backup}.json`));
    await copyFile(this.files.path('palettes.json'), join(this.directory, 'backups', `${backup}-palettes.json`));
    // Only palettes.json is written; customized entries retain their stored form.
    const palettes = [...updated, ...additions];
    try {
      await this.files.commit(
        configuration,
        async revision => {
          await this.files.read(catalogFor(this.catalog, this.state));
          next.configurationRevision = revision;
          await this.persist(next);
        },
        { 'palettes.json': palettes }
      );
    } catch (error) {
      // The transaction restored the previous files; play continues and the upgrade retries next launch.
      console.warn(`Bundled palette upgrade skipped: ${error.message}`);
      return;
    }
    this.state = next;
  }
  async persist(next, backup = true) {
    next.savedAt = new Date().toISOString();
    if (backup) {
      // One-step undo for the change being saved; the delete dialog promises this file.
      await copyFile(this.file, join(this.directory, 'backups', 'previous-save.json'));
      await this.snapshotIfDue();
    }
    // Compact JSON: about a third smaller and faster to write than pretty-printed saves.
    await replaceDurable(this.file, JSON.stringify(next) + '\n');
  }
  // Keeps a point-in-time copy before the first change of each session and at most hourly after.
  async snapshotIfDue() {
    const now = Date.now();
    if (this.lastSnapshotAt !== undefined && now - this.lastSnapshotAt < snapshotIntervalMs) return;
    await copyDurable(this.file, join(this.directory, 'backups', `snapshot-${now}.json`));
    this.lastSnapshotAt = now;
    await pruneBackups(join(this.directory, 'backups'), 'snapshot-', backupsPerKind);
  }
  async pruneOldBackups() {
    const directory = join(this.directory, 'backups');
    for (const prefix of upgradeBackupPrefixes) await pruneBackups(directory, prefix, backupsPerKind);
  }
  snapshot() {
    return structuredClone(this.state);
  }
  getCatalog(state = this.state) {
    const catalog = catalogFor(this.catalog, state);
    if (this.configuration) {
      for (const kind of registryKinds) catalog[kind] = structuredClone(this.configuration.catalog[kind]);
      catalog.locations = structuredClone(this.configuration.zones);
      catalog.traits = Object.fromEntries(catalog.species.map(s => [s.name, s.traits]));
      catalog.spawning = structuredClone(this.configuration.settings);
      catalog.rarities = structuredClone(this.configuration.catalog.rarities);
    }
    return catalog;
  }
  // Reloads configuration only when its files changed (game edits or hand edits), then reapplies
  // the cleanups that depend on it. Unchanged files cost one stat per file.
  async readConfiguration() {
    const signature = await this.files.signature();
    if (this.configuration && signature === this.configurationSignature) return;
    await this.loadConfiguration();
    this.configurationSignature = await this.files.signature();
  }
  // Save-only upgrades run once at startup; imported horses get the same upgrade on import.
  async upgradeHorses() {
    const next = this.snapshot();
    const results = horseRecords(next).map(horse => upgradeHorse(horse, next));
    const colorsChanged = results.some(result => result.colors);
    if (colorsChanged) next.horseColorNoticePending = true;
    const prefixes = [
      colorsChanged && 'pre-horse-colors-',
      results.some(result => result.version) && 'pre-horse-version-',
      results.some(result => result.unusedTraits) && 'pre-unused-traits-',
      results.some(result => result.details) && 'pre-horse-skills-'
    ].filter(Boolean);
    if (!prefixes.length) return;
    for (const prefix of prefixes)
      await copyFile(this.file, join(this.directory, 'backups', `${prefix}${Date.now()}-${randomUUID()}.json`));
    await this.persist(next);
    this.state = next;
  }
  async loadConfiguration() {
    const configuration = await this.files.read(catalogFor(this.catalog, this.state));
    const overrides = new Set(this.state.customLocations.map(z => z.id));
    this.state.customLocations = configuration.zones
      .filter(z => z.custom || overrides.has(z.id))
      .map(z => structuredClone(z));
    this.configuration = configuration;
    const upgradeCosmics = Object.keys(configuration.cosmicFiles).length > 0;
    const cleanup =
      configuration.needsPaletteCleanup ||
      configuration.needsSpeciesSpellingCleanup ||
      configuration.needsCosmicEyeCleanup;
    if (cleanup || upgradeCosmics) {
      const next = this.snapshot();
      await copyFile(
        this.file,
        join(this.directory, 'backups', `pre-cosmic-zone-cleanup-${Date.now()}-${randomUUID()}.json`)
      );
      await this.files.commit(
        configuration,
        async revision => {
          next.configurationRevision = revision;
          await this.persist(next);
        },
        cleanup ? undefined : configuration.cosmicFiles
      );
      this.state = next;
    }
    const next = this.snapshot();
    if (synchronizeCosmicPalettes(horseRecords(next), this.getCatalog(next))) {
      await copyFile(
        this.file,
        join(this.directory, 'backups', `pre-cosmic-palettes-${Date.now()}-${randomUUID()}.json`)
      );
      await this.persist(next);
      this.state = next;
    }
  }
  refreshConfiguration() {
    const run = this.queue.then(() => this.readConfiguration());
    this.queue = run.catch(() => {});
    return run;
  }
  previewHorseUpdates(payload = {}) {
    const run = this.queue.then(async () => {
      await this.readConfiguration();
      if (!this.state.settings.horseUpdatesEnabled) throw new Error('Enable Horse Updates before updating horses.');
      if (
        !Array.isArray(payload.ids) ||
        !payload.ids.length ||
        payload.ids.length > 100 ||
        new Set(payload.ids).size !== payload.ids.length
      )
        throw new Error('Select 1–100 different stable horses.');
      if (typeof payload.allowDuplicates !== 'boolean')
        throw new Error('Choose whether this update allows duplicate mutations.');
      const catalog = this.getCatalog();
      const selected = payload.ids.map(id => {
        const horse = this.state.horses.find(h => h.id === id);
        if (!horse) throw new Error('Choose horses currently in your stable.');
        return horse;
      });
      validateHorseRules(payload.rules);
      const previous = payload.previousToken ? this.horseUpdatePreviews.get(payload.previousToken) : null;
      if (
        payload.previousToken &&
        (!previous ||
          previous.expires < Date.now() ||
          previous.catalog !== horseFingerprint(catalog) ||
          previous.settings !== horseFingerprint(this.state.settings))
      )
        throw new Error('The horse or configuration changed. Reroll again.');
      const results = selected.map(original => {
        const prior = previous?.results.find(result => result.id === original.id);
        if (
          previous &&
          (!prior ||
            !prior.source ||
            ['species', 'speciesId', 'mutations'].some(
              key => JSON.stringify(prior.source[key]) !== JSON.stringify(original[key])
            ) ||
            Object.keys(payload.rules).some(
              key =>
                JSON.stringify(horseOverrideValue(prior.source, key)) !==
                JSON.stringify(horseOverrideValue(original, key))
            ))
        )
          throw new Error('The horse changed in a way that affects these choices. Reroll again.');
        const base = structuredClone(original),
          rules = { ...payload.rules };
        if (prior)
          for (const key of Object.keys(rules)) {
            if (!previous.rules?.[key]) continue;
            copyHorseOverrideField(prior.horse, base, key);
            if (key === 'species')
              for (const category of Object.keys(horseTraitLimits))
                copyHorseOverrideField(prior.horse, base, 'trait:' + category);
            if (payload.rerollKey !== key && JSON.stringify(rules[key]) === JSON.stringify(previous.rules[key]))
              delete rules[key];
          }
        const result = regenerateHorse(base, rules, catalog, this.state, {
          rng: this.rng,
          allowDuplicates: payload.allowDuplicates
        });
        for (const key of [...(result.horse.overriddenFields || [])])
          if (
            !original.overriddenFields?.includes(key) &&
            JSON.stringify(horseOverrideValue(result.horse, key)) === JSON.stringify(horseOverrideValue(original, key))
          ) {
            result.horse.overriddenFields = result.horse.overriddenFields.filter(field => field !== key);
            if (result.horse.overrideOriginals) delete result.horse.overrideOriginals[key];
          }
        const changes = Object.keys(result.horse)
          .filter(
            key =>
              !['overriddenFields', 'overrideOriginals', 'generationVersion', 'lastRegeneratedAt'].includes(key) &&
              JSON.stringify(result.horse[key]) !== JSON.stringify(original[key])
          )
          .map(key => ({ field: key, before: original[key] ?? null, after: result.horse[key] ?? null }));
        if (
          !changes.length &&
          JSON.stringify(original.overriddenFields) !== JSON.stringify(result.horse.overriddenFields)
        )
          changes.push({
            field: 'Override status',
            before: original.overriddenFields || [],
            after: result.horse.overriddenFields || []
          });
        return {
          id: original.id,
          name: original.name || original.species,
          before: horseFingerprint(original),
          source: structuredClone(original),
          schemaVersion: original.schemaVersion,
          revision: original.revision,
          ...result,
          changes
        };
      });
      const preview = {
        token: randomUUID(),
        rules: structuredClone(payload.rules),
        expires: Date.now() + 600000,
        catalog: horseFingerprint(catalog),
        settings: horseFingerprint(this.state.settings),
        results
      };
      for (const [token, value] of this.horseUpdatePreviews)
        if (value.expires < Date.now()) this.horseUpdatePreviews.delete(token);
      while (this.horseUpdatePreviews.size >= 10)
        this.horseUpdatePreviews.delete(this.horseUpdatePreviews.keys().next().value);
      this.horseUpdatePreviews.set(preview.token, preview);
      return {
        preview: {
          token: preview.token,
          expires: preview.expires,
          items: results.map(({ horse, before, source, ...result }) => result)
        }
      };
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async advanceClock(now) {
    if (Math.min(this.nextBase, this.state.activeShoe?.nextAt ?? Infinity) > now) return;
    await this.readConfiguration();
    const next = this.snapshot();
    const { changed, nextBase } = advanceCosmics(
      next,
      this.getCatalog(next),
      this.nextBase,
      this.cosmicZone,
      this.cosmicRng,
      now
    );
    if (changed) {
      // Automatic rolls must preserve the player's one-step undo.
      await this.persist(next, false);
      this.state = next;
    }
    this.nextBase = nextBase;
  }
  tickCosmics({ closing = false, zone = undefined } = {}) {
    const run = this.queue.then(async () => {
      await this.advanceClock(Date.now());
      if (zone !== undefined) this.cosmicZone = zone;
      if (closing && this.state.activeShoe) {
        const next = this.snapshot();
        await this.persist(next, false);
        this.state = next;
      }
    });
    this.queue = run.catch(() => {});
    return run;
  }
  action(type, payload = {}, receipt = {}) {
    const run = this.queue.then(async () => {
      await this.advanceClock(Date.now());
      await this.readConfiguration();
      const next = this.snapshot();
      const catalog = this.getCatalog(next);
      if (type === 'acknowledge-horse-colors') {
        if (!next.horseColorNoticePending) return this.state;
        delete next.horseColorNoticePending;
        // Keep the pre-migration undo file intact when only dismissing the notice.
        await this.persist(next, false);
        this.state = next;
        return next;
      }
      const refreshed = refreshQuests(next);
      if (type === 'refresh-bonds') {
        const prior = JSON.stringify(next.bonds);
        refreshBonds(next, Date.now(), this.rng);
        if (!refreshed && prior === JSON.stringify(next.bonds)) return this.state;
        await this.persist(next, false);
        this.state = next;
        return next;
      }
      if (type === 'refresh-quests') {
        if (!refreshed) return this.state;
        // Calendar housekeeping must not replace the player's one-step undo.
        await this.persist(next, false);
        this.state = next;
        return next;
      }
      if (type === 'generate-bonds') {
        if (next.settings.developerSettingsVisible !== true)
          throw Error('Enable Developer Settings to generate requests.');
        refreshBonds(next, Date.now(), this.rng, true);
      } else if (type === 'fulfill-bond') {
        receipt.bond = fulfillBond(next, payload);
      } else if (type === 'equip-care') {
        equip(next, payload);
      } else if (type === 'save-bond-item') {
        saveBondItem(next, payload, 'care-' + randomUUID());
        syncEquipment(next);
      } else if (['care-groom', 'care-feed', 'care-pet'].includes(type)) {
        const id = type.slice(5);
        completeCare(next, payload, id, { feed, pet, groom }[id]);
        recordCare(next, id, payload.id);
      } else if (type === 'reset-care-actions') {
        if (next.settings.developerSettingsVisible !== true)
          throw new Error('Enable Developer Settings to reset bonding actions.');
        const horses = next.horses.filter(horse => horse.care);
        if (!horses.length) return this.state;
        for (const horse of horses) delete horse.care;
      } else if (type === 'reset-quest-progress') {
        if (next.settings.developerSettingsVisible !== true)
          throw new Error('Enable Developer Settings to reset quests.');
        resetQuestProgress(next);
      } else if (type === 'force-cosmic') {
        if (next.settings.developerSettingsVisible !== true)
          throw Error('Enable Developer Settings to force a Cosmic roll.');
        rollCosmic(next, catalog, this.cosmicRng, 1, true);
      } else if (type === 'use-horseshoe') {
        useShoe(next, payload.id, catalog, this.cosmicRng, Date.now());
      } else if (type === 'claim-quest') {
        claimQuest(next, payload);
      } else if (type === 'complete-forage') {
        if (
          typeof payload.roundId !== 'string' ||
          !/^[a-zA-Z0-9-]{1,64}$/.test(payload.roundId) ||
          !payload.counts ||
          typeof payload.counts !== 'object' ||
          Array.isArray(payload.counts) ||
          Object.entries(payload.counts).some(
            ([food, count]) =>
              !Object.hasOwn(HARVESTS, food) || !Number.isSafeInteger(count) || count < 0 || count > 1000000
          )
        )
          throw new Error('Choose valid forage totals.');
        if (next.foragingReceipts?.some(receipt => receipt.id === payload.roundId)) return this.state;
        recordForaging(next, payload.counts);
        const rewards = Object.entries(payload.counts).flatMap(([food, count]) =>
          forageRewards(food, count, extraHarvest(next, food, 'foraging'))
        );
        for (const reward of rewards) addItem(next, reward);
        next.foragingReceipts = [...(next.foragingReceipts || []).slice(-63), { id: payload.roundId, rewards }];
      } else if (type === 'developer-settings') {
        const changes = validateDeveloperChanges(payload, this.defaults);
        if (changes.some(field => field.scope === 'town')) rememberPlots(next);
        for (const { scope, key, value } of changes) {
          if (scope === 'balance') {
            const amount = value - next.gold;
            next.gold = value;
            if (amount)
              next.transactions.push({
                id: randomUUID(),
                type: 'Developer balance adjustment',
                amount,
                at: new Date().toISOString()
              });
            continue;
          }
          const target = scope ? (next.settings[scope] ??= {}) : next.settings;
          if (value === '') delete target[key];
          else target[key] = value;
          if (scope === 'itemSalePrices') next.settings.customItemSalePrices = true;
          if (key === 'searchCooldownEnabled' && !value) next.searchAvailableAt = 0;
        }
        if (totalChance(cosmicRates(next.settings, catalog.spawning)) > 100)
          throw Error('Combined Cosmic chances cannot exceed 100%.');
        const q = next.settings.quests;
        for (const id of ['feed', 'groom']) {
          if ((q?.[id + 'Min'] ?? questDefaults[id + 'Min']) > (q?.[id + 'Max'] ?? questDefaults[id + 'Max']))
            throw new Error('The ' + id + ' minimum cannot exceed its maximum.');
        }
      } else if (type === 'town-settings') {
        const settings = validateTownSettings(payload);
        rememberPlots(next);
        next.settings.town = settings;
      } else if (type === 'activities-settings') {
        if (
          !Number.isInteger(payload.gridSize) ||
          payload.gridSize < 4 ||
          payload.gridSize > 16 ||
          !Number.isFinite(payload.secondsPerItem) ||
          payload.secondsPerItem < 0 ||
          payload.secondsPerItem > 60 ||
          !Number.isInteger(payload.secondsPerItem * 4) ||
          !Number.isInteger(payload.totalSeconds ?? 60) ||
          (payload.totalSeconds ?? 60) < 1 ||
          (payload.totalSeconds ?? 60) > 3600 ||
          typeof payload.noTimer !== 'boolean' ||
          !Number.isInteger(payload.foodCount) ||
          payload.foodCount < 1 ||
          payload.foodCount > 5
        )
          throw new Error('Choose valid activity settings.');
        next.settings.activities = {
          gridSize: payload.gridSize,
          secondsPerItem: payload.secondsPerItem,
          totalSeconds: payload.totalSeconds ?? 60,
          noTimer: payload.noTimer,
          foodCount: payload.foodCount
        };
      } else if (type === 'forage') {
        const names = { apple: 'Apples', carrot: 'Carrots', berry: 'Berries', peach: 'Peaches', flower: 'Flowers' };
        if (
          !Object.hasOwn(names, payload.food) ||
          !Number.isInteger(payload.count) ||
          payload.count < 3 ||
          payload.count > 256
        )
          throw new Error('Choose a valid food chain of 3 to 256 items.');
        for (const reward of forageRewards(payload.food, payload.count)) addItem(next, reward);
      } else if (type === 'buy-plot') {
        buyPlot(next, payload.plot);
      } else if (type === 'clear-plot' || type === 'replace-plant') {
        receipt.harvest = clearPlot(next, payload.plot, payload.plantId, this.rng);
        if (type === 'replace-plant') plantSeed(next, payload.plot, payload.id);
      } else if (type === 'plant-seed' || type === 'plant-apple-tree') {
        plantSeed(next, payload.plot, type === 'plant-apple-tree' ? 'apple-tree-seed' : payload.id);
      } else if (['harvest-plot', 'harvest-apple-tree', 'harvest-all'].includes(type)) {
        receipt.harvest = harvestGarden(next, payload.id, type === 'harvest-all', this.rng);
      } else if (type === 'checkout') {
        checkout(next, payload.items);
      } else if (type === 'buy-item') {
        buyItem(next, payload.id);
      } else if (type === 'item-sale-settings') {
        next.settings.itemSalePrices = itemSalePrices({ itemSalePrices: payload.prices });
        next.settings.customItemSalePrices = true;
      } else if (['sell-food', 'sell-item', 'delete-item'].includes(type)) {
        const itemType = type === 'sell-food' ? 'food' : payload.itemType;
        const index = (next.inventory || []).findIndex(item => item.id === payload.id && item.type === itemType);
        const item = next.inventory[index];
        if (!item || !Number.isSafeInteger(payload.count) || payload.count < 1 || payload.count > item.count)
          throw new Error('Choose a quantity available in your inventory.');
        const selling = type !== 'delete-item';
        const unitPrice = selling ? inventorySalePrice(item, next.settings) : 0;
        if (selling && payload.unitPrice !== undefined && payload.unitPrice !== unitPrice)
          throw new Error('The sale price changed. Reopen the sale to see the current price.');
        const amount = selling ? inventorySaleTotal(item, next.settings, payload.count) : 0;
        if (selling && payload.total !== undefined && payload.total !== amount)
          throw Error('The sale price changed. Reopen the sale to see the current price.');
        if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(next.gold + amount))
          throw new Error('This sale would exceed the supported gold balance.');
        item.count -= payload.count;
        if (item.durability) delete item.wear;
        if (!item.count) next.inventory.splice(index, 1);
        if (selling) {
          next.gold += amount;
          next.transactions.push({
            id: randomUUID(),
            type: item.type === 'food' ? 'Food sold' : 'Item sold',
            itemType: item.type,
            itemId: item.id,
            itemName: item.name,
            rarity: item.rarity || 'common',
            count: payload.count,
            unitPrice,
            amount,
            at: new Date().toISOString()
          });
        }
      } else if (type === 'horse-updates-enabled') {
        if (typeof payload.enabled !== 'boolean') throw new Error('Choose whether horse updates are enabled.');
        next.settings.horseUpdatesEnabled = payload.enabled;
      } else if (type === 'apply-horse-updates') {
        if (!next.settings.horseUpdatesEnabled) throw new Error('Enable Horse Updates before updating horses.');
        const preview = this.horseUpdatePreviews.get(payload.token);
        if (!preview || preview.expires < Date.now()) throw new Error('This preview expired. Generate a new preview.');
        if (preview.catalog !== horseFingerprint(catalog) || preview.settings !== horseFingerprint(next.settings))
          throw new Error('Configuration changed. Generate a new preview.');
        for (const result of preview.results) {
          const index = next.horses.findIndex(h => h.id === result.id);
          if (index < 0 || horseFingerprint(next.horses[index]) !== result.before)
            throw new Error('A selected horse changed. Generate a new preview.');
          if (result.changes.length) next.horses[index] = structuredClone(result.horse);
        }
        if (!preview.results.some(result => result.changes.length)) throw new Error('This preview has no changes.');
        await copyFile(
          this.file,
          join(this.directory, 'backups', 'pre-horse-updates-' + Date.now() + '-' + randomUUID() + '.json')
        );
      } else if (type === 'search' || type === 'visit') {
        const location = locationsFor(catalog, next).find(l => l.id === payload.locationId && l.enabled);
        if (!location) throw new Error('Unknown location.');
        if (type === 'search' && cooldownSeconds(next))
          throw new Error('Awaiting Respawn: the search cooldown is still active.');
        // Zones are never left empty; the cooldown only gates searching for a fresh set.
        if (type === 'search' || !next.encounters[location.id]?.length) {
          const searchNumber = next.searches[location.id] || 0;
          const bonuses = next.encounters[location.id]?.filter(isBonus) ?? [];
          next.encounters[location.id] = createEncounters(
            catalog,
            location.id,
            next.settings.horsesPerSearch,
            searchNumber,
            location,
            this.rng
          );
          next.encounters[location.id].push(...bonuses);
          next.searches[location.id] = searchNumber + 1;
          if (type === 'search' && next.settings.searchCooldownEnabled)
            next.searchAvailableAt = Date.now() + next.settings.searchCooldownSeconds * 1000;
        }
        placeCosmics(next, catalog, location, this.cosmicRng);
      } else if (type === 'catch' || (type === 'sell' && payload.tame === true)) {
        const selling = type === 'sell';
        if (selling && next.settings.sellOnTameEnabled === false) throw new Error('Selling during taming is disabled.');
        if (selling && !payload.method) throw new Error('Choose a taming method.');
        if (next.horses.some(h => h.id === payload.id)) throw new Error('This horse is already in your stable.');
        const horse = Object.values(next.encounters)
          .flat()
          .find(h => h.id === payload.id);
        if (!horse) throw new Error('This horse has already left the clearing.');
        if (!selling && !next.settings.ignoreStableLimit && next.horses.length >= next.settings.stableCapacity)
          throw new Error('Your stable is full. Adjust capacity in Game Settings.');
        payForTaming(next, payload.method);
        const caughtAt = new Date().toISOString();
        const caught = {
          ...horse,
          originalOwner: { id: next.keeperId, name: next.keeper?.name || 'Horsekeeper' },
          birthday: localCalendarDate(caughtAt),
          personalityDescription: horse.personalityDescription ?? horse.personality.description ?? '',
          name: payload.name === undefined ? horse.name : validateHorseName(payload.name),
          caughtAt
        };
        if (selling) recordHorseSale(next, caught);
        else next.horses.push(caught);
        for (const key of Object.keys(next.encounters)) {
          const index = next.encounters[key].findIndex(h => h.id === horse.id);
          if (index < 0) continue;
          const location = locationsFor(catalog, next).find(l => l.id === key && l.enabled);
          // Replace only the removed slot, atomically with its capture.
          if (location && !isBonus(horse))
            next.encounters[key].splice(
              index,
              1,
              ...createEncounters(catalog, key, 1, next.searches[key] || 0, location, this.rng)
            );
          else next.encounters[key].splice(index, 1);
        }
      } else if (type === 'sell') {
        const horse = next.horses.find(h => h.id === payload.id);
        if (!horse) throw new Error('Sell from the taming prompt or My Horses.');
        next.horses = next.horses.filter(h => h.id !== horse.id);
        for (const folder of next.horseFolders || []) folder.horseIds = folder.horseIds.filter(id => id !== horse.id);
        recordHorseSale(next, horse);
      } else if (type === 'import-horse') {
        if (JSON.stringify(payload).length > limits.horseFileBytes)
          throw new Error(`Horse files must be ${formatLimit(limits.horseFileBytes)} or smaller.`);
        const horse = readHorseDocument(payload);
        if (!next.settings.ignoreStableLimit && next.horses.length >= next.settings.stableCapacity)
          throw new Error('Your stable is full. Adjust capacity in Game Settings.');
        const caughtAt = new Date().toISOString();
        const imported = {
          ...horse,
          id: randomUUID(),
          birthday: localCalendarDate(caughtAt),
          caughtAt,
          originalOwner: horse.originalOwner || { id: randomUUID(), name: 'Unknown' }
        };
        upgradeHorse(imported, next);
        next.horses.push(imported);
      } else if (type === 'move-horse-folder') {
        moveHorseInFolders(next, payload);
      } else if (type === 'save-horse-folder') {
        const name = typeof payload.name === 'string' ? payload.name.trim() : '';
        if (!name || name.length > 80) throw new Error('Folder names must contain 1–80 characters.');
        if (['favorites', 'unfiled'].includes(name.toLowerCase())) throw new Error('Choose a different folder name.');
        const folders = (next.horseFolders ??= []);
        const folder = payload.id ? folders.find(folder => folder.id === payload.id) : null;
        if (payload.id && !folder) throw new Error('Folder not found.');
        if (folders.some(folder => folder.id !== payload.id && folder.name.toLowerCase() === name.toLowerCase()))
          throw new Error('A folder with that name already exists.');
        if (!Array.isArray(payload.horseIds) || payload.horseIds.some(id => !next.horses.some(h => h.id === id)))
          throw new Error('Choose horses from your stable.');
        const horseIds = [
          ...new Set([...(folder?.horseIds || []).filter(id => payload.horseIds.includes(id)), ...payload.horseIds])
        ];
        const values = { name, horseIds };
        if (folder) Object.assign(folder, values);
        else folders.push({ id: randomUUID(), ...values });
      } else if (type === 'delete-horse-folder') {
        if (!next.horseFolders?.some(folder => folder.id === payload.id)) throw new Error('Folder not found.');
        next.horseFolders = next.horseFolders.filter(folder => folder.id !== payload.id);
      } else if (type === 'rename' || type === 'favorite') {
        const horse = next.horses.find(h => h.id === payload.id);
        if (!horse) throw new Error('Horse not found in your stable.');
        if (type === 'rename') {
          horse.name = validateHorseName(payload.name);
        } else horse.favorite = !horse.favorite;
      } else if (type === 'horse-description') {
        const horse = next.horses.find(h => h.id === payload.id);
        if (!horse) throw new Error('Horse not found in your stable.');
        if (typeof payload.description !== 'string' || payload.description.length > 4000)
          throw new Error('Description must be 4,000 characters or fewer.');
        horse.personalityDescription = payload.description;
      } else if (type === 'horse-notes') {
        const horse = horseRecords(next).find(h => h.id === payload.id);
        if (!horse) throw new Error('Horse not found.');
        if (typeof payload.notes !== 'string' || payload.notes.length > 4000)
          throw new Error('Notes must be 4,000 characters or fewer.');
        horse.notes = payload.notes;
      } else if (type === 'save-profile') {
        const previousName = next.keeper?.name || 'Horsekeeper';
        next.keeper = validateKeeper(payload);
        for (const horse of horseRecords(next)) {
          if (horse.originalOwner?.id === next.keeperId && horse.originalOwner.name === previousName)
            horse.originalOwner.name = next.keeper.name;
        }
        if (next.keeper.about.includes('i<3horses')) {
          next.settings.developerSettingsVisible = true;
          next.keeper.about = next.keeper.about.replace(/([ \t]?)i<3horses([ \t]?)/g, (_match, before, after) =>
            before && after ? before : ''
          );
        }
      } else if (type === 'disable-developer-settings') {
        next.settings.developerSettingsVisible = false;
      } else if (type === 'delete-profile') {
        const previousName = next.keeper?.name || 'Horsekeeper';
        for (const horse of horseRecords(next))
          if (horse.originalOwner?.id === next.keeperId && horse.originalOwner.name === previousName)
            horse.originalOwner.name = 'Horsekeeper';
        delete next.keeper;
      } else if (type === 'delete-horse') {
        const exists = [...next.horses, ...next.sold, ...Object.values(next.encounters).flat()].some(
          h => h.id === payload.id
        );
        if (!exists) throw new Error('Horse not found.');
        next.horses = next.horses.filter(h => h.id !== payload.id);
        for (const folder of next.horseFolders || []) folder.horseIds = folder.horseIds.filter(id => id !== payload.id);
        next.sold = next.sold.filter(h => h.id !== payload.id);
        for (const key of Object.keys(next.encounters))
          next.encounters[key] = next.encounters[key].filter(h => h.id !== payload.id);
      } else if (type === 'delete-zone') {
        if (!locationsFor(catalog, next).some(l => l.id === payload.id)) throw new Error('Zone not found.');
        next.customLocations = next.customLocations.filter(l => l.id !== payload.id);
        next.deletedLocationIds = [...new Set([...(next.deletedLocationIds || []), payload.id])];
        delete next.encounters[payload.id];
        delete next.searches[payload.id];
      } else if (type === 'delete-definition') {
        const { kind, id } = payload;
        if (!Object.hasOwn(definitionKinds, kind)) throw new Error('Unknown definition type.');
        const entry = catalog[kind].find(d => d.id === id);
        if (!entry) throw new Error('Definition not found.');
        if (kind === 'siteThemes' && id === 'default') throw new Error('The original theme is kept as the fallback.');
        if (kind === 'eyes' && isCosmicEye(entry)) throw new Error('Cosmic eye colors cannot be deleted.');
        if (kind === 'eyes' && !isCosmicEye(entry) && regularEyes(catalog.eyes).length === 1)
          throw new Error('Keep at least one normal eye color for spawning.');
        if (
          ['species', 'palettes', 'eyes', 'personalities', 'atmospheres'].includes(kind) &&
          catalog[kind].length === 1
        )
          throw new Error('Keep at least one entry of this type for the horse generator.');
        catalog[kind] = catalog[kind].filter(d => d.id !== id);
        if (kind === 'mutations')
          for (const cosmic of catalog.spawning.cosmic) if (cosmic.mutationId === id) cosmic.chance = 0;
        if (kind === 'palettes')
          next.deletedBuiltinPalettes = [...new Set([...(next.deletedBuiltinPalettes || []), id])];
        if (kind === 'atmospheres')
          next.deletedBuiltinAtmospheres = [...new Set([...(next.deletedBuiltinAtmospheres || []), id])];
        if (['species', 'palettes'].includes(kind)) {
          const pool = kind === 'species' ? 'speciesPool' : 'palettePool';
          for (const zone of [...catalog.locations, ...next.customLocations]) {
            zone[pool] = zone[pool].filter(name => name !== entry.name);
            if (kind === 'species') zone.creatures = (zone.creatures || []).filter(c => c.speciesId !== id);
            if (!zone[pool].length) zone.enabled = false;
          }
        }
        if (kind === 'species')
          for (const palette of catalog.palettes)
            palette.speciesIds = (palette.speciesIds || []).filter(sid => sid !== id);
        if (kind === 'palettes')
          for (const species of catalog.species)
            if (species.palettePool) species.palettePool = species.palettePool.filter(name => name !== entry.name);
        if (kind === 'atmospheres')
          for (const zone of [...catalog.locations, ...next.customLocations])
            if (zone.atmosphere === id) zone.atmosphere = catalog.atmospheres[0].id;
        if (kind === 'themes') for (const item of catalog.items) if (item.theme === entry.name) item.theme = '';
        if (kind === 'siteThemes') {
          next.deletedWebsiteThemes = [...new Set([...(next.deletedWebsiteThemes || []), id])];
          if (next.settings.websiteTheme === id) next.settings.websiteTheme = 'default';
        }
        next.library = catalog;
      } else if (type === 'rarity-settings') {
        catalog.rarities = validateRaritySettings(payload);
      } else if (type === 'spawn-settings') {
        const settings = { ...catalog.spawning, ...payload };
        catalog.spawning = validateSpawnSettings(settings);
      } else if (type === 'current-gold' || type === 'economy-settings') {
        payload = {
          ...payload,
          gold: payload.gold === undefined && type === 'economy-settings' ? next.gold : payload.gold
        };
        if (!Number.isSafeInteger(payload.gold) || payload.gold < 0 || payload.gold > 1000000000)
          throw new Error('Gold must be a whole number between 0 and 1,000,000,000.');
        if (type === 'economy-settings') {
          if (!Number.isInteger(payload.sellingPrice) || payload.sellingPrice < 0 || payload.sellingPrice > 1000000)
            throw new Error('Selling price must be a whole number between 0 and 1,000,000.');
          next.settings.sellingPrice = payload.sellingPrice;
          if (payload.saleModifiers !== undefined) validateSaleModifiers(payload.saleModifiers);
          next.settings.saleModifiers = validateSaleModifiers(
            payload.saleModifiers === undefined
              ? saleModifiers(next.settings)
              : { ...saleModifiers(next.settings), ...payload.saleModifiers }
          );
        }
        const amount = payload.gold - next.gold;
        next.gold = payload.gold;
        if (amount || type === 'current-gold')
          next.transactions.push({
            id: randomUUID(),
            type: 'Developer balance adjustment',
            amount,
            at: new Date().toISOString()
          });
      } else if (type === 'horse-artwork-preference') {
        if (typeof payload.providedHorseArtwork !== 'boolean') throw new Error('Artwork preference must be a boolean.');
        next.settings.providedHorseArtwork = payload.providedHorseArtwork;
      } else if (type === 'settings') {
        if (payload.searchCooldownEnabled !== undefined) {
          if (typeof payload.searchCooldownEnabled !== 'boolean')
            throw new Error('Search cooldown must be enabled or disabled.');
          next.settings.searchCooldownEnabled = payload.searchCooldownEnabled;
        }
        if (payload.searchCooldownSeconds !== undefined) {
          if (
            !Number.isInteger(payload.searchCooldownSeconds) ||
            payload.searchCooldownSeconds < 1 ||
            payload.searchCooldownSeconds > 86400
          )
            throw new Error('Search cooldown must be a whole number from 1 to 86400 seconds.');
          next.settings.searchCooldownSeconds = payload.searchCooldownSeconds;
        }
        if (!next.settings.searchCooldownEnabled) next.searchAvailableAt = 0;
        for (const [key, min, max] of [
          ['horsesPerSearch', 1, 12],
          ['sellingPrice', 0, 1000000],
          ['startingGold', 0, 1000000],
          ['stableCapacity', 1, 10000]
        ]) {
          if (!Number.isInteger(payload[key]) || payload[key] < min || payload[key] > max)
            throw new Error(`${key} must be a whole number between ${min} and ${max}.`);
          next.settings[key] = payload[key];
        }
        if (typeof payload.ignoreStableLimit !== 'boolean')
          throw new Error('Stable limit override must be true or false.');
        next.settings.ignoreStableLimit = payload.ignoreStableLimit;
        for (const key of ['lassoTamingEnabled', 'appleTamingEnabled']) {
          if (payload[key] === undefined) continue;
          if (typeof payload[key] !== 'boolean') throw new Error('Taming settings must be true or false.');
          next.settings[key] = payload[key];
        }
        if (payload.providedHorseArtwork !== undefined) {
          if (typeof payload.providedHorseArtwork !== 'boolean')
            throw new Error('Artwork preference must be a boolean.');
          next.settings.providedHorseArtwork = payload.providedHorseArtwork;
        }
        if (payload.horseUpdatesEnabled !== undefined) {
          if (typeof payload.horseUpdatesEnabled !== 'boolean')
            throw new Error('Override Horse Data must be true or false.');
          next.settings.horseUpdatesEnabled = payload.horseUpdatesEnabled;
        }
        if (payload.ALLOW_DUPLICATE_MUTATIONS !== undefined)
          catalog.spawning = validateSpawnSettings({
            ...catalog.spawning,
            ALLOW_DUPLICATE_MUTATIONS: payload.ALLOW_DUPLICATE_MUTATIONS
          });
      } else if (type === 'save-zone') {
        const zone = { ...validateZone(payload, catalog), creatures: [] };
        const existing = payload.id ? locationsFor(catalog, next).find(l => l.id === payload.id) : null;
        if (payload.id && !existing) throw new Error('Zone not found.');
        if (
          locationsFor(catalog, next).some(
            l => l.id !== existing?.id && l.name.toLowerCase() === zone.name.toLowerCase()
          )
        )
          throw new Error('A zone with that name already exists. Choose a different name.');
        if (existing)
          zone.event = payload.event === undefined ? existing.event : zone.event ? existing.event || zone.event : null;
        const weights = new Map((existing?.creatures || []).map(c => [c.speciesId, c.weight]));
        const provided = payload.creatures === undefined ? null : validateCreatures(payload.creatures, catalog);
        const matching =
          provided &&
          provided.length === zone.speciesPool.length &&
          provided.every(c => zone.speciesPool.includes(catalog.species.find(s => s.id === c.speciesId).name));
        zone.creatures = matching
          ? provided
          : zone.speciesPool
              .map(name => catalog.species.find(s => s.name === name))
              .map(s => ({ speciesId: s.id, weight: weights.get(s.id) ?? catalog.spawning.tierWeights[s.rarityTier] }));
        zone.speciesPool = zone.creatures.map(c => catalog.species.find(s => s.id === c.speciesId).name);
        if (zone.enabled && !zone.creatures.some(c => Math.abs(c.weight) > 0))
          throw new Error('An open zone needs at least one species with a nonzero weight.');
        const override = next.customLocations.find(l => l.id === payload.id);
        if (override) Object.assign(override, zone, { custom: existing.custom });
        else if (existing)
          next.customLocations.push({ ...existing, ...zone, custom: existing.custom, id: existing.id });
        else next.customLocations.push({ ...zone, id: `zone-${randomUUID()}` });
      } else if (type === 'save-traits') {
        const existing = catalog.species.find(s => s.id === payload.id);
        if (!existing) throw new Error('Species not found.');
        const validated = validateDefinition('species', { ...existing, traits: payload.traits });
        Object.assign(existing, { traits: validated.traits, traitsComplete: validated.traitsComplete });
      } else if (type === 'save-definition') {
        const { kind, id } = payload;
        let values = payload.values;
        const cosmicEye = kind === 'eyes' && catalog.eyes.find(eye => eye.id === id && isCosmicEye(eye));
        if (cosmicEye) values = { ...values, cosmicType: cosmicEye.cosmicType };
        const existing = id ? catalog[kind]?.find(d => d.id === id) : null;
        // Mutation identifiers are generated on creation and remain stable through edits.
        const input = ['mutations', 'species'].includes(kind)
          ? {
              ...values,
              systemId: existing?.systemId || randomUUID(),
              ...(kind === 'species'
                ? {
                    attributes: values.attributes ?? existing?.attributes ?? {},
                    palettePool: values.palettePool ?? existing?.palettePool
                  }
                : {})
            }
          : values;
        const definition = validateDefinition(
          kind,
          kind === 'species' && input.traits === undefined
            ? { ...input, traits: catalog.species.find(s => s.id === id)?.traits || {} }
            : input
        );
        if (id && !existing) throw new Error('Definition not found.');
        if (kind === 'siteThemes' && id === 'default')
          throw new Error('The original theme is preserved. Duplicate it to customize a copy.');
        if (
          catalog[kind].some(
            d =>
              d.id !== id &&
              d.name.toLowerCase() === definition.name.toLowerCase() &&
              (kind !== 'mutations' || d.type === definition.type) &&
              (kind !== 'eyes' || (d.cosmicType || 'Normal') === (definition.cosmicType || 'Normal'))
          )
        )
          throw new Error('That name is already in use. Choose another name.');
        const updated = { ...existing, ...definition, id: existing?.id || `${kind}-${randomUUID()}` };
        if (existing) catalog[kind] = catalog[kind].map(d => (d.id === id ? updated : d));
        else catalog[kind].push(updated);
        // Rewrite future pool references as one atomic transaction; horse snapshots stay intact.
        if (existing && existing.name !== updated.name && ['species', 'palettes'].includes(kind)) {
          const pool = kind === 'species' ? 'speciesPool' : 'palettePool';
          for (const location of [...catalog.locations, ...next.customLocations]) {
            location[pool] = location[pool].map(name => (name === existing.name ? updated.name : name));
          }
          if (kind === 'palettes')
            for (const species of catalog.species)
              if (species.palettePool)
                species.palettePool = species.palettePool.map(name => (name === existing.name ? updated.name : name));
        }
        if (kind === 'mutations' && !['Cosmic', 'Mutated'].includes(updated.type))
          for (const cosmic of catalog.spawning.cosmic) if (cosmic.mutationId === updated.id) cosmic.chance = 0;
        if (
          registryKinds.includes(kind) &&
          catalog[kind].some(d => d.id !== updated.id && d.systemId === updated.systemId)
        )
          throw new Error('That system ID is already in use.');
        if (kind === 'palettes' && updated.speciesIds.some(sid => !catalog.species.some(s => s.id === sid)))
          throw new Error('Choose registered species for this palette.');
        // Update only changed links. Zone additions and global availability are independent.
        if (kind === 'palettes' && !isCosmicPalette(updated)) {
          // The global editor hides species choices. A rename must never clear assignments.
          if (updated.global && existing) updated.speciesIds = existing.speciesIds || [];
          for (const species of catalog.species) {
            if (!species.palettePool) continue;
            const linked = updated.speciesIds.includes(species.id);
            if (linked === !!existing?.speciesIds?.includes(species.id)) continue;
            if (linked && !species.palettePool.includes(updated.name)) species.palettePool.push(updated.name);
            if (!linked) species.palettePool = species.palettePool.filter(name => name !== updated.name);
          }
        }
        if (kind === 'species') {
          if (
            updated.palettePool?.some(
              name => !catalog.palettes.some(p => p.name === name && p.complete && !isCosmicPalette(p))
            )
          )
            throw new Error('Choose complete, non-Cosmic palettes.');
          if (updated.palettePool && values.palettePool !== undefined) {
            for (const palette of catalog.palettes) {
              if (isCosmicPalette(palette) || !palette.complete) continue;
              const linked = updated.palettePool.includes(palette.name);
              if (existing?.palettePool && linked === existing.palettePool.includes(palette.name)) continue;
              const ids = new Set(palette.speciesIds);
              if (linked) ids.add(updated.id);
              else ids.delete(updated.id);
              palette.speciesIds = [...ids];
            }
          }
          const locations = [...catalog.locations, ...next.customLocations];
          if (
            values.zoneIds !== undefined &&
            (!Array.isArray(values.zoneIds) || values.zoneIds.some(zid => !locations.some(z => z.id === zid)))
          )
            throw new Error('Choose registered zones.');
          for (const zone of locations) {
            const included =
              values.zoneIds === undefined ? zone.speciesPool.includes(updated.name) : values.zoneIds.includes(zone.id);
            zone.speciesPool = zone.speciesPool.filter(name => name !== updated.name);
            const previous = (zone.creatures || []).find(c => c.speciesId === updated.id);
            zone.creatures = (zone.creatures || []).filter(c => c.speciesId !== updated.id);
            if (included) {
              zone.speciesPool.push(updated.name);
              zone.creatures.push({
                speciesId: updated.id,
                weight:
                  previous && existing?.rarityTier === updated.rarityTier
                    ? previous.weight
                    : catalog.spawning.tierWeights[updated.rarityTier]
              });
            }
            if (!zone.speciesPool.length) zone.enabled = false;
          }
        }
        if (existing && kind === 'themes' && existing.name !== updated.name) {
          for (const item of catalog.items) if (item.theme === existing.name) item.theme = updated.name;
        }
        next.library = catalog;
      } else if (type === 'website-theme') {
        if (!catalog.siteThemes.some(t => t.id === payload.id)) throw new Error('Choose an available app theme.');
        next.settings.websiteTheme = payload.id;
      } else if (type === 'backup') {
        // A restored boost resumes at the instant this backup was taken.
        if (next.activeShoe) next.savedAt = new Date().toISOString();
        await writeDurable(
          join(this.directory, 'backups', `save-${Date.now()}-${randomUUID().slice(0, 8)}.json`),
          JSON.stringify(next, null, 2) + '\n',
          { exclusive: true }
        );
      } else throw new Error('Unknown action.');
      if (type === 'developer-settings' || type === 'save-bond-item' || type === 'sell' || type.startsWith('care-')) {
        if (type === 'developer-settings' && Object.keys(payload).some(key => key.startsWith('bond.level')))
          for (const horse of next.horses) horse.skills.bond = progressAfter(horse.skills.bond, next, 0).value;
        if (next.bonds) refreshBonds(next, Date.now(), this.rng);
      }
      synchronizeCosmicPalettes(horseRecords(next), catalog);
      const previousHorses = new Map(horseRecords(this.state).map(horse => [horse.id, horse]));
      for (const horse of horseRecords(next)) {
        migrateHorseVersion(horse);
        const before = previousHorses.get(horse.id);
        if (before && JSON.stringify(before) !== JSON.stringify(horse)) {
          horse.revision = (before.revision || 1) + 1;
          horse.updatedAt = new Date().toISOString();
        }
      }
      if (
        [
          'rarity-settings',
          'save-traits',
          'save-definition',
          'delete-definition',
          'save-zone',
          'delete-zone',
          'spawn-settings'
        ].includes(type) ||
        (type === 'settings' && payload.ALLOW_DUPLICATE_MUTATIONS !== undefined)
      ) {
        const settings = catalog.spawning || defaultSpawnSettings;
        const zones = locationsFor(catalog, next).map(z => ({ ...z, creatures: zoneCreatures(z, catalog, settings) }));
        let committed;
        await this.files.commit({ catalog, zones, settings }, async revision => {
          committed = await this.files.read(catalog);
          next.configurationRevision = revision;
          await this.persist(next);
        });
        this.configuration = committed;
      } else if (type === 'developer-settings' && Object.hasOwn(payload, 'startingLassos')) {
        // Journal the device preference and player settings as one change.
        await this.files.commit(
          this.configuration,
          async revision => {
            next.configurationRevision = revision;
            await this.persist(next);
          },
          { 'starting-lassos.json': next.settings.startingLassos }
        );
      } else await this.persist(next);
      if (atLimit(next)) this.nextBase = Infinity;
      else if (this.nextBase === Infinity || period(this.state) !== period(next))
        this.nextBase = Date.now() + period(next);
      this.state = next;
      if (type === 'apply-horse-updates') this.horseUpdatePreviews.delete(payload.token);
      // Each action builds a fresh copy, so the stored state is returned without cloning it again.
      // Callers only serialize it and must not mutate it.
      return this.state;
    });
    this.queue = run.catch(() => {});
    return run;
  }
}
