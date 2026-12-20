# Gallorin project instructions

## Project preferences

- Keep work small and reviewable. Follow explicit user direction when it changes a convention. Report unrelated issues separately and leave them untouched.
- For recommendations, brainstorming, mockups or audits, provide the requested proposal or preview and wait for approval before changing the app. Prioritize audit findings.

## Session startup and usage

- Check the current branch, recent commits, staged and unstaged changes, and untracked files. Confirm the task's release scope against the repository and the user's latest decisions. Treat old handoff notes as context and verify what remains.
- When the usage-limit tool is available, check before substantial work, at meaningful milestones and before finishing. Report remaining five-hour and weekly percentages. Never guess unavailable limits or exact future token costs.
- If the remaining allowance is too low to finish and validate another unit, finish and commit completed units first. Leave a concrete plan for the next session.

## Concurrent development

- Assume other sessions may be active. Preserve unrelated work, including staged changes. Never discard, overwrite, stage or commit another task's edits.
- Recheck for overlapping changes before committing. Stage only your files or individual hunks, inspect the exact proposed commit and preserve the rest of the index. If edits cannot be separated safely, stop and coordinate.
- Preserve commit history unless the user explicitly requests reorganization.

## Implementation and code quality

- Make customization through Developer Settings the default for every new or changed feature. Identify what would be useful to adjust and implement those settings alongside the feature without waiting for a separate request. Extend the relevant section or create a clearly named one when needed. Consider content, available options, appearance, behavior, prices, rewards, probabilities, limits and timers.
- Connect each control to the feature's actual data or behavior. Preserve existing defaults and saved choices, validate edits and provide a way to restore defaults. Verify that changing, saving, reloading and resetting a setting works in the affected feature. Report what became customizable and where to find it.
- Build HTML through `public/ui.js` helpers. Existing `TODO(html-template)` exemptions await migration. Do not add new ones.
- Before **every** commit, run `npm run lint`, `npm run format:check`, `npm run typecheck` and relevant tests. Fix the cause of failures. Never weaken a rule or skip a check to get green. Report unrelated blockers without modifying another session's work.

## Gameplay and save integrity

- Preserve player saves and backups. Keep older saves usable when adding items, progression or new systems. Test loading older data, defaults or migrations, saving and reloading with isolated fixtures.
- Verify new content through normal player interactions. Check affected systems together and cover regressions in existing paths. For example, trace a harvest from Garden to Inventory, then through selling or taming where applicable.
- For new horses, verify actual spawning through the normal spawn logic, rarity, appearance, taming and collection. A definition or forced preview alone is insufficient.
- For economy changes, check purchases, sales, balances, quantities, insufficient funds and persistence. For timers, check elapsed time, closing and reopening the game, and save restoration.

## Visual design and user experience

- Before any user-facing work, read the root [DESIGN.md](DESIGN.md), even if design was not mentioned. This includes generated views, features, navigation, dialogs, empty states, gameplay controls and desktop screens.
- Inspect a comparable rendered screen and its states first. Review the entire interaction for unnecessary clicks, scrolling, permanent controls and wasted space. Give each feature a clear visual identity consistent with Gallorin.
- Reuse existing UI helpers, components and tokens from `public/design.css`. Check `public/themes.css` before adding colors or overrides. Preserve intentional artwork and gameplay exceptions. Update DESIGN.md alongside approved, reusable design changes.
- Keep navigation simple and copy functional. Avoid extra category headings, decorative dividers and flavor text. Preserve alignment when contextual panels open or close. Keep actions and keyboard access available at every supported size. Preserve visible keyboard focus on controls when removing unwanted outlines or text selection.
- Follow DESIGN.md verification and the isolation and audio rules below. Use only Gallorin Original, the default theme, for visual checks. Select the default-only option in automated layout checks where available. Inspect minimum, compact, default, intermediate and maximized window sizes. Check relevant interaction states and resizing. Correct in-scope visual problems before presenting the result.

## Testing and verification

- Use isolated temporary directories for all automated tests and smoke data. Retain failure diagnostics. Keep automated app checks silent. Apply Electron's `mute-audio` switch and `webContents.setAudioMuted(true)` before loading any page. Never launch audible music or effects for verification.
- Start with focused tests and visual inspection for UI changes. Expand coverage for shared systems and cross-cutting changes. For local styling or layout fixes, avoid full unit runs and app walkthroughs unless shared behavior is affected or merge checks require them.
- Run local packaged smoke tests for relevant desktop or integration work or final verification. Avoid repeated installer builds and complete walkthroughs for small edits.
- Smoke tests skip the splash by default. For splash or startup reveal changes, explicitly use `--test-splash` or `scripts/desktop-smoke.ps1 -TestSplash`. Preserve the player splash.

## Commits and branches

- Make separate local commits with clear messages for distinct requested changes. Group each app release on one `dev/gallorin-<version>` branch with one PR into `main`. Route workflow-only changes through a maintenance PR when main protection requires it.
- Never push without explicit authorization. Treat pushing, opening a PR, merging, tagging and publishing as distinct actions. Only perform the steps the user authorized. A development push does not authorize a release.

## Versioning and documentation

- Use full `major.minor.patch` versions. Determine the current app version from `package.json` and verify release history against Git and [CHANGELOG.md](CHANGELOG.md). Use patch increments for small fixes. Feature releases can include fixes and start at patch 0. Avoid bumping versions per commit.
- Use `Gallorin v<version>: <release name>` for named major/minor releases. Patch headings use `Gallorin v<version>` without a codename. Put summary prose below the heading. Patch workflow runs use `Release gallorin-v<version>` derived from the tag.
- Keep [README.md](README.md) concise and desktop-first. Cover installer play and updates, first-time dependencies, `npm run desktop` for local testing, optional browser play, current features and storage. Link to CHANGELOG.md for release changes and version comparisons.
- CHANGELOG.md is canonical for in-game history and GitHub release notes. Group meaningful player-facing changes by feature. Minor cosmetics such as close-button styling need no separate README or changelog entry. Generate notes for the specific release from the changelog without hardcoding or copying the entire history.
- Keep prior releases separate and intact. Archive legacy milestones as 0.1.0–0.7.0 with original Aetherion labels only as historical mapping. Never rewrite old source tags or invent historical dates.
- Document CI, tests, protections, deployment and contributor processes in commits, PR descriptions or dedicated docs such as [docs/deployment.md](docs/deployment.md). Exclude them from app features, in-game history and release notes. Infrastructure-only work preserves the published version and release docs and warrants no release tag or installer release.

## Mandatory personal review and deployment

For **every requested push**, including infrastructure-only pushes, follow this sequence.

1. Review pending commits, excluded local data and the final proposed diff against current `origin/main`. Verify the base is current or disclose any limitation. Exclude unrelated work, reversions that cancel earlier changes and superseded behavior from release summaries.
2. Determine whether the app changes warrant a semantic version update. Check that no prior release has been skipped or folded into the new entry.
3. For app changes, prepare the version in `package.json` and `package-lock.json`, README features and banner, and current CHANGELOG.md entry. Verify full versions agree with runtime labels. The sidebar reads `package.json` automatically. Present the proposed version, included changes, exclusions and documentation for personal review. For infrastructure-only changes, present the proposed scope and exclusions.

   **Stop here.** Wait for explicit user approval before step 4 or any push. A push request or PR template never waives this checkpoint. Repeat review if the version or scope changes materially. Local preparation commits and their mandatory routine checks are allowed before review. Reserve push-specific release validation and tests for step 4.
4. After approval, run required validation and tests. Before publishing an app release, finalize the current Unreleased date using the user's local date with `node scripts/release-notes.js --finalize YYYY-MM-DD`, then run `npm run release:check`. Verify the main-menu footer and in-game sidebar header beside Home both show `Gallorin v<current package version> | Changelog` and open the same versioned history. Desktop smoke tests check the labels.
5. Commit any final preparation changes after the usual checks. Recheck the scope and push only the authorized branch.

For authorized PRs and releases, follow [docs/deployment.md](docs/deployment.md) and verify the workflows in effect for the target commit. Pending local workflow edits do not change live CI.

- Avoid duplicate development-push CI runs. PR validation covers new commits on open PRs. Use manual validation when needed for branches without a PR. Require the full unit suite, release consistency checks and all required checks before merging. Never bypass or weaken repository protections, validation or approvals.
- Only tag a commit merged into `main` using `gallorin-v<major.minor.patch>` with explicit release authorization. Require installer and manifest integrity checks and packaged smoke tests in both motion modes for every release. When the workflow promotes a main build, wait for successful validation of that exact merged commit before tagging and use only its validated installer. When the tag builds the installer, require the packaged checks on the tag.
- Ask the user to review the validated installer for saves, imports, playback and updates before publication. The release environment requires zanderlx approval after validation. Never approve it on the user's behalf. Never publish a tag, GitHub release or installer without an explicit release request.
- After merge, verify local work is preserved before deleting completed task branches. GitHub automatically removes the remote branch. Unlink completed PR attachments from the Codex chat after merge or closure.

## Completion and handoff

- Summarize changes, commits, checks and limitations. Distinguish observed behavior in the running app from automated test results and unverified paths. For visual work, report sizes and states checked in Gallorin Original.
- When work continues across sessions, record the branch, release scope, relevant decisions, completed work, unresolved issues, outstanding approvals and next steps in the handoff. Use [docs/RESUME-WORK.md](docs/RESUME-WORK.md) for durable handoffs when appropriate. Verify old notes against current work before relying on them.
