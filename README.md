<div align="center">

![Gallorin v1.4.1](docs/assets/gallorin-banner.svg)

# Gallorin v1.4.1

**Desktop horse collection game · Windows**

[Download](https://github.com/zanderlx/Gallorin/releases/latest) · [Changelog](CHANGELOG.md)

</div>

## Play — recommended

1. Download the **Gallorin Setup .exe** from [Releases](https://github.com/zanderlx/Gallorin/releases/latest).
2. Run the installer, then open Gallorin from its shortcut.
3. Select **Play**.

The installer includes everything needed. Players do not need Node.js, Git, npm, or the source folder.

**Future updates:** the installed app checks for published releases. Select the cog beside your profile, then **Check For Updates**, choose **Download**, then **Restart and Install**. You can update inside the app without downloading another installer manually. Saves and personal settings are retained.

## Features

- Explore zones and tame, rename, favorite, sell, import, and export horses.
- Play Wilds Foraging to collect food and earn inventory rewards, with configurable rounds and an optional untimed mode.
- Browse inventory tabs with item quantities, rarities, search, filters, and grouped sorting.
- My Horses opens in the Custom layout with Favorites expanded. Organize horses in folders, drag cards to save their order or move them between folders, and find horses outside those folders in All Horses.
- View full-body artwork and portraits, with provided SVG artwork enabled by default and optional trait-based artwork.
- Customize species, categorized traits, palettes, eye colors, personalities, and rarity appearance through the Compendium.
- Browse every species in the Trait Gallery, preview available trait artwork, and experiment with nine color regions using swatches or hex codes. Zoom, fit, and pan the artwork, or enable the experimental rotatable 3D relief preview.
- Design zones with artwork presets, tint, species weights, palette filters, and bulk selection controls. Species can also have their own palette pools.
- Inspect horse traits, mutations, notes, and skill XP. Enable Override Horse Data for section-based editing, rerolls, and restoration of recorded original values.
- Track original horse owners across trades and profile-name changes, with optional Owner overrides. Mane and tail colors can be overridden separately; hair-color mutations take precedence.
- Manage playlists and sound events with crossfades, independent music/effect volumes, and individual event levels.
- Configure search cooldowns, spawning, economy, profiles, and page text. Choose or customize a dark palette in Preferences. Bundled FreeRealms and Friz Quadrata fonts work offline.
- Keep saves local with exports, automatic backups, and hourly snapshots. Saved preferences override bundled defaults.

Food selling, breeding, the remaining Town activities, equipment gameplay, and skill training remain planned.

## Local development

Install [Node.js 24+ with npm](https://nodejs.org/en/download), then open a terminal in the repo root.

For a fresh clone without dependencies, install them once:

```sh
npm ci
```

Start the desktop app using your current source:

```sh
npm run desktop
```

If dependencies are already installed, use just `npm run desktop`. Repeat `npm ci` when dependency files change.

Development launches skip the splash and its delay. Use `npm run desktop -- --test-splash` to preview the splash.

Refresh the app with **Ctrl+R** after UI changes. Restart `npm run desktop` after Electron or backend changes. This launches a development app with separate saves; it does not rebuild or update your installed copy.

## Browser play — optional

After the same dependency setup, run:

```sh
npm start
```

Open **http://127.0.0.1:4173**. Keep the terminal open while playing.

On Windows, **Launch Gallorin.vbs** starts the browser edition after setup; **Stop Gallorin.vbs** stops it.

## Saves & backups

| Edition | Data folder |
| --- | --- |
| Installed desktop | `%APPDATA%\Gallorin\data` |
| Desktop development | `%APPDATA%\Gallorin Development\data` |
| Browser | `data` inside the repo |

Horses, configuration, imported audio, and playlists stay local. Updates replace app files while retaining saved data. Use **Preferences → Save Management** for exports and backups; use **Open Local Save** in the desktop app to open the active data folder, and copy the music folder separately when transferring imported audio.

## Guides

[Changelog](CHANGELOG.md) · [Desktop guide](desktop/README.md) · [Music guide](docs/music.md)
