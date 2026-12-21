---
name: gallorin-release
description: Apply Gallorin release documentation rules and the mandatory personal review for pushes, pull requests, merges, tags and publication, including infrastructure-only pushes.
---

# Gallorin release

## Release documentation

- Use `Gallorin v<version>: <release name>` for named major/minor releases. Patch headings use `Gallorin v<version>` without a codename. Put summary prose below the heading. Patch workflow runs use `Release gallorin-v<version>` derived from the tag.
- CHANGELOG.md is canonical for in-game history and GitHub release notes. Group meaningful player-facing changes by feature. Minor cosmetics such as close-button styling need no separate README or changelog entry. Generate notes for the specific release from the changelog without hardcoding or copying the entire history.
- Keep prior releases separate and intact. Archive legacy milestones as 0.1.0–0.7.0 with original Aetherion labels only as historical mapping. Never rewrite old source tags or invent historical dates.

## Mandatory personal review and deployment

For **every requested push**, including infrastructure-only pushes, follow this sequence.

1. Review pending commits, excluded local data and the final proposed diff against current `origin/main`. Verify the base is current or disclose any limitation. Exclude unrelated work, reversions that cancel earlier changes and superseded behavior from release summaries.
2. Determine whether the app changes warrant a semantic version update. Check that no prior release has been skipped or folded into the new entry.
3. For app changes, prepare the version in `package.json` and `package-lock.json`, README features and banner, and current CHANGELOG.md entry. Verify full versions agree with runtime labels. The sidebar reads `package.json` automatically. Present the proposed version, included changes, exclusions and documentation for personal review. For infrastructure-only changes, present the proposed scope and exclusions.

   **Stop here.** Wait for explicit user approval before step 4 or any push. A push request or PR template never waives this checkpoint. Repeat review if the version or scope changes materially. Local preparation commits and their mandatory routine checks are allowed before review. Reserve push-specific release validation and tests for step 4.
4. After approval, run required validation and tests. Before publishing an app release, finalize the current Unreleased date using the user's local date with `node scripts/release-notes.js --finalize YYYY-MM-DD`, then run `npm run release:check`. Verify the main-menu footer and in-game sidebar header beside Home both show `Gallorin v<current package version> | Changelog` and open the same versioned history. Desktop smoke tests check the labels.
5. Commit any final preparation changes after the usual checks. Recheck the scope and push only the authorized branch.

For authorized PRs and releases, follow [docs/deployment.md](../../../docs/deployment.md) and verify the workflows in effect for the target commit. Pending local workflow edits do not change live CI.

- Avoid duplicate development-push CI runs. PR validation covers new commits on open PRs. Use manual validation when needed for branches without a PR. Require the full unit suite, release consistency checks and all required checks before merging. Never bypass or weaken repository protections, validation or approvals.
- Only tag a commit merged into `main` using `gallorin-v<major.minor.patch>` with explicit release authorization. Require installer and manifest integrity checks and packaged smoke tests in both motion modes for every release. When the tag builds the installer, require the packaged checks on the tag.
- Ask the user to review the validated installer for saves, imports, playback and updates before publication. The release environment requires zanderlx approval after validation. Never approve it on the user's behalf. Never publish a tag, GitHub release or installer without an explicit release request.
- After merge, verify local work is preserved before deleting completed task branches. GitHub automatically removes the remote branch. Unlink completed PR attachments from the Codex chat after merge or closure.
