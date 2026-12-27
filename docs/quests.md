# Quest Board integration checklist

The board lives in Town. A player's save holds the current daily, weekly and monthly draws, targets, progress and claim flags. The local calendar rolls at midnight, Monday and the first of the month. Opening the game after a gap credits only the current day. A completed objective counts toward the next tier immediately. Unclaimed rewards expire with their own period.

Login, Wilds Foraging, grooming, petting and feeding are live. One completed round with at least one match advances the daily once, after the store checks the round receipt. The daily draw always includes login. The current pools fit in five, three and three slots. The third weekly and monthly slots stay empty until more objectives are approved. Counts on the tabs cover playable quests only.

## Quest rewards

Each quest awards either gold or horseshoes. By default, Log In, Groom and Pet pay 8 gold each. Wilds Foraging awards an Iron Horseshoe and Feeding awards a Silver Horseshoe. Completing 15 daily quests earns a Crystal Horseshoe for the weekly objective. Completing three weekly objectives earns a Gold Horseshoe for the monthly objective. Existing targets last until the next draw.

Developer Settings → Cosmics → Supply sets the number of [horseshoes](../public/cosmic-rules.js) per claim. Set a quantity to zero to pay that period’s gold amount instead. Developer Settings → Quest Board → Rewards sets those amounts (8 daily, 100 weekly and 400 monthly by default). Changes apply to unclaimed and future quests. Bond requests give separate rewards and do not advance care quests.

## Stables integration

Keep breeding in `questPreviews` in [quest-rules.js](../public/quest-rules.js). Its weekly and monthly notices cannot earn progress or gold.

- [x] Groom 1–2 horses owned by the player in Stables.
- [x] Pet one horse owned by the player in Stables.
- [x] Feed 1–3 horses owned by the player in Stables. Food consumption and progress save together.
- [ ] Breed two horses in Stables. Each of the foal's nine palette colors falls between the corresponding parental colors. Add the foal to Stables immediately. Count **one successful birth** toward both the 25 weekly and 100 monthly goals, regardless of species.

### How care counts

The daily draw and existing locked notices initialize their credited horse IDs once. Targets respect the number of owned horses, with a minimum of one. By default, each horse can count once per objective. If distinct horses are disabled, additional rewarded actions can count up to the configured per-horse limit. Target and distinctness changes apply to the next draw. The weekly goal accepts up to 35 daily completions.

The queued store checks the horse against `state.horses` and verifies the local day and horse revision before applying [care costs and Bond XP](../src/care.js). The revision changes on success. Only a successful interaction calls `recordCare` on that same save snapshot. A partial stroke, cancelled wash or recreational pet never submits a reward. A failed write leaves the previous state intact.

For testing, enable Developer Settings in the profile. **Quest Board → Testing → Reset quests** clears progress and claims across all periods, preserves earned gold and completes Log In again. **Horse Care → Limits → Reset bonding actions** clears daily care counts and cooldowns across My Horses. It preserves Bond XP and quest progress. Each reset requires confirmation.

Run `node --test tests/care.test.js tests/quests.test.js` and `npx electron scripts/check-care.cjs --default-only` for the isolated care checks.

## Enabling an objective

1. Validate ownership and the game action first. Decide whether multiple care actions on one horse qualify for a multi-horse goal. Reject wild, sold and missing horses. Never grant progress for opening a dialog, a failed action or a retried save.
2. Credit the objective in the same queued [store action](../src/store.js) that saves its outcome. Add a recorder in [quests.js](../src/quests.js) beside `recordForaging`, then use `advance` for each affected period.
3. Remove only the corresponding preview lock. Add the correct destination to [quest-board.js](../public/quest-board.js) and check existing saves with that notice already drawn. Review the quest target limits and hints in Developer Settings as more quests become playable.
4. Test actual gameplay, reload, claims, expired periods and higher-tier progress. Extend [quest tests](../tests/quests.test.js) and the [muted board check](../scripts/check-quests.cjs). Run the latter with `npx electron scripts/check-quests.cjs --default-only`.
