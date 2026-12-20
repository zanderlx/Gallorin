# Gallorin Desktop

The Electron build wraps the same local game/server. The browser launchers and `npm start` still work.

## Develop and package (Windows x64)

1. Install Node.js 24+ and run `npm ci`.
2. `npm run desktop` opens the desktop app.
3. `npm run desktop:build` creates `dist/Gallorin-Setup-<version>.exe`.
4. Install that file. Players do not need Node, npm, Git, or the repository.

The splash uses the existing gold horse emblem, dark woodland tones, and a 4.5-second minimum reveal. It does not claim a fake loading percentage. The game must finish loading before it appears. Reduced-motion preferences are respected.

If a graphics driver causes problems, set `AETHERION_SOFTWARE_RENDERING=1` before launching. This compatibility switch disables hardware acceleration. The icon generator uses software rendering; regenerate with `npx electron scripts/build-desktop-icon.cjs`.

## Gallorin version series

Current source: **v1.4.3** (unreleased preview).

Gallorin starts at **v1.0.0 — The Symphony of the Wilds**. Aetherion releases are legacy history. Gallorin tags use gallorin-v followed by major.minor.patch to avoid collisions with legacy tags. The updater accepts only this series. Legacy Aetherion users need a one-time manual Gallorin install because the version resets from 2.0.0 to 1.0.0; saves remain compatible.

## Saves and configuration

Windows data is stored independently of the installation:

- `%APPDATA%\Gallorin\data\player\save.json`: horses, gold, encounters, and player settings.
- `%APPDATA%\Gallorin\data\config\`: editable Compendium and spawning JSON.
- `%APPDATA%\Gallorin\data\backups\`: save backups.
- `%APPDATA%\Gallorin\data\music\`: song/effect MP3s and library/playlist JSON.
- `%APPDATA%\Gallorin\audio-settings.json`: Music/Sound Effects volumes and music mute.
- `%APPDATA%\Gallorin\desktop.log`: startup/update diagnostics.

Development launches with npm run desktop use %APPDATA%\Gallorin Development instead, with independent saves and Chromium caches. You can copy existing data on first launch. Installed player data stays in %APPDATA%\Gallorin.

Gallorin always uses its own folders and never falls back automatically to an Aetherion data folder. Existing data can be copied explicitly through the migration flow. The Windows application ID, JSON format identifiers, and GitHub update repository retain their legacy identifiers for compatibility.

In the game, choose **Preferences → Save Management → Open save folder** to open the active data folder. Updates replace application files only. Uninstalling retains app data.

On first launch, choose **Start New** or **Copy Existing Data**. For migration, stop the browser server first and choose the original repository's `data` folder. The app validates a staged copy of player/config/backups, then activates it. It never overwrites the source or an existing desktop data folder. Each edition subsequently has independent saves.

## GitHub Releases and updates

The repository is public, so players need no GitHub account or token.

Follow the [deployment guide](../docs/deployment.md) for the versioned development branch, pull request, and protected release process. Review the version, README, banner, and changelog with the owner before validation or pushing. A branch push does not publish an app update.

A release requires separate authorization and a version tag on a commit merged into main. The owner reviews the validated Windows installer before approving publication. Installed copies check GitHub for published releases.

At startup, the packaged app checks in the background. Users approve downloading and restarting. Offline/update failures do not stop gameplay. Closing the app does not install a deferred update automatically. **Cog beside your avatar → Check For Updates** retries manually. Pending writes finish before installation.

Local builds are unsigned unless a signing identity is configured. Windows may show an unknown-publisher warning. For signed distribution, configure an appropriate Windows code-signing service/certificate in GitHub Actions before publishing; do not commit private keys. No paid signing service has been configured by this change.

Release downloads/installations require an actual published newer version to test end to end. The automated tests cover check availability, consent, deferral, offline failure, and save-before-install ordering.

## Isolated desktop smoke test

Set `AETHERION_TEST_DATA` to a new temporary directory, then run `npx electron . --smoke-test`. It uses that directory exclusively, skips migration/update dialogs, validates renderer startup and Node isolation, captures the game, drains saves, and exits. Add `--test-splash` to exercise and capture the splash too. Never point this variable at real player data.

The installed app opens a woodland start menu after the splash. `npm run desktop` skips the splash and its delay; use `npm run desktop -- --test-splash` to preview it during development. Play enters the game; Exit Game closes it. Select **Settings** to adjust audio. Music starts at the title screen and continues during gameplay. In the game, use the cog beside your avatar to open the menu. Desktop volume and mute settings are stored in `audio-settings.json`.

## Logo artwork

The master logo is public/assets/crest.svg. It is a square, self-contained SVG; vector paths scale to every UI size. Keep fonts outlined and image references embedded or avoided. Fine details should remain readable at 16px.

After replacing the master, run npx electron scripts/build-desktop-icon.cjs. This synchronizes the desktop SVG, theme-aware game menu logo, README banner, a 512px PNG, and a seven-size Windows ICO (16–256px). The ICO/PNG are generated assets; the source SVG remains editable.

## Changelog and release notes

CHANGELOG.md is the single source for the offline main-menu Changelog popup and GitHub release notes. Legacy milestones are displayed as 0.1.0–0.7.0, with their original Aetherion versions retained as context. Gallorin release history is recorded in CHANGELOG.md.

Before every push, add meaningful changes to the current entry and run npm run release:check. Keep package.json, its lockfile, README, banner, and changelog consistent. Runtime version labels read the package automatically.

For review, npm run release:draft writes dist/release-notes-draft.md for only the current release. When a release is authorized, run node scripts/release-notes.js --finalize YYYY-MM-DD with the local release date before committing. The tag workflow requires a dated current entry and generates release-specific notes from the changelog. It never publishes the full historical changelog as one release's notes.
