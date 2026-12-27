<div align="center">

![Gallorin v1.5.4](docs/assets/gallorin-banner.svg)

# Gallorin v1.5.4

**Desktop horse collection game · Windows**

[Download](https://github.com/zanderlx/Gallorin/releases/latest) · [Changelog](CHANGELOG.md)

</div>

## Play — recommended

1. Download the **Gallorin Setup .exe** from [Releases](https://github.com/zanderlx/Gallorin/releases/latest).
2. Run the installer, then open Gallorin from its shortcut.
3. Select **Play**.

The installer includes everything needed. Players do not need Node.js, Git, npm, or the source folder.

Select your avatar for **My Profile**. Open **Changelog** from the main menu or beside **Home** in the sidebar. Use **Newer**, **Older** or the version list to browse releases. Use Preferences to manage themes, audio, and saves.

**Future updates:** the installed app checks for published releases. Select the cog beside your profile, then **Check For Updates**, choose **Download**, then **Restart and Install**. You can update inside the app without downloading another installer manually. Saves and personal settings are retained.

## Features

- Tame wild horses with a lasso or three apples by default. Older saves receive five extra lassos once.
- While Gallorin is open, there’s a chance of a Cosmic sighting every 10 minutes. Up to three Cosmics can wait for you across the Wilds. Searches leave them in place.
- Earn horseshoes from quests or buy limited weekly stock at the General Store. Use one from Inventory → Gear for bonus rolls. Unused boost time carries over when you close the game.
- Rename, favorite, import, or export horses. Sell horses when naming a new catch or later from your stable.
- Open a horse in Stables → My Horses and choose Care. The Care guide explains each activity. Follow the highlighted step during a Full Wash. To pet your horse, hold the left mouse button and stroke its coat where the hand appears. Grooming, petting and feeding treats from the Garden or Wilds Foraging earn Bond XP and count toward daily quests.
- Select a bubble on a My Horses card to fulfill a Bond request or accept a gift. Filter by Has Bond request to find them across folders. Open the Bond bar in Care to discover preferences.
- Browse the General Store by category or search by item name, type or rarity. Choose a brush, soap and hose in Care. Higher tiers last longer and earn more Bond XP. Inventory shows remaining durability.
- Create treats and grooming supplies in Compendium → Care Items. Choose which items horses request and how much Bond XP they give. Adjust request timing, level requirements and preference bonuses in Developer Settings → Bond.
- Grow five crops in the Garden. Each plant can yield several varieties, and each harvest shows what went into Inventory. The Garden guide covers planting, picking and how crops grow while the game is closed.
- Check the Quest Board in Town for daily, weekly, and monthly goals. Open the board’s guide to learn how goals count. A gift icon marks claimable rewards of gold or horseshoes, and the countdown shows how long you have to collect them. Progress stays on this computer, and unclaimed rewards expire at each local reset.
- Collect food in timed or untimed Wilds Foraging rounds. Press Escape to pause, then resume or start over when you return.
- Search Inventory, filter by category, sort by rarity, and choose how many items to sell or delete.
- Organize My Horses in folders or a single list. Search, filter, and sort within folders, or drag cards in Custom order. Gallorin remembers your grid size and open folders. The search field narrows as the window gets smaller, and Grid Size and Sort By stay together when the toolbar wraps.
- View full-body artwork and portraits, with provided SVG artwork enabled by default and optional trait-based artwork.
- Search, group and duplicate species, manage zone assignments, and customize categorized traits, palettes, eye colors, personalities, and rarity appearance through the Compendium.
- Build and duplicate nine-color horse palettes with 447 named Horse Life presets. Search by color, hex code or species, preview changes on a chosen species, and set individual color variation or follow the default in Compendium → Palettes → Palette settings.
- Preview species and traits in the Trait Gallery. Try different colors, zoom, fit, and pan the artwork, or enable the experimental rotatable 3D relief preview.
- Design zones with artwork presets, tint, species weights, palette filters, and bulk selection controls. Species can also have their own palette pools.
- Review the price breakdown before selling a horse. Mutation count, optional traits and training add gold before the Cosmic multiplier applies. Adjust each value in Developer Settings → Economy → Horse Sales.
- Inspect horse traits, mutations, notes, and skill XP. Enable Override Horse Data for section-based editing, rerolls, and restoration of recorded original values.
- Track original horse owners across trades and profile-name changes, with optional Owner overrides. Mane and tail colors can be overridden separately; hair-color mutations take precedence.
- Search your music library, import MP3s, and add multiple songs to playlists. Adjust crossfades, music and effect volumes, and individual sound events.
- Enable optional admin tools in your profile, then search Developer Settings to adjust horse care requirements, Bond XP, daily limits, quest goals and rewards, taming costs, Garden growth, yields and variety chances, store prices, and more. Compare modified values with their defaults, identify unsaved edits, and restore defaults individually or by category.
- Customize spawning, profiles, and page text. Choose or customize a dark palette in Preferences. Bundled FreeRealms and Friz Quadrata fonts work offline.
- Keep saves local with exports, automatic backups, and hourly snapshots. Saved preferences override bundled defaults.

Breeding, the remaining Town activities, equipment gameplay, and skill training remain planned.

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

Horses, configuration, imported audio, and playlists stay local. Under **Preferences → Save Management**, choose **Create backup** for a dated player save or **Export JSON** for your save, catalog, and game defaults. On desktop, **Open save folder** opens the active data folder. Copy the `music` folder separately to transfer audio and playlists.

When an older save uses custom horse colors, Gallorin keeps a backup before matching them to the closest presets. A one-time message confirms the change. Eye colors stay unchanged.

## Guides

[Changelog](CHANGELOG.md) · [Desktop guide](desktop/README.md) · [Music guide](docs/music.md)
