# Quest Board integration checklist

The board lives in Town. A player's save holds the current daily, weekly and monthly draws, targets, progress and claim flags. The local calendar rolls at midnight, Monday and the first of the month. Opening the game after a gap credits only the current day. A completed objective counts toward the next tier immediately. Unclaimed rewards expire with their own period.

Login and Wilds Foraging are live. One completed round with at least one match advances the daily once, after the store checks the round receipt. The daily draw always includes login. The current pools fit in five, three and three slots. The third weekly and monthly slots stay empty until more objectives are approved. Counts on the tabs cover playable quests only.

## Separate Stables work still required

Keep the following objectives disabled in `questPreviews` in [quest-rules.js](../public/quest-rules.js) until the corresponding action works end to end. Check each item in its own feature change.

- [ ] Groom 1–2 horses owned by the player in Stables.
- [ ] Pet one horse owned by the player in Stables.
- [ ] Feed 1–3 horses owned by the player in Stables. Confirm that food consumption and progress save together.
- [ ] Breed two horses in Stables. Each of the foal's nine palette colors falls between the corresponding parental colors. Add the foal to Stables immediately. Count **one successful birth** toward both the 25 weekly and 100 monthly goals, regardless of species.

## Enabling an objective

1. Validate ownership and the game action first. Decide whether multiple care actions on one horse qualify for a multi-horse goal. Reject wild, sold and missing horses. Never grant progress for opening a dialog, a failed action or a retried save.
2. Credit the objective in the same queued [store action](../src/store.js) that saves its outcome. Add a recorder in [quests.js](../src/quests.js) beside `recordForaging`, then use `advance` for each affected period.
3. Remove only the corresponding preview lock. Add the correct destination to [quest-board.js](../public/quest-board.js) and check existing saves with that notice already drawn. Review the quest target limits and hints in Developer Settings as more quests become playable.
4. Test actual gameplay, reload, claims, expired periods and higher-tier progress. Extend [quest tests](../tests/quests.test.js) and the [muted board check](../scripts/check-quests.cjs). Run the latter with `npx electron scripts/check-quests.cjs --default-only`.
