# Solo development and desktop updates

## Routine changes

Keep each change small. Run lint, formatting, type checks, unit tests and release consistency checks before committing. Review the diff and obtain owner approval before pushing. Maintenance changes keep the published app version and release history intact.

While main requires a PR, use a branch and wait for Required validation before merging. Direct pushes are optional only where branch protection permits them. Keep force pushes and branch deletion blocked. When switching worktrees, back up local notes before integrating a commit that stops tracking those paths.

Validation runs on main, PRs targeting main and manual dispatches. Development branch pushes with no PR do not start CI. Production audit findings and critical findings anywhere in the dependency tree block validation. Review the full audit output for less severe tooling issues.

Keep GitHub Dependabot alerts and security updates enabled. Routine npm and Actions update PRs are disabled. Check Electron and packaging tools manually before a release. Review compatibility, rerun tests and verify the locked runtime when changing Electron.

## Shipping an update

1. Prepare the version, lockfile, README, banner and changelog together. Review the release scope and excluded changes with the owner. Finalize the release date and run the release checks after approval.
2. Wait for validation on the exact main commit. With separate release authorization, tag that commit as `gallorin-v<major.minor.patch>`. Keep release tags protected.
3. The release workflow runs the same validation on the tag, verifies the version and ancestry, then builds the Windows installer once. It checks the installer, blockmap and update manifest and runs packaged tests with temporary saves in both motion modes.
4. Download the Gallorin-Windows artifact and check saves, imports, playback and updating. Only the owner approves the tag-only release environment. Publication rechecks the approved files and uploads them to GitHub Releases for the desktop updater.
5. If infrastructure fails, retry the failed run or dispatch Release on the same tag with that tag as input. Inspect any existing draft before retrying publication. Never move a release tag or overwrite an existing published release.

For local packaged checks run `./scripts/desktop-smoke.ps1` after packaging. Add `-TestSplash` for startup changes. Keep test data isolated and audio muted.
