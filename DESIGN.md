# Gallorin design system

Gallorin is a horsekeeper’s chronicle. Let the horses and landscape carry the color. Frame them with warm brown panels, fine brass rules, cream lettering and restrained burgundy actions.

Use these defaults for new and updated screens. Start with the nearest existing component and its shared styles. Keep instructions short and practical. Reserve storytelling for the world and its inhabitants.

Match collection titles to their navigation labels, such as “Species” and “Zones”. Omit redundant introductions and “Manager” suffixes. Give unavailable pages a brief status and a way back. Keep development notes out of player-facing copy. When controls act at different levels, name what they affect, such as “Expand groups” and “Expand playlists”.

## Default palette

Use [design.css](public/design.css) for shared component tokens and [styles.css](public/styles.css) for the game palette. Gallorin uses a dark interface with Gallorin Original as the default. Each theme has one editable palette, except the protected original. Use [themes.css](public/themes.css) to map alternate palettes to shared components. Keep native controls dark regardless of system appearance.

| Role | Colors |
| --- | --- |
| Background | `--bg` #1d1b18 · `--sidebar` #211b19 |
| Surfaces | `--panel` #28231f · `--panel-deep` #211d1a |
| Borders | `--border` #463c30 · horse card #514331 · field #675744 |
| Accents | `--gold` #d2b477 · `--gold-soft` #a58a5d · `--burgundy` #6d343c |
| Text | `--text` #eee5d6 · `--muted` #b6aa98 · placeholder #ab9f8f |
| Positive | `--green` #a3bd91 · saved indicator #9cac7c · green badge #b9d3a5 on #263321 |
| Warning | #dbbf8b on #b7955510 with a 2px left rule in #96774b |
| Error toast | #f1dfba on #532d2e with a #c6867d border |
| Inline status | `--status-positive` #a3bd91 · `--status-info` #d2b477 · `--status-warning` #dbbf8b · `--status-error` #f29b98 |
| Destructive action | #fff0e8 on #803f48 with a #ad7479 edge |

Pair foreground and surface tokens from the same theme. Check text against its rendered background, especially for highlights, keyboard shortcuts and selected rows. Aim for at least 4.5∶1 for normal text and 3∶1 for large text.

## Typography

[typography.css](public/typography.css) sets two bundled stacks. **Display** (`--font-main`) uses FreeRealms, then Friz Quadrata. **UI** (`--font-ui`) reverses that order. Friz Quadrata has a 112% size adjustment. Line heights below are unitless.

| Role | Stack | Size / line height | Weight |
| --- | --- | --- | --- |
| H1 | Display | 44px / 1.18, −1px tracking | 400 |
| H2 | Display | 30px / 1.3, 26px in panels | 400 |
| H3, H4 | Display | 24px / 1.4, 20px / 1.6 respectively | 400 |
| Body, form fields | UI | 16px / 1.6 | 400, strong 600 |
| Field labels | UI | 14px / 1.6 | 400 |
| Button labels | UI | 14px / 1.4 | 600 |
| Eyebrows | UI | 12px / 1.5, 2px tracking, gold | 600 |

Reserve larger headings for the Wilds hero. It uses 49px by default, 57px from 1600px, 45px at 901–1200px and 48px when the sidebar folds away at 900px. Keep descriptions in sentence case.

## Layout and depth

- Use `--panel-padding` (25px), `--card-gap` (20px) and `--action-gap` (9px). Use the desktop shell dimensions below. Center Wilds, My Horses, Palettes, Town and activities on the window and music player. Center the other management and inventory pages in the available workspace.
- **Context panels** — Place the panel toggle between Settings and Profile or beside the palette dialog close button. Keep the main content centered independently. Center docked page panels between the content and the right window edge. Align their tops with Favorites, the first palette card or the encounters section when space allows. Use a drawer on narrow pages. Start page panels hidden and palette editor previews visible. Align previews with the editor top or keep the illustration below the header when space is limited.

| Window width | Sidebar | Top bar | Side insets |
| --- | --- | --- | --- |
| Above 1200px | 264px | 75px | 38px |
| 901–1200px | 240px | 75px | 24px |
| 800–900px | 280px overlay | 67px | 24px |

- Keep the same commands and keyboard access when resizing. Allow for the bottom player in both expanded and compact states. Horse grids use a 20px gap above 1200px and 16px at or below 1200px.
- Use 1px warm borders and small radii. Use 5px for controls, 7px for panels and cards, 9px for dialogs.
- Separate cards with borders and subtle gradients. Reserve shadows for primary buttons (`inset 0 1px 0 #ffffff0a, 0 3px 10px #0002`), toasts (`0 5px 30px #0005`) and dialogs (`0 25px 120px #0009`).

## Components

- **Buttons** — Use `.button` with a 43px minimum height and 10px 16px padding. Primary uses #f7e6c4 on burgundy with a #a06a64 edge. Secondary uses #ead6ad on #332b23 with a #65513b edge. Darken fills by 15% on hover over 200ms. Keep buttons still. Disabled opacity is 65%.
- **Cards** — Use `.panel` for grouped content. For horses, use `.horse-card` with clipped artwork and a 110° gradient from #2d2721 to #27221e. Hover brightens the edge to #8b7050 and lifts the card 3px. Respect reduced motion.
- **Inputs and selects** — Use `--field-bg`, `--field-border`, a 44px minimum height and 10px 12px padding. Keep a visible label above or beside each field. Use `--field-size` (16px) for editable text, including numeric settings, hex codes, sort options and multiline fields. Keep smaller captions separate.
- **Modals** — Use a titled native `dialog` with #28221d fill, #897048 edge and a #0b0b0bd4 backdrop blurred 5px. Cap width at 950px or 460px for confirmations. Leave 16px each side and scroll inside at 90dvh. Focus the safe action for destructive choices. Pressing Enter on open or while editing a quantity must never confirm deletion.
- **Sidebar** — Keep one list without category headings or dividers. Align direct links and expandable rows at 43px minimum height with 18px icons, 8px gaps and 16px display labels. Use 12.5px UI text for nested links. Mark the current link with `aria-current` and a 2px inset gold edge. Use a burgundy gradient in Original and a panel fill in alternate themes. Only nested links get a diamond.
- **Tabs and focus** — Use horizontally scrollable tab strips with a 2px gold underline for the active view. Preserve the 2px focus ring from [focus.css](public/focus.css). Inset it where a scrolling container would clip it. Keep keyboard focus distinct from selection. Use `--text` on `--panel` with a gold edge for the skip link.

## Desktop variants

- **Startup** — The [splash](desktop/splash.css) and [main menu](desktop/menu.css) keep their own dusk landscape, dark greens and brass lettering. Reuse the bundled fonts, shared dialogs and focus styles. Keep the version and Changelog in the main menu and beside Home at the top of the sidebar. The cog beside the profile opens the desktop game menu. Escape dismisses open controls.
- **Compact actions** — Use `.button.compact-action` for secondary toolbar and viewer controls, with a 35px minimum height, 6px 10px padding, 6px gap and 13px label. Keep primary decisions full size.
- **Themes** — Mark the active theme card with `aria-pressed`, a check and an accent edge. Preview the same colors that will be applied.
- **Dialogs** — Share [dialog.css](public/dialog.css) between menu and game. Use `.button.danger` for final Delete, Release and Discard actions. Keep Sell horse burgundy. The horse profile reserves room for side tabs and scrolls within 88dvh. The artwork viewer can use 94dvh. Keep its controls legible over the illustration.
- **Gameplay** — Preserve illustrated Wilds scenes, rarity accents, profile side tabs and the foraging board. Keep board instructions local to the activity. Use the shared modal pattern for blocking decisions. Keep game artwork legible across palettes.
- **Collections** — Give a new collection one illustrated invitation. Preserve folders and sorting. Show a specific message when filters hide results.

## Verification

- Check changed views at 800×640 (minimum), 1024×768 (compact sidebar) and 1440×960 (default) in Gallorin Original and an alternate dark palette such as Rosewater. For shell changes, resize across 900px and 1200px. Startup artwork has one fixed palette.
- Inspect relevant empty, populated, selected, disabled, error and keyboard-focus states. Check long labels, scroll reachability above the player, safe dialog focus and reduced motion where applicable.
- For shared layout changes run `npx electron scripts/check-page-alignment.cjs`. It uses muted audio and isolated saves. Inspect its screenshots and check affected views outside the script separately. The 420px stress case is below the desktop minimum.

## Do / Don’t

| Do | Don’t |
| --- | --- |
| Pair a burgundy action such as “Sell horse” with a quieter “Keep this horse”. | Give every action equal visual weight or use generic blue buttons. |
| Use gold for hierarchy and selection. Pair status colors with plain language. | Rely on color alone or use bright red and green fills across a whole panel. |
| Reuse existing classes and check the default and alternate themes at narrow widths. | Hardcode the default palette into new views or introduce white fields, pill tabs or heavy card shadows. |
