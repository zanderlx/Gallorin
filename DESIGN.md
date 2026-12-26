# Gallorin design system

## Design philosophy and visual identity

Gallorin is a horsekeeper’s chronicle. Let the horses and landscape carry the color. Frame them with warm brown panels, fine brass rules, cream lettering and restrained burgundy actions.

Use these defaults for new and updated screens. Start with the nearest existing component and its shared styles. Keep instructions short and practical. Reserve storytelling for the world and its inhabitants.

Match collection titles to their navigation labels, such as “Species” and “Zones”. Omit redundant introductions and “Manager” suffixes. Give unavailable pages a brief status and a way back. Keep development notes out of player-facing copy. When controls act at different levels, name what they affect, such as “Expand groups” and “Expand playlists”.

Design each location around what the player does there. Let the scene, merchandise or collection give the page its identity. Keep the same typography, controls, spacing and keyboard behavior across locations. Use straightforward forms and tables for Preferences so players can find a setting and change it quickly.

## Whole-screen design review

Start with the player's immediate task. Before adding an element, ask what the player would lose if it disappeared. Repeat this check on the finished screen, including the surrounding navigation, open panels and music player. A layout can fit perfectly and still waste the player's time.

- **Read the screen from top to bottom.** Check the breadcrumb, title, selector, active tab, panel heading, fields and actions together. Remove repeated information when it adds no guidance. Keep visible field labels, accessible names and confirmation details that prevent mistakes.
- **Check context in each state.** Can the player tell what they are changing and what the next action affects? Recheck after switching tabs, filtering out the selection, closing a drawer or renaming an entry. Keep a separate identifier when it disambiguates an action or identifies the original during a rename.
- **Protect the first screenful.** Check what the player can see and do before scrolling. Give frequent actions direct access. Combine related controls where they fit, move occasional actions into a relevant menu and remove rows that no longer earn their space. Preserve readable spacing and keyboard access.
- **Walk the return trip.** Find an item, inspect or edit it, save or cancel, then move to the next item. Look for repeated searches, lost scroll position, unexpected focus changes and extra clicks. Compare compact and wide layouts independently.

For example, a Species overview with an editable Name field already identifies the species. A heading repeating that value adds little. On a compact screen, a “Browse Species” action can open the list without repeating the name in a separate row. On Traits, the selected species may need a heading when the list is hidden. A delete confirmation should always name its target.

## Color system and themes

Use [design.css](public/design.css) for shared component tokens and [styles.css](public/styles.css) for the game palette. Gallorin uses a dark interface with Gallorin Original as the default. Each theme has one editable palette, except the protected original. Use [themes.css](public/themes.css) to map alternate palettes to shared components. Keep native controls dark regardless of system appearance.

| Role | Colors |
| --- | --- |
| Background | `--bg` #1d1b18 · `--sidebar` #211b19 |
| Surfaces | `--panel` #28231f · `--panel-deep` #211d1a |
| Borders | `--border` #463c30 · `--card-border` #514331 · `--field-border` #675744 |
| Accents | `--gold` #d2b477 · `--gold-soft` #a58a5d · `--burgundy` #6d343c |
| Text | `--text` #eee5d6 · `--muted` #b6aa98 · placeholder #ab9f8f |
| Positive | `--green` #a3bd91 · saved indicator #9cac7c · green badge #b9d3a5 on #263321 |
| Warning | `--status-warning` #dbbf8b on `--warning-surface` #b7955510 with a 2px left rule in `--warning-border` #96774b |
| Error toast | #f1dfba on `--error-surface` #532d2e with an `--error-border` #c6867d border |
| Inline status | `--status-positive` #a3bd91 · `--status-info` #d2b477 · `--status-warning` #dbbf8b · `--status-error` #f29b98 |
| Destructive action | #fff0e8 on #803f48 with a #ad7479 edge |

Pair foreground and surface tokens from the same theme. Check text against its rendered background, especially for highlights, keyboard shortcuts and selected rows. Aim for at least 4.5∶1 for normal text and 3∶1 for large text.

- **Themes** — Mark the active theme card with `aria-pressed`, a check and an accent edge. Preview the same colors that will be applied.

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

## Layout, spacing and responsive behavior

Use `--panel-padding` (25px), `--card-gap` (20px) and `--action-gap` (9px). Start with these desktop shell dimensions.

| Window width | Sidebar | Top bar | Side insets |
| --- | --- | --- | --- |
| Above 1200px | 264px | 75px | 38px |
| 901–1200px | 240px | 75px | 24px |
| 800–900px | 280px overlay | 67px | 24px |

- Keep the same commands and keyboard access when resizing. Allow for the bottom player in both expanded and compact states. Horse grids use a 20px gap above 1200px and 16px at or below 1200px.
- Use 1px warm borders and small radii. Use `--radius-control` (5px) for controls, `--radius-card` (7px) for panels and cards, `--radius-dialog` (9px) for dialogs.
- Separate cards with borders and subtle gradients. Reserve shadows for primary buttons (`inset 0 1px 0 #ffffff0a, 0 3px 10px #0002`), toasts (`0 5px 30px #0005`) and dialogs (`0 25px 120px #0009`).

### Alignment

| Content | Center or anchor |
| --- | --- |
| Wilds, My Horses, Palettes, Town and activities | Window and bottom music player |
| Inventory and other management pages | Available workspace |
| Music management | Keep the tables centered on the player inside the workspace. |
| Dialogs | Window center |
| Empty states | Center of the intended content area, with the next action in reach |

Keep useful breathing room on wide displays. Limit card and field widths and keep related tabs and state changes from shifting the page sideways. Let navigation become a drawer before tables or gameplay collide with it. [Music management](public/music.css) uses a drawer below 1300px. [Foraging](public/app.js) also checks actual board clearance.

## Navigation and contextual panels

- **Sidebar** — Keep one list without category headings or dividers. Align direct links and expandable rows at 43px minimum height with 18px icons, 8px gaps and 16px display labels. Use 12.5px UI text for nested links. Mark the current link with `aria-current` and a 2px inset gold edge. Use a burgundy gradient in Original and a panel fill in alternate themes. Only nested links get a diamond.
- **Startup** — The [splash](desktop/splash.css) and [main menu](desktop/menu.css) keep their own dusk landscape, dark greens and brass lettering. Reuse the bundled fonts, shared dialogs and focus styles. Keep the version and Changelog in the main-menu footer and beside Home at the top of the sidebar. The cog beside the profile opens the desktop game menu.
- **Context panels** — Place the panel toggle between Settings and Profile or beside the palette dialog close button. Opening or closing a panel must leave the main content in place. Center docked page panels between the content and the right window edge. When space allows, align horse details with Favorites, palette details with the first palette card and Wilds details with the encounters section. Use a drawer on narrow pages. Start page panels hidden and palette editor previews visible. Align previews with the editor top or keep the illustration below the header when space is limited.

## Buttons, icons and action hierarchy

Prefer one prominent action per decision. Keep the primary decision labeled and full size. Use a quieter secondary button for alternatives. Put local actions beside their item or group and show global actions once.

- **Buttons** — Use `.button` with a 43px minimum height and 10px 16px padding. Primary uses `--primary-ink` #f7e6c4 on `--burgundy` with a `--primary-border` #a06a64 edge. Secondary uses `--secondary-ink` #ead6ad on `--secondary-bg` #332b23 with a `--secondary-border` #65513b edge. Darken fills by 15% on hover over 200ms. Keep buttons still. Disabled opacity is 65%.
- **Compact actions** — Use `.button.compact-action` for secondary toolbar and viewer controls, with a 35px minimum height, 6px 10px padding, 6px gap and 13px label.
- **Toolbar icons** — Group search and sort with equally sized square utility buttons. Reuse familiar icons such as folder-plus for New folder and chevrons for expansion. Give icon-only controls an accessible name and tooltip that describe their current action and scope. Keep visible text for ambiguous commands.
- **Compendium toolbars** — Align 48px bordered utility buttons with the search input. Use separate Filter and Sort buttons. Put the sort field and order together in one popover. Mark active filters in gold.

## Shared components and dialogs

- **Cards** — Use `.panel` for grouped content. For horses, use `.horse-card` with clipped artwork and a 110° gradient from #2d2721 to #27221e. Hover brightens the edge to #8b7050 and lifts the card 3px. Respect reduced motion.
- **Inputs and selects** — Use `--field-bg`, `--field-border`, a 44px minimum height and 10px 12px padding. Keep a visible label above or beside each field. Use `--field-size` (16px) for editable text, including numeric settings, hex codes, sort options and multiline fields. Keep smaller captions separate.
- **Tabs** — Use horizontally scrollable tab strips with a 2px gold underline for the active view.
- **Modals** — Use a titled native `dialog` with #28221d fill, #897048 edge and a #0b0b0bd4 backdrop blurred 5px. Cap width at 950px or 460px for confirmations. Leave 16px each side and scroll inside at 90dvh. Focus the safe action for destructive choices. Pressing Enter on open or while editing a quantity must never confirm deletion. Center dialogs and keep Cancel and confirmation actions in consistent positions.
- **Desktop dialogs** — Share [dialog.css](public/dialog.css) between menu and game. Use `.button.danger` for final Delete, Release and Discard actions. Keep Sell horse burgundy. The horse profile reserves room for side tabs and scrolls within 88dvh. The artwork viewer can use 94dvh. Keep its controls legible over the illustration.

## Artwork and item iconography

- Keep silhouettes recognizable at the smallest display size. Use consistent padding, transparent backgrounds where appropriate and the same artwork for each item in Inventory, shops, gameplay and rewards. Leave room for quantities without obscuring identifying details.
- Distinguish related objects by shape and detail as well as color. Show planting supplies as seed packets, produce as recognizable fruit or vegetables, saplings as young plants and mature crops by their growth habit. Add visible produce or another clear readiness cue at harvest.
- Give equipment a functional silhouette. Keep currency icons and denominations consistent from price to receipt.
- Preserve distinctive horse markings, eye colors and rarity accents in collection cards and detailed profiles. Check artwork against its Gallorin Original backgrounds.

## Collections, search and bulk management

- **Collections** — Give a new collection one illustrated invitation. Preserve folders and sorting. Show a specific message when filters hide results. Offer a way to clear filters.
- **Large libraries** — Keep search, filters, sorting and common commands within easy reach as collections grow. Allow long names and large counts without clipping controls. Preserve search, ordering, selection and scroll position when returning from an item where practical.
- **Bulk actions** — Let players select multiple items for repeated tasks. Show how many are selected and which items the action affects. Let players add songs directly from a playlist, with one Add songs action for the selection.

## Gameplay and interactive environments

- **Gameplay** — Preserve illustrated Wilds scenes, rarity accents, profile side tabs and the foraging board. Keep board instructions local to the activity. Use the shared modal pattern for blocking decisions. Keep game artwork legible across palettes.
- **Cosmic sightings** — Keep the regular roll clock hidden. Reserve the lower left above the music player for the active horseshoe and sighting count. Show odds and locations on hover and keyboard focus.
- **Quest Board** — Keep playable notices above locked previews. Count only playable quests in tab totals. Link care notices directly to the corresponding activity. Complete the [quest integration checklist](docs/quests.md) before enabling another objective.
- **Horse Care** — Reserve the Care tab for owned horses. Keep the horse’s name visible above the illustrated stall and replace sale actions with feedback and horse navigation. Place tools and costs beside the artwork. Use the full horse for grooming and feeding, and the portrait for petting. Use a held left-button stroke for petting, offer keyboard controls for grooming and feeding, and keep success, inventory changes and Bond progress legible with reduced motion.
- **Garden** — Make the plot itself interactive. Pair growth artwork with a readable state or time remaining. Show when a plot is ready, what Harvest All covers across pages and where harvested items go.
- **General Store** — Arrange recognizable merchandise on shelves. Let players browse, inspect an item, adjust quantities and review the basket without losing their place.
- **Activities** — Give each minigame its own play surface. Keep timers, progress and rewards readable during play. Pair a progress bar with a value or state, keep its label steady as numbers change and explain completion requirements before players leave.

## Economy and transactions

- Distinguish buying, selling and permanent deletion through verbs and consequences. Show the relevant balance, owned quantity, unit price and total. Update the total as quantity changes, before confirmation.
- Keep basket count, cost and checkout accessible while shopping. Separate buying from selling. Preserve filters and search text when switching views. Show equipment tiers in text alongside color and keep each tier’s artwork consistent across shopping, Inventory and Care. Explain unavailable actions beside the control, including missing items or insufficient gold. After a transaction, immediately show what changed and refresh balances and quantities.
- Name the item or horse and show the proceeds on the sale form before the player confirms. Reserve destructive styling for Delete, Release and Discard. Read prices and requirements from game data.

## Editors, selectors and live previews

- Show named swatches and a clear selection mark such as a check plus an outline. Keep the selected name readable and expose it to keyboard and assistive technology users.
- For large visual libraries, offer search, meaningful ordering and adjustable grid density. The [horse color picker](public/horse-color-picker.js) starts with hue order. Remember the chosen density. Allow room for long labels and color variance fields without awkward wrapping.
- Update the preview as the player edits. Let them hide it without losing changes. Keep Cancel and confirmation actions reachable as the grid or preview changes size.

### Developer Settings

Use 21px display type for setting names in every category and result list. Keep descriptions at 15px and defaults, ranges and result paths at 14px in the UI font.

Keep one sidebar entry for the workspace. Register fields in [developer-registry.js](public/developer-registry.js) with a feature, optional tab, label, searchable terms, default and validation constraints. Reuse existing feature definitions for generated lists. Use the category selector at compact widths and keep search and pending Save and Cancel actions outside the scrolling fields.

Search across categories by default. Show the path and current value for each match and focus the field on selection. Modified shows the current draft value first and the default beside it. Label both values and identify unsaved edits on their rows. Restore individual values in the draft and confirm category or global restores before staging them. Never include player balances or history in a settings reset.

Keep each Compendium section’s definitions, browsing options and shared settings on its own page. For example, Palettes owns the default color variation and individual overrides. Never duplicate those controls in Developer Settings.

Developer Settings are optional admin tools enabled in Profile. Group gameplay rules and administrative defaults outside Compendium by feature here. Reuse an existing section or add a clearly named section when needed. Keep the controls available there without crowding gameplay screens.

Use labels that describe the effect, such as “Minutes between harvests”. Show units, valid ranges and defaults where relevant. Make editable lists easy to extend. Explain when changes take effect, show validation beside the field and make the scope of any reset clear.

## Interaction states and keyboard behavior

- Distinguish hover, keyboard focus, selection, pressed and disabled states. Prevent accidental highlighting during repeated clicks on game controls and swatches. Keep editable fields and useful copyable text selectable.
- Escape dismisses the topmost dialog, drawer or temporary control first. Handle a keystroke once. With no overlay consuming it, Escape pauses supported activities such as [Wilds Foraging](public/foraging.js). Never send the player unexpectedly to the main menu.
- Return focus to the invoking control on dismissal or a logical next control if the original is gone. Preserve unfinished choices and editor state where practical. Warn before losing meaningful progress.
- Keep a paused round paused across navigation. On return, show Resume and Start Over. Foraging returns to the rules on restart. Explain that an unfinished round earns no collected items.

## Accessibility and motion

- Preserve the 2px focus ring from [focus.css](public/focus.css). Inset it where a scrolling container would clip it. Keep keyboard focus distinct from selection. Use `--text` on `--panel` with a gold edge for the skip link.
- Avoid outlining the entire non-interactive gameplay region when focus moves to `#main`. Keep visible focus on every interactive control, including icon buttons, plots and swatches.
- Pair color with text, shape or icons for status and selection. Keep commands available by keyboard. Respect reduced motion by removing nonessential lifts and animation while preserving clear state changes.

## Verification

Follow [AGENTS.md](AGENTS.md) for muted audio, isolated saves and reporting. Check affected views only in Gallorin Original, the default theme. Startup artwork has one fixed palette. Scale the interaction checks to the change and keep local fixes focused on the affected views.

| Window size | Check |
| --- | --- |
| 800×640 | Minimum supported size, drawers and access above the player |
| 1024×768 | Compact sidebar and toolbar fit |
| 1280×800 | Intermediate layout, table width and navigation |
| 1440×960 | Default desktop composition |
| 1920×1080 | Wide layout, contextual panels and spacing |
| Maximized | Actual available desktop area and alignment with the player |

- For shell changes, resize across 900px and 1200px and any affected feature breakpoint. Toggle navigation, contextual panels and both player sizes. Watch for jumps, clipped actions and unreachable scroll content.
- For collections, check empty, typical (10–20 entries) and large (100+ entries) cases, including long labels, large quantities and filters with no matches.
- Inspect relevant loading, populated, hover, selected, disabled, error, success and keyboard-focus states. Check nested dialogs, safe initial focus, Escape priority, focus return and reduced motion.
- For shared layout changes run `npx electron scripts/check-page-alignment.cjs`. It uses muted audio and isolated saves. Inspect its screenshots. Check inner tables, panel anchors and any affected views or sizes the script misses separately. The 420px stress case is below the desktop minimum.
- Page alignment, Preferences, Town, Foraging, My Horses (`check-horse-folders.cjs --layout-only`) and Inventory use Original by default. Only on explicit request, append `--theme=pastel-mint` or another bundled ID from [definitions.js](public/definitions.js). `--rosewater` is shorthand for `--theme=pastel-rose`. Layout checks include Original alongside the requested palette. Inventory runs the selected palette alone. `--default-only` remains supported.

## Do / Don’t

| Do | Don’t |
| --- | --- |
| Pair a burgundy action such as “Sell horse” with a quieter “Keep this horse”. | Give every action equal visual weight or use generic blue buttons. |
| Use gold for hierarchy and selection. Pair status colors with plain language. | Rely on color alone or use bright red and green fills across a whole panel. |
| Reuse existing classes and check Gallorin Original at narrow widths. | Hardcode the default palette into new views or introduce white fields, pill tabs or heavy card shadows. |
| Put Add songs beside the playlist and let players choose several tracks. | Require a trip to All Songs for each track. |
| Show the seed packet on the shelf and the fruit on the mature plant. | Reuse one fruit silhouette for both seed and harvest. |
| Keep My Horses centered when details open beside Favorites. | Squeeze the grid to make room for an optional panel. |
