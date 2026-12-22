---
name: gallorin-release
description: Prepare a local Gallorin candidate on ready-for-release requests and enforce owner review before pushes, PRs, installer builds and publication, including review of maintenance pushes.
---

# Gallorin release

## Release documentation

- Use `Gallorin v<version>: <release name>` for named major/minor releases. Patch headings use `Gallorin v<version>` without a codename. Put summary prose below the heading. Patch workflow runs use `Release gallorin-v<version>` derived from the tag.
- CHANGELOG.md is canonical for in-game history and GitHub release notes. Group meaningful player-facing changes by feature. Minor cosmetics such as close-button styling need no separate README or changelog entry. Generate notes for the specific release from the changelog without hardcoding or copying the entire history.
- Keep prior releases separate and intact. Archive legacy milestones as 0.1.0–0.7.0 with original Aetherion labels only as historical mapping. Never rewrite old source tags or invent historical dates.

## Mandatory personal review and deployment

On **“ready for release”**, prepare the candidate locally. Apply the same personal review to every requested push, including maintenance pushes.

1. Verify the latest published release and current `origin/main`. Inventory worktrees, commits and local edits. Select or create `dev/gallorin-<version>` in its release worktree and integrate the intended scope. Preserve unrelated work and private files. Compare both baselines and account for source-only milestones, reversions and superseded changes.
2. Choose the semantic version. Update the package and lockfile, README features and banner, and the current CHANGELOG entry. Check the desktop guide and expected installer name. Read the player-facing wording against the actual feature diff. Group the entry by feature, preserve prior releases and keep the candidate Unreleased for review. Maintenance-only work preserves the published version and player docs.
3. Before each local commit run `npm run check` and related tests. Validate the final candidate with `npm run release:check`, `npm run test:quiet` and applicable isolated, muted desktop and layout checks. Open Changelog from the main-menu footer and the sidebar beside Home. Verify both version labels and the same current entry. Use the existing Electron runtime for local review. An installer build requires explicit authorization.
4. When checks pass and docs match the candidate, say **“Gallorin vX.Y.Z is ready for your final review.”** Present the review folder, branch and exact commit, published baseline, scope and exclusions, check results, banner wording and expected installer name. Show the updated README feature wording and the exact changelog entry players will see. Report failures or stale documentation before declaring readiness. For maintenance pushes, present scope, exclusions and checks.
5. Stop for owner review before pushing or opening a PR. Push, PR, merge, tag, installer build and publication each require explicit authorization. One instruction may authorize several named actions. Repeat review if the scope, version or player-facing wording changes. When authorized to finalize the date, run `node scripts/release-notes.js --finalize YYYY-MM-DD` with the owner's local date, rerun affected checks and identify the final commit. Generate release-specific notes from that entry.

For authorized PRs and releases, follow [docs/deployment.md](../../../docs/deployment.md) and verify the workflows in effect for the target commit. Pending local workflow edits do not change live CI.

- Avoid duplicate development-push CI runs. PR validation covers new commits on open PRs. Use manual validation when needed for branches without a PR. Require the full unit suite, release consistency checks and all required checks before merging. Never bypass or weaken repository protections, validation or approvals.
- Only tag a commit merged into `main` using `gallorin-v<major.minor.patch>` with explicit release authorization. Require installer and manifest integrity checks and packaged smoke tests in both motion modes for every release. When the tag builds the installer, require the packaged checks on the tag.
- Ask the user to review the validated installer for saves, imports, playback and updates before publication. The release environment requires zanderlx approval after validation. Never approve it on the user's behalf. Never publish a tag, GitHub release or installer without an explicit release request.
- After merge, verify local work is preserved before deleting completed task branches. GitHub automatically removes the remote branch. Unlink completed PR attachments from the Codex chat after merge or closure.
