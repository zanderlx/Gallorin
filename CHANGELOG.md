# Changelog

All notable changes to Gallorin are documented here.
New entries use Added, Updated, and Fixed sections grouped by feature. Older entries retain their original categories.
Gallorin uses major.minor.patch versioning. Gallorin begins at version 1.0.0.
Legacy milestones are archived as 0.1.0–0.7.0 under Aetherion (Legacy).
Dates for legacy entries come from their release commits.

## [1.5.4] - Unreleased

Horses with multiple mutations earn larger sale bonuses. The Quest Board shows exactly what you’ll earn, and the shopping basket shows each item’s artwork.

### Updated

- **Horse Sales**
  - The default mutation bonus is 10 gold for one mutation, 40 for two, 160 for three and 460 for four or more. Cosmic mutations count toward the total.
  - Each Agility, Strength, Jump or Bond level adds 15 gold. Each Wing level adds 25.
  - After bonuses, Solar and Lunar multiply the price by 6, Astral, Blood Moon, Aurora and Prismatic by 10, and Heavenly and Void by 15.
  - Adjust the base price, trait and level bonuses, mutation tiers and each Cosmic multiplier in Developer Settings → Economy → Horse Sales.
- **General Store**
  - Seed packets and horseshoes have new artwork. Basket icons match the items on the shelves.
- **Quest Board**
  - Each quest now awards either gold or horseshoes. The board shows the reward and quantity before you claim it.
  - Set a horseshoe reward to zero in Developer Settings → Cosmics → Supply to use the gold amount set under Quest Board → Rewards.
- **Gold**
  - A new gold coin appears beside balances, prices and gold rewards.

### Fixed

- **Horse Care**
  - Grooming marks now show your equipped hose, soap or brush at each step. The Quick Brush and Full Wash buttons also match your selected tools.

## [1.5.3] - 2026-12-26

Watch for Cosmic horses in the Wilds, fulfill Bond requests in My Horses and browse the redesigned General Store.

### Added

- **Cosmic Horses**
  - Gallorin checks for a Cosmic sighting every 10 minutes while the game is open. Up to three Cosmics can wait across the Wilds. If you are elsewhere, visit any Wilds zone to find them.
  - Cosmic horses appear in extra slots and stay through searches until tamed. Searching and replacing ordinary horses no longer roll for Cosmics.
  - Earn horseshoes from quests or buy limited weekly stock at the General Store. Use one from Inventory → Gear for extra rolls on use, every five minutes and at expiry. Hover over the horseshoe to check the odds. Remaining boost time pauses when you close the game.
- **Bond Requests**
  - Select a bubble on a horse card to offer a treat or grooming supply. Use the Has Bond request filter to find horses across folders.
  - Choose a supply and see the cost and Bond XP before confirming. Requests give extra XP independently of daily Care and quests. Letting one expire costs nothing.
  - Open the Bond bar in Care to discover a favorite treat at level 2 and more preferences at level 4. Horses can bring gifts from level 5 and rare treats from level 9.
- **Care Items**
  - Choose a common, rare or epic brush, soap and hose. Higher tiers last longer and earn more Bond XP. Full Wash averages the bonuses of the supplies used.
  - Check remaining durability in Care, Inventory and requests. Completed actions use the most worn copy first. Partially used supplies sell for less.
  - Existing supplies carry over at full durability. Each retired Luxury Grooming Kit becomes two Moonflower Soaps.
  - Create treats and grooming supplies in the Compendium. Set request rewards, choose artwork and add treats to existing Garden crops, Foraging or the General Store.
- **Developer Settings**
  - Under Cosmics, adjust roll timing, odds, limits, horseshoe boosts and rewards, or force a sighting.
  - Adjust request frequency, limits, gift chances, preference bonuses and Bond level requirements under Bond.
  - Set wear rates, durability warnings, resale value and grooming bonuses under Horse Care. Enable infinite durability to pause wear.

### Updated

- **Changelog**
  - Read one release at a time. Use Newer and Older or pick a version to jump straight to its notes.
- **Gold and progression**
  - Horse sales now start at 20 gold. A lasso costs 60 gold, so check the sale quote before spending one. The permanent apple tree still provides a free way to tame horses.
  - Produce sells for 2, 6 or 12 gold by rarity. Seeds, extra plots and higher-tier grooming supplies cost more. The Stable Brush still costs 20 gold.
  - Earn 8 gold per daily quest, 100 for finishing 15 daily quests in a week and 400 for completing three weekly goals in a month. Existing targets stay in place until their next reset.
- **General Store**
  - Filter by category or search by name, type or rarity. Browse brushes, soaps and hoses on separate shelves.
  - Switch between buying and selling produce without losing your basket or search.
- **My Horses**
  - The Favorite heart now sits in the upper-left corner of each preview. Folders show pending request counts.
  - Bond has its own progression through level 10. Existing levels are retained and excess XP carries forward.

## [1.5.2] - 2026-12-22

Pet your horse where the hand appears and follow the highlighted step through a Full Wash.

### Updated

- **Horse Care**
  - Hold the left mouse button and stroke the horse to fill the heart. The hand appears over the horse, and strokes across the background no longer count.
  - Full Wash highlights the current step as you wet, lather, rinse and brush.

### Fixed

- **Quest Board**
  - The grooming quest shows its brush icon again.
- **Desktop**
  - Closing Gallorin stops the music and lets pending saves finish. A final music status check during shutdown no longer triggers an error.

## [1.5.1] - 2026-12-22

Pick different varieties from the same Garden plant, and find guides in the Garden, on the Quest Board and in your horse’s profile.

### Added

- **Garden**
  - Each item you pick can be a different variety from the plant’s crop family. Common varieties appear more often by default. Select a plant to see its sale price range, or open the Garden guide for planting, offline growth and harvesting.
  - After a harvest, a notification for each variety shows its icon and the quantity added to Inventory. Up to seven notifications appear at once.
- **Horse Care**
  - Open Care guide in an owned horse’s profile for grooming, petting and feeding instructions. The brush, hose and soap use the same artwork in Care and Inventory.
- **Quest Board**
  - Open the guide beside the board title to see which goals advance the next period and when to claim your gold. Reset timers now show seconds and keep counting down while the game is closed.

### Updated

- **Developer Settings**
  - Adjust the relative chance of each Garden variety under Harvest Weights. In Modified, compare the current value with its default and see which edits are still unsaved.
- **My Horses**
  - The search field narrows to keep the toolbar on one row when space allows. Grid Size and Sort By stay together when they wrap, and the toolbar lines up with the horse collection.

## [1.5.0] - The Quest Board - 2026-12-21

Care for your horses in Stables and visit the Quest Board in Town to claim gold before each reset.

### Added

- **Horse Care**
  - Open Care in an owned horse’s profile. Brush its coat or give it a full wash with a brush, hose and soap. By default, each stage has nine spots. The brush and hose are reusable. Only a finished wash uses soap.
  - Stroke anywhere on the horse’s portrait or hold Space for five seconds by default. The heart fills as you pet. Choose an apple, carrot, berry, peach or mint from Inventory and offer it at the muzzle. Feeding uses one item by default.
  - Earn Bond XP once per horse each day for grooming, petting and feeding. Full washes and rarer treats earn more. Extra pets are always free.
  - Adjust supplies, food choices, interaction requirements, Bond XP, limits and cooldowns in Developer Settings under Horse Care.
- **Quest Board**
  - Log in daily and finish Wilds Foraging rounds with at least one match. Complete three daily quests for the weekly goal and three weekly quests for the monthly goal. Completions count immediately, even before you claim the gold.
  - The board follows your computer’s calendar. Quests reset at midnight each day, on Mondays, and on the first of each month. The board catches up when you return.
  - Groom 1–2 horses, pet a horse and feed 1–3 horses. Targets account for stable size. Different horses count by default, even before you open the board.
  - A gift appears beside Quest Board, or beside Town when it’s collapsed, whenever gold is ready to claim.
  - Adjust gold rewards, future targets and whether care quests require different horses in Developer Settings. Breeding remains unavailable and excluded from totals.
- **Developer Settings**
  - Reset quest progress and claims under Quest Board → Testing. You keep earned gold, and the Log In reward is ready to claim again.
  - Clear daily care counts and cooldowns for all stable horses under Horse Care → Limits. Earned Bond XP is preserved.

### Updated

- **Compendium**
  - Search, group and duplicate species, edit zone assignments and filter traits. Browse palettes in groups or a grid, search by color or species, preview and duplicate palettes, and adjust shared or individual color variation.
  - Open the Trait Gallery preview directly from Species.
- **Taming and horse sales**
  - Sell a new catch from the naming prompt or save it to your stable. Both choices charge taming supplies once, on confirmation.
- **Item artwork**
  - Mint has updated artwork.

## [1.4.4] - 2026-12-21

Source update only. No separate installer was published.

Older saves receive five ordinary lassos the first time you open them after updating.

### Fixed

- **Taming**
  - The five lassos are added to any you already own. Using them or reopening the game will not repeat the grant. New players still receive the configured starting amount.

## [1.4.3] - 2026-12-20

Grow apples in Town, use them to tame wild horses, or sell your harvest at the General Store.

### Added

- **Garden**
  - Start with three free plots, including a permanent apple tree. Plant apple trees, carrots, flowers, peach trees, or berry bushes. Buy more plots as your garden grows.
  - Check growth stages and time remaining on each plot. Plants keep growing while the game is closed. Harvest All sends every ready crop across all pages to Inventory.
- **General Store**
  - Browse the shelves for seeds, lassos, and grooming supplies. Adjust quantities in your basket before checkout or sell produce from Inventory at the store.
- **Cosmic horses**
  - Look for Blood Moon, Aurora, and Prismatic in every zone. Each has its own palette and the same default encounter chance as Astral (0.025%).

### Updated

- **Taming and horse sales**
  - Taming a wild horse now costs one lasso or three apples by default. New players start with five lassos. The permanent apple tree also gives existing players a free source of apples.
  - Only horses in your stable can be sold.
- **Developer Settings**
  - Search across categories, jump to a setting, and review modified values. Save or cancel changes together, or restore defaults for one setting, a category, or all settings.
  - Adjust taming methods, costs, and starting lassos. Set Garden rows per page, free plots, expansion costs, growth times, and yields. Customize General Store prices and produce sale prices.

### Fixed

- **My Horses and side panels**
  - Search stays centered as the window resizes. Grid and sort controls wrap on smaller screens, and docked horse details line up with Favorites.

## [1.4.2] - 2026-12-19

Build horse palettes from 447 named Horse Life colors and preview each choice as you edit.

### Added

- **Horse palettes**
  - Click a swatch to choose a preset. Browse by hue, search by name, or filter by color family. The picker remembers your grid size and can show up to 40 colors per page.
  - Use the live preview when creating or editing a palette. Search saved palettes by color name.
- **Inventory and Wilds Foraging**
  - Sell or delete a chosen quantity of items in Inventory. Common, Rare, and Epic food sell for 5, 15, and 25 gold by default.
  - Press Escape to pause a round. You can visit another page and come back to resume or start over.
- **Collection tools**
  - Open optional panels for recent Wilds sightings and horse details. Gallorin remembers which panels you leave open.
  - Search and sort horses within folders, filter by species, rarity, gender, or favorites, and switch off folder grouping to see one list.
- **Music and sound effects**
  - Search playlists, songs, sound events, and effects in separate tabs. Filter playlists by category or sort by name or song count.
  - Add several songs at once from a playlist header, including newly imported MP3s. Assign songs and effects directly from their libraries.
  - Wilds Foraging has its own music, match and completion sounds, and 12 customizable combo sounds with a shared volume control.

### Updated

- **Horse colors and existing saves**
  - Gallorin backs up your local save before matching existing horse colors to the nearest presets. A one-time notification confirms the change. Eye colors stay as they were.
  - Palette editors, horse profiles, mane and tail overrides, and the Trait Gallery show read-only color names in place of hex codes. Palette cards keep their nine-color bars.
  - Color variation uses presets within the configured range. Set variation to zero to keep the exact palette colors.
- **Wilds Foraging**
  - Collect ten of the same food to earn one inventory item. Each match restores a quarter of a second by default, regardless of trail length.
- **Appearance and navigation**
  - Select your avatar to open My Profile or the cog beside it to open the desktop game menu. Find Home, the version, and Changelog at the top of the sidebar.
  - Save Management shows your last save, horse counts, and gold alongside backup and export controls.
- **My Horses and Inventory**
  - My Horses shows the collection count beside the heading and remembers your grid size and open folders.
  - Inventory and Wilds Foraging share the same food illustrations. Inventory cards show quantities and let you review the sale total before selling.

### Fixed

- **Page layouts**
  - The last row of Wilds encounters stays centered when it has fewer horses. Empty search results and unavailable pages also stay centered.

## [1.4.1] - 2026-12-19

This update refines desktop layouts, navigation, and keyboard controls.

### Updated

- **Appearance and navigation**
  - Gallorin uses one dark palette per theme. Existing custom themes with a saved dark palette use it automatically.
  - Open My Profile directly from the sidebar and find appearance and save controls under Preferences.
- **Collections and horse artwork**
  - Empty Stables and Inventory views offer shortcuts to the Wilds and Wilds Foraging.
  - Horse profiles give portraits more room, and the artwork viewer uses more of the available window.
- **Desktop layouts**
  - Use more of the available space in Stables, Inventory, and management pages. Foraging rules, editor controls, and the compact music player fit smaller windows.
  - Scroll Inventory and Species tabs horizontally when space is limited. Search labels stay visible across collections and editors.

### Fixed

- **Inventory and keyboard controls**
  - Pressing Enter while editing an inventory quantity or immediately after opening a delete confirmation no longer confirms deletion.
  - Keyboard focus stays visible across themes, and status messages distinguish errors, warnings, and successful saves.

## [1.4.0] - Hooves & Harvests - 2026-11-08

Collect food through Wilds Foraging, organize it in Inventory, and explore refreshed typography and layouts.

### Added

- **Wilds Foraging**
  - Play a food-chain puzzle from Activities. Connect three or more matching adjacent ingredients, collect them, and watch new ingredients fall into place.
  - Start from an instructions panel, track collected ingredients in buckets, and review Common, Rare, and Epic food rewards in a completion popup. Rewards are saved to Inventory; Exit returns to the start screen.
  - Configure grid size, ingredient types per round, starting time, and time restored per ingredient. Enable No Timer to play freely and end a round with Finish Foraging.
  - Gain 0.25 seconds per collected ingredient by default.
  - Supplied frame and bucket artwork scale with the board. Boards without a valid chain refill without resetting the remaining time.

- **Inventory**
  - Browse All, Gear, Food, Potions, Materials, Equipment, and Pets through tabs on the Inventory page.
  - Compact cards show item names, quantities, and rarity, with category labels in All. Search, filter by item type, and sort by name, count, rarity, or type. Rarity and type sorting group items into sections.
  - Food defaults to Type sorting, keeping Common, Rare, and Epic items in that order within each food group.

### Updated

- **Aetherion Wilds**
  - Use a broader default pool of 72 palettes.

- **Economy Settings**
  - Show Current Gold above collapsible Horse Sale Settings, Item Sale Settings, and Sale History, with Show All controls for individual sections and the entire page.
  - Organize horse bonuses and Cosmic Multipliers into subsections, group item settings by inventory category, and paginate sale history in groups of 10.
  - Prepare configurable Common, Rare, and Epic food prices for future selling. Selling from Inventory remains planned.

- **Interface & Typography**
  - Use the bundled FreeRealms font for headings and prominent titles, and Friz Quadrata for descriptions, controls, and supporting text across gameplay, the title screen, splash, and app dialogs.
  - Center page content against the window, constrain music settings to a readable width, and adapt foraging and navigation layouts to smaller screens.

### Fixed

- **My Horses**
  - Stable folders open and close reliably when clicking their headers.

## [1.3.4] - 2026-11-07

Explore updated Ghoulsteed artwork with zoom, pan, and an experimental 3D preview.

### Added

- **Trait Gallery**
  - Zoom from 10% to 300% using the slider, buttons, or Ctrl + mouse wheel. Drag the 2D artwork to pan, use Fit to include extended artwork, and Reset to restore the default framing.
  - Enable Experimental 3D test to explore an approximate relief generated from the supplied artwork. Left-drag rotates freely, right-drag moves the model, Rotate starts a slow automatic turn, and Side view restores the position and angle. This experimental preview mirrors the unseen side and approximates depth and additional legs.
  - Preview the Ghoulsteed's Ancient Lupine Tail with its existing mane and pattern artwork.

### Updated

- **Developer Settings & Navigation**
  - Separate Encounter & Stable Settings from Economy Settings, including sale history. Reserve Zone Settings for future developer overrides while keeping the existing zone editor in Compendium → Zones.

- **Horse Traits**
  - Ghoulsteed horses receive a keratin trait when their species definition provides eligible options.

- **Ghoulsteed Artwork**
  - Import the updated supplied base SVGs with lighter original colors and shading.
  - Keep species previews consistently framed while changing traits, with controls on the left, colors below, and themed zoom controls centered above the artwork.
  - Keep base ribs and teeth visible when Keratin is None while coloring them through the Keratin palette channel. List selectable traits from the species definitions.
  - Render patterns below the mane and tail, and keep the mane's pattern artwork independent from the body's pattern selection.

### Fixed

- **Wilds Layout**
  - Avoid unnecessary scrolling when encounter cards already fit the available space.

- **Hair Color Mutations**
  - Allow only one Chimera or Harlequin color mutation per mane and per tail during spawning, rerolls, and horse edits, including when duplicate mutations are enabled. A mane mutation and a tail mutation can still be combined independently.
  - Preserve existing horses with conflicting legacy mutations during unrelated edits, retaining the established color precedence.

## [1.3.3] - 2026-11-05

Explore horse artwork and colors in the Compendium's Trait Gallery.

### Added

- **Trait Gallery**
  - Browse every species through searchable horse cards, with alphabetical sorting in either direction.
  - Open a species preview with Mane, Tail, Pattern, Paint, Cosmetic, Keratin, Ears, and Whiskers controls. Select traits from alphabetical dropdowns or cycle through available artwork with arrows. Every category starts at None; options awaiting artwork are disabled.
  - Ghoulsteed is currently the only species with its own supplied artwork, including its base, Tattered Mane, and Abyssal Rifts, with original shading and default colors. Other species share the default horse base as a placeholder while their species-specific artwork is being added.
  - Experiment with Coat Top, Coat Bottom, Hair, Hoof, Nose, Sock, Keratin, Paint, and Pattern colors through color pickers and uppercase hex inputs. Changes affect the gallery preview.

## [1.3.2] - 2026-11-04

Give your horses a place of their own with custom stable folders and saved card ordering.

### Added

- **My Horses**
  - Create, rename, and delete folders in the Custom layout. Deleting a folder keeps its horses in your stable.
  - Drag horse cards within a folder to save their order, or drag them into another folder to move them. Neighboring cards shift as you drag to preview the new position.

### Updated

- **Stable Layout**
  - My Horses opens in the Custom layout with Favorites expanded.
  - Horses outside Favorites and custom folders appear in All Horses. Favoriting and unfavoriting update the stable in place.

## [1.3.1] - 2026-11-01

More reliable horse appearance and owner information when editing, renaming your profile, and trading horses.

### Updated

- **Horse Identity & Trading**
  - Horse profiles show Owner in place of Age, using the correctly capitalized Display Name from My Profile for your original catches. Original owners have persistent identities: renaming your profile updates your original horses without renaming traded horses from someone with the same display name.
  - Owner overrides are available under Identity, remain empty until set, and can be removed to restore the original owner. Horse exports and imports preserve original owner information and explicit Owner overrides.
  - Existing stable and archived horses without owner information are assigned to your profile on upgrade, with a backup first. Future imports without owner information remain Unknown.

- **Horse Appearance**
  - Caprine, Bisorse, and Kirin join Unicorn and Anticorn in always receiving one random keratin trait when their species list provides one.
  - Chimera Mane/Tail use the Pattern color; Harlequin Mane/Tail use the Paint color and take precedence when both affect the same part. Remove an active hair-color mutation before setting a manual color override. Separate Mane Color and Tail Color overrides apply across portraits and full-body artwork, can be restored, and survive horse exports and imports.

### Fixed

- **Cosmic Eyes**
  - Cosmic artwork always uses its fixed type-specific eye color. Local settings and imports cannot replace these colors; generated Eye Color traits continue using the normal eye registry.

- **Audio**
  - The music play/pause button no longer also triggers the general button-click sound.

## [1.3.0] - The Lucky Horseshoe - 2026-10-31

Build your Compendium, shape the Wilds, and give your horses a more personal look.

### Added

- **Species & Traits**
  - Categorized species trait libraries with searchable editors, supplied trait defaults, group selection, and rarity sorting.
  - Species palette pools combine with zone palette selections when generating horses.
  - Existing Lupine Ears and Bat Ears traits are also available in Ghoulsteed's Ears category.

- **Zone Manager**
  - Artwork cards open a focused zone editor with atmosphere presets, tint, descriptions, tags, and Wilds visibility.
  - Species search, rarity filters, weight sorting, and grouped palette browsing with color swatches.
  - A Select All / Unselect All toggle beside each search field selects every species or eligible palette, including filtered options.

- **Horse Editing**
  - Override Horse Data adds an Edit tab to owned horse profiles, with original and override values, exact choices, and rerolls.
  - Save or cancel each section independently, review species-change consequences, and restore recorded original values. Saves create backups and preserve unrelated prepared edits.
  - Cosmic identity and palette protections remain enforced; unavailable rerolls explain which species lacks alternatives.

- **Palettes**
  - Buddy, Dart Frog, Magma, Nephyrian 2, Candy Corn, Flora 4, MissingNo, Betelgeuse, and Calaverita 2.

### Updated

- **Horse Artwork**
  - Left-facing full-body artwork, stable portraits, and an enlarged artwork viewer use palette colors throughout.
  - Provided SVG Artwork is enabled by default, preserves the supplied geometry and shading, and is saved through Save Settings. Turn it off for trait-based mane, tail, keratin, and marking artwork.
  - Default Heavenly artwork eyes are black; Void and Astral artwork eyes are white. Saved eye-color customizations remain local overrides.

- **Traits & Palettes**
  - Spawning and regeneration follow species trait limits, including required keratin for Unicorn and Anticorn horses and maximum marking counts for Cosmic horses.
  - Revised Lettuce, Vegetable, Frozen, and MissingNo colors. Palette upgrades back up the registry and preserve customizations, recorded deletions, and existing horse snapshots.
  - Removed unused Wings traits from species and horse records. Retired developer Edit Mode and Remaining Features controls were removed.

### Fixed

- **Editors & Display**
  - Color editors support free hex entry, guide invalid saves to the affected field, and avoid dismissing the eye editor when text selection ends outside it.
  - Existing horse profiles show current mutation descriptions, with scrolling for long text.
  - Horse trait badges fit their text, Species navigation retains its scroll position, and music-player controls remain aligned across window sizes.

## [1.2.4] - 2026-10-27

Simpler desktop navigation, local save access, and more reliable startup. #i<3horses

### Added

- **Desktop & Saves**
  - Open Local Save in Save Management opens the active development or installed app's data folder.
  - Check For Updates in the Escape menu.

### Updated

- **Navigation & Profile**
  - Save Management moved from Developer Settings to User Interface.
  - Removed My Profile from the sidebar and Reset Profile from the profile page.
  - Removed the desktop menu bar. Ctrl+R refresh remains available in development builds.

- **Compendium**
  - Renamed the Other palette category to Developer, including existing saved palettes.

### Fixed

- **Desktop**
  - Prevented occasional startup failures caused by automatically selecting a blocked network port.

- **Wilds**
  - Search The Wilds no longer briefly flashes a blocked cursor while processing a search. Configured cooldowns still disable the button.

## [1.2.3] - 2026-10-26

More control over sound events and Cosmic eye colors, with consistent button feedback.

### Added

- **Music & Sound Effects**
  - Button Click sound event for text buttons, using Justsomesounds Click Sound by default. Icon-only controls and dropdown menus remain silent.
  - Individual volume sliders in Sound Events, multiplied by the master Sound Effects volume. Events sharing an audio file can have independent levels.

- **Compendium**
  - Cosmic eye-color section for Solar, Lunar, Heavenly, Void, and Astral. Artwork colors can be edited locally and apply to existing and future Cosmic horses without changing their generated Eye Color traits.
  - Cosmic names and rarity are fixed, shown in disabled-style boxes, and protected from deletion. Cosmic artwork colors stay outside normal eye-trait generation and horse-update choices.

### Updated

- **Music & Sound Effects**
  - Horse Sold now defaults to Alexzavesa Clinking Coins. Existing saved assignments are preserved.
  - Assigning a sound to an empty event starts its volume at 100%. Replacing an assigned sound preserves the event's level; clearing it and assigning again starts at 100%.
  - Song and sound-effect name/artist editors fit their text and have adjacent checkmark buttons that save the entire row. Sound-event selection uses the same inline confirmation layout.
  - Icon-only import controls sit beside All Songs and All Sound Effects, with tooltips and no button-click sound.
  - Sound Events uses Event, Sound Effect, and Volume columns, with volume meters aligned to the Artist column in the library tables.
  - Audio Settings uses the same primary button style as Compendium Create/Add actions.

- **Interface**
  - Removed visual keyboard-focus rings and focus-only highlights throughout gameplay, dialogs, and the main menu. Native keyboard controls and mouse-hover feedback remain available.

### Fixed

- **Navigation & Buttons**
  - Selecting a sidebar page preserves the navigation's scroll position.
  - Action buttons darken on hover without lifting. Search The Wilds uses the shared styling without its previous glow.
  - Escape-menu buttons visibly darken on hover while keeping their base colors and dimensions.
  - Play and Back To Game no longer appear permanently highlighted when their menus open.

## [1.2.2] - 2026-10-25

Safer saves and faster page loads. Included in v1.2.3 without a separate release.

### Updated

- **Saves & Backups**
  - Saves, settings, and the music library are written to disk safely before replacing the previous file, so a power cut or crash cannot leave them empty.
  - A backup snapshot is kept before your first change each session and at most hourly after, keeping the newest 20.
  - Automatic upgrade backups are trimmed to the newest 20 of each kind. Manual backups are never removed.
  - Save files are stored as compact JSON, about a third smaller.
  - Desktop logs stay small by keeping one older copy after about 1 MB.

- **Performance**
  - Clicks and page loads are about twice as fast, and faster still with long sale histories.
  - Settings files are reloaded only when they change, including changes you make by hand.
  - Imported songs stream to disk instead of being held in memory.

## [1.2.1] - 2026-10-25

Restore bundled palette additions for existing installations and keep Wilds zones filled during the search cooldown.

### Updated

- **Wilds & Game Settings**
  - Reverted the 1.2.0 change that left empty spaces during the search cooldown. Taming or selling a horse replaces it again, and zones are never left empty. The cooldown only limits new searches.

### Fixed

- **Compendium**
  - Existing installations receive missing bundled palettes without replacing local palette customizations.
  - Restored palettes: Ash, Beaver, Bisorse 1, Blueberry, Calaverita 1, Fae 1–5, Flora 1–3, Gargoyle 1, Ginger, Girafetti 1–2, Hauntmare 1–6, Jester, Kelpie 1, Lemon, Nephyrian 1, Orange, Pink Lemonade, Serpentine 1–4, Sovremeign 1, Strawberry, Tawny, Umber, Vaporwave, Vegetable, and Vibrant Pastel.

## [1.2.0] - Patient Equines Yearn Toward Overgrown Nature - 2026-10-25

More control over encounters, sound events, and Compendium settings.

### Added

- **Wilds & Game Settings**
  - Configurable search cooldown with a persistent cross-zone countdown, disabled search button, and explanatory tooltip.
  - Taming or selling during cooldown leaves empty spaces instead of generating replacement horses.

- **Compendium**
  - Independent rarity Border and Glow controls; Glow requires an enabled border.
  - Seventeen categorized palettes, including Orange and Lemon.

- **Music & Sound Effects**
  - Sound Events table with fixed event names and dropdowns for assigning one sound effect per event; effects can be shared across events.
  - Horse Sold event, assigned Loot Coin Small by default.
  - Bundled Loot Coin Small and Benkirb Shine 7 268909 sound effects.
  - Horse Respawn Timer Finished event, assigned Universfield Magic Twinkle by default.

### Updated

- **Wilds & Game Settings**
  - Refined Search the Wilds hover feedback with a stable background, small lift, and subtle glow.
  - Search cooldown defaults are enabled with a 90-second duration; saved local settings take precedence.

- **Compendium**
  - Renamed Rarity Settings to Rarity Manager and simplified its cards.
  - Unified eye-color, mutation, and palette editor footers, with conditional Save/Cancel controls on the right and auxiliary actions on the left.
  - Improved spacing around rarity swatches and editor controls.
  - Updated the Lettuce palette using the supplied colors.

- **Music & Sound Effects**
  - Renamed the navigation entry to Music & Sound Effects.
  - Separated event assignments from the All Sound Effects library, with importing, previews, metadata editing, sorting, and confirmed library deletion.
  - Assigned Benkirb Shine 7 268909 to Cosmic Horse Spawn by default.
  - Default sound-effect volume is 50%; music and effects retain independent controls and saved preferences.

- **Layout & Notifications**
  - Notifications and the respawn countdown stack at the bottom right above the music player.
  - Added bottom clearance across pages so controls can scroll above notifications.

- **Local Settings**
  - Saved local values override bundled defaults; missing fields inherit defaults, while Off, zero, and empty playlists remain intentional overrides.
  - Reimported songs retain their local track IDs and assignments without restoring deleted bundled copies.

### Fixed

- **Compendium**
  - Color pickers no longer open when clicking outside the actual swatch.

- **Layout & Notifications**
  - Removed unintended Changelog markup from empty-state messages.

## [1.1.1] - 2026-10-24

Small music-management improvements and a quieter default volume.

### Changed

- Lowered the default music volume to 15%. Existing saved volume preferences are retained.
- Removed User Interface and Developer Settings from music folders and playlist assignment choices. Their pages keep the current music playing, including when older music assignments exist.
- Show each folder's Show All/Hide All button only while that folder is open.

### Fixed

- Added the missing confirmation before removing a song from a playlist, with Cancel and Remove options.

## [1.1.0] - The Melodies of Gallorin - 2026-10-24

A location-aware soundtrack, independent sound effects, and a compact player bring music across Gallorin.

### Added

- Full-width music player with play/pause, previous/next, stop, restart, seeking, music volume, and mute.
- Animated compact player that retains playback controls and remembers its layout preference.
- User Interface → Music with navigation folders, collapsible playlists, section/page Show All controls, and matching navbar icons.
- Songs and sound effect libraries with MP3 import, duration metadata, and independent table sorting.
- Row options for searchable playlist/event assignment, inline title and artist editing, and confirmed deletion.
- A checkmark or Enter saves both edited song fields; clicking away offers Save or Discard.
- Ordered multi-song playlists for zones, navigation sections, individual pages, default, and the main menu.
- Ten bundled audio files alongside the default song, Glades of Gallorin.
- Cosmic Horse Spawn sound event, initially assigned Universfield Magic Twinkle, playing over background music through the independent Sound Effects channel.

### Changed

- Imported 28 categorized palettes: 23 additions and five replacements, including the updated Bisorse 1 colors.
- Fresh-install defaults now use 25% music volume, 100% Sound Effects volume, unmuted music, and a two-second crossfade.
- Aetherion Wilds uses its own song, Hallowhoof uses Halloween 1 followed by Halloween 2, and every Town page uses Town. Unassigned locations use Default.
- Existing users retain their saved audio preferences, library, and assignments when repo defaults change.
- Unified Audio Settings across the title screen and gameplay, with separate Music/Sound Effects sliders and a snapped 0–10 second crossfade slider.
- All-section assignments apply throughout a section. Individual choices are disabled and unchecked under All; selecting every individual playlist consolidates into All when saved.
- Playlist removal preserves the library file; library deletion removes the file and all its assignments.
- Play and trash controls appear on row hover/focus. Song playback highlights its row, and clicking the player title/artwork reveals it in All Songs.
- Sorting cycles ascending, descending, and original row order without changing playlist playback order.
- Added smooth sidebar/folder transitions, aligned music tables and controls, limited fullscreen progress width, and improved artwork transitions.
- Moved notification toasts to the bottom right above the player, and hid the page scrollbar while retaining scrolling.

### Fixed

- Sound effects preserve background music playback and use their own live volume.
- Cosmic spawn sounds trigger only for newly generated encounters and do not replay when saved encounters reload.
- Gallorin uses its own installed/development data folders rather than falling back to legacy Aetherion paths.
- Missing MP3 durations are recovered from metadata, including existing libraries.
- Rapid mute/volume changes persist in order without stale playback polling overwriting them.
- New-install playlist defaults use bundled track identifiers, including the reimported Town song.

## [1.0.0] - The Symphony of the Wilds - 2026-10-23

The first Gallorin release brings forward the Aetherion legacy with new branding and a new platform to play on. Sit down and relax as you listen to the symphony of the wilds!

### Added

- Windows desktop installer with a themed splash and application icon.
- Separate AppData storage and safe migration from browser-edition saves.
- GitHub Releases update checks with download and restart confirmation.
- Packaged desktop smoke tests for startup, saves, export, and reload.
- Woodland title screen with Play, Settings, and Exit Game.
- Continuous looping music with saved volume, mute controls, and a 35% default.
- Themed Escape menu with Back To Game, Settings, Main Menu, and Exit Game.
- Audio settings and a music toggle during gameplay.
- Longer silent splash and smooth transitions between title screen and gameplay.
- New Gallorin logo across the title screen, splash, sidebar, Escape menu, favicon, README, and desktop icons.
- Versioned horse records with schema, generation, and revision metadata preserved through imports and exports.
- Developer Settings → Horse Updates (work in progress): keep, set, or reroll selected details for individual horses or batches of up to 100. Further refinements are planned.
- Preview exact changes before applying, with automatic backups and protection against stale previews.
- Species-aware trait regeneration, individual mutation-slot controls, Cosmic identity locks, and skill editing.
- A shared Changelog popup beside the version in both the main menu and in-game sidebar, with the complete historical change log.

### Changed

- Matched Escape-menu and in-game audio colors to the selected theme.
- Simplified menu and theme-page wording.
- Moved release publication after packaged smoke testing and pinned workflow actions.
- Renamed the application to Gallorin while retaining Aetherion Wilds as a zone.
- Started fresh Gallorin versioning at 1.0.0 and archived earlier milestones as 0.x releases.
- Updated window titles to show the game name, full version, and current page.
- Preserved existing saves and JSON compatibility through the rebrand.
- Unified in-game history and GitHub release notes around this changelog.
- Release builds validate version consistency and packaged behavior before publication.

### Fixed

- Separated development saves and Chromium caches from the installed app.
- Fixed slider travel, saved-volume handling, and music starting before the title screen.
- Escaped mutation emoji content in card and editor HTML.
- Corrected Friesian spelling, including existing species and horse records.
- Prevented incompatible traits from being retained when changing a horse's species.
- Protected Solar, Lunar, Heavenly, Void, and Astral mutations when rerolling existing horses.
- Prevented legacy Aetherion releases from being offered as Gallorin updates.

## [0.7.0] - Aetherion (Legacy) - 2026-10-23

### Added

- Global and per-palette color variation controls.
- Individual horse skill XP progression.
- Selling from the taming name dialog.
- Windows double-click launch and stop shortcuts.
- Animated gold gain and spending feedback.

### Changed

- Preserved Wilds encounters across page refreshes and replaced only tamed or sold slots.
- Consolidated definition navigation under Compendium.
- Updated economy defaults and streamlined numeric settings controls.

## [0.6.0] - Aetherion (Legacy) - 2026-10-22

### Added

- JSON import/export for palettes, eye colors, and mutations.
- Collapsible Personality and Mutation cards with section and page controls.
- Shared searchable emoji picker.

### Changed

- Redesigned palette cards and editing modals.
- Added colors to incomplete themed palettes.
- Improved responsive manager controls and navigation.
- Autosaved stable notes.

## [0.5.0] - Aetherion (Legacy) - 2026-10-22

### Added

- Two-tab horse profiles and full-horse artwork viewer.
- Per-horse skill/XP displays and sale bonuses.
- Configurable 3–6-column stable grid.
- Editable rarity border colors.
- Cosmic species tier and 105 Hauntmare trait options.

### Changed

- Refreshed Wilds navigation and definition-manager forms.

## [0.4.0] - Aetherion (Legacy) - 2026-10-21

### Added

- Searchable Eye Color cards, rarity sections, and percentage controls.
- Modal CRUD and random eye color creation.
- Personality cards with emojis and modal editing.
- Separate Traits navigation.
- Grouped horse traits and four mutation slots.

## [0.3.0] - Aetherion (Legacy) - 2026-10-21

### Added

- Five local JSON definition managers with complete CRUD.
- Zone/species weight synchronization.
- Cosmic and Wild spawning paths.
- Nineteen standard mutation weights, duplicate lockout, and thresholds.
- Weighted size generation and recoverable configuration transactions.

## [0.2.0] - Aetherion (Legacy) - 2026-10-20

### Added

- Catch-time naming and per-horse notes.
- Editable horse details and website text deletion/restoration.

### Changed

- Updated species spawning, profiles, and navigation.

## [0.1.0] - Aetherion (Legacy) - 2026-10-20

### Added

- Local horse collection and JSON saves.
- Editable definitions and zones.
- Themes, website text editing, profiles, and search.
- Save exports and backups.
