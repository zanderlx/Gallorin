# Gallorin design system

Gallorin is a horsekeeper’s chronicle. Let the horses and landscape carry the color. Frame them with warm brown panels, fine brass rules, cream lettering and restrained burgundy actions.

## Default palette

Use [design.css](public/design.css) for shared component tokens and [styles.css](public/styles.css) for the game palette. Gallorin Original stays dark. Other themes support both modes through [themes.css](public/themes.css). Use the selected mode’s tokens for fields, labels and status messages.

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

## Typography

[typography.css](public/typography.css) sets two bundled stacks. **Display** (`--font-main`) uses FreeRealms, then Friz Quadrata. **UI** (`--font-ui`) reverses that order. Friz Quadrata has a 112% size adjustment. Line heights below are unitless.

| Role | Stack | Size / line height | Weight |
| --- | --- | --- | --- |
| H1 | Display | 44px / 1.18, −1px tracking | 400 |
| H2 | Display | 30px / 1.3, 26px in panels | 400 |
| H3, H4 | Display | 24px / 1.4, 20px / 1.6 respectively | 400 |
| Body, form fields | UI | 16px / 1.6 | 400, strong 600 |
| Button labels | UI | 14px / 1.4 | 600 |
| Eyebrows | UI | 12px / 1.5, 2px tracking, gold | 600 |

Reserve larger headings for the Wilds hero. It uses 49px by default, 57px from 1600px, 45px at 901–1200px and 48px when the sidebar folds away at 900px. Keep descriptions in sentence case.

## Layout and depth

- Align desktop content to the top bar’s 38px side insets. Use 25px panel padding, 20px between horse cards and 9px between button icons and text.
- Use 1px warm borders and small radii. Use 5px for controls, 7px for panels and cards, 9px for dialogs.
- Separate cards with borders and subtle gradients. Reserve shadows for primary buttons (`inset 0 1px 0 #ffffff0a, 0 3px 10px #0002`), toasts (`0 5px 30px #0005`) and dialogs (`0 25px 120px #0009`).

## Components

- **Buttons** — Use `.button` with a 43px minimum height and 10px 16px padding. Primary uses #f7e6c4 on burgundy with a #a06a64 edge. Secondary uses #ead6ad on #332b23 with a #65513b edge. Darken fills by 15% on hover over 200ms. Keep buttons still. Disabled opacity is 65%.
- **Cards** — Use `.panel` for grouped content. For horses, use `.horse-card` with clipped artwork and a 110° gradient from #2d2721 to #27221e. Hover brightens the edge to #8b7050 and lifts the card 3px. Respect reduced motion.
- **Inputs and selects** — Use #211e1b, a 44px minimum height and 10px 12px padding. Keep a visible label above or beside each field.
- **Modals** — Use a titled native `dialog` with #28221d fill, #897048 edge and a #0b0b0bd4 backdrop blurred 5px. Cap width at 950px or 460px for confirmations. Leave 16px each side and scroll inside at 90dvh. Focus the safe action for destructive choices.
- **Navigation** — Pair the fixed 264px desktop sidebar with the sticky 75px top bar. Use 16px display section names and 12.5px UI links. Mark the current link with `aria-current`, a burgundy gradient, a 2px inset gold edge and a diamond. Use horizontally scrollable tabs with a 2px gold underline for the current view.

## Desktop variants

- **Window resizing** — Center management pages in the space beside the sidebar and gameplay in the window. Keep the same actions when the sidebar collapses. Allow for the bottom player and its compact state.
- **Compact actions** — Use `.button.compact-action` for secondary toolbar and viewer controls, with a 35px minimum height, 6px 10px padding, 6px gap and 13px label. Keep primary decisions full size. Mark the active color mode with `aria-pressed`, a check and a gold edge.
- **Dialogs** — Share [dialog.css](public/dialog.css) between menu and game. Use `.button.danger` for final Delete, Release and Discard actions. Keep Sell horse burgundy. The horse profile reserves room for side tabs and scrolls within 88dvh. The artwork viewer can use 94dvh. Keep its controls legible over the illustration.
- **Sidebar** — Keep one list without category headings or dividers. Align icons and labels across direct links and expandable rows.
- **Collections** — Give a new collection one illustrated invitation. Preserve folders and sorting. Show a specific message when filters hide results.

Run `npx electron scripts/check-page-alignment.cjs` for muted, isolated checks in both modes. Inspect the saved screenshots at 800×640 and 1440×960 for clipping, contrast and spacing. The 420px stress case is below the supported desktop minimum.

## Do / Don’t

| Do | Don’t |
| --- | --- |
| Pair a burgundy action such as “Sell horse” with a quieter “Keep this horse”. | Give every action equal visual weight or use generic blue buttons. |
| Use gold for hierarchy and selection. Pair status colors with plain language. | Rely on color alone or use bright red and green fills across a whole panel. |
| Reuse existing classes and check the default and alternate themes at narrow widths. | Hardcode the default palette into new views or introduce white fields, pill tabs or heavy card shadows. |
