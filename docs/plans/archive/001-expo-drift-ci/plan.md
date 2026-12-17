# 001: Stop Expo releases from breaking CI
Ticket: GYM-192 · Status: done (PR #67, c6c15f6)

## Why
`npm run doctor` (expo-doctor 1.21.6) asks Expo's servers for the newest SDK 58 versions. So CI on `main` and every PR goes red whenever Expo publishes, with no change from us. It happened five times (GYM-101, GYM-150, GYM-159, GYM-189, and the Build Android run on 2026-12-10), and each time every PR was blocked until an update PR merged.

## What
- CI runs `doctor` offline (`EXPO_OFFLINE=1`). Offline it checks our packages against the installed `expo` package's own `bundledNativeModules.json`, so new Expo releases don't turn the package version check red. The config-schema and React Native Directory checks still use the network (found by change-reviewer). Tested on 2026-12-11: online 19/20 (6 "out of date"), offline 20/20, and offline with `expo-router` faked to 58.0.20 it fails and names it.
- A weekly "Expo updates" workflow (Mondays, plus a manual run) does the online check. It goes red when Expo has new versions and blocks no PR. Updating stays a normal `npx expo install --fix` PR, done when the owner asks.
- Dependabot ignores Expo-managed packages, so they only move with `npx expo install --fix` (moved here from GYM-38).

## Definition of Done
- CI on this plan's PR is green on today's drifting versions (no Expo update in the PR).
- A wrong Expo package version still fails `doctor` in CI's offline mode, shown by one throwaway commit on the PR (red run), then reverted.
- After the merge, a manual run of "Expo updates" goes red and lists the current drift.
- The spec and engineering log describe the new setup. GYM-38 no longer lists the Dependabot item.
- The owner approved the PR (`needs-owner`: CI change) and it is merged.

## Decisions
- The offline switch is set as `env` on the CI step, not in `package.json`: npm scripts run in `cmd` on Windows, where `VAR=1 cmd` doesn't work. Local `npm run doctor` stays online and shows what's new; the CI step and the weekly workflow are the two named uses.
- `expo-doctor` stays pinned at 1.21.6 (GYM-73).
- The weekly workflow is not a required check and needs no new secrets or permissions beyond `contents: read`.
- No Expo version bump in this plan.
- doctor's React Native Directory check stays on in CI (owner, 2026-12-12: "Keep it"). Its warning about unmaintained libraries is worth the small risk; if it ever turns CI red, decide then.
- Once `main` is green, the weekly workflow fails (and GitHub emails the owner) every Monday until Expo is updated. That is the intended reminder; the owner is told when approving.

## Steps
- [x] 01 CI runs doctor offline — steps/01-ci-doctor-offline.md
      Outcome: `ci.yml` Expo check step runs with `EXPO_OFFLINE=1`. CI green on the drifting versions (run 48894208836); a throwaway old `expo-status-bar` made only that step red (run 48896266836), then reverted.
- [x] 02 Weekly "Expo updates" workflow — steps/02-weekly-expo-updates.md
      Outcome: new `.github/workflows/expo-updates.yml` (Mondays 06:00 UTC + manual), online `npm run doctor` into the run summary, fails on drift. Manual run after merge still to check.
- [x] 03 Dependabot ignores Expo-managed packages — steps/03-dependabot-ignore-expo.md
      Outcome: `.github/dependabot.yml` npm entry ignores the Expo-managed packages (11 patterns; a script showed all 20 covered, no others), plus 4 from Expo's version list (see Amendments). GitHub config check after merge still to check.
- [x] 04 Docs: spec, engineering log, GYM-38 — steps/04-docs.md
      Outcome: spec (CI table, `expo-updates.yml` section, Dependabot rule, item 18), engineering-log Decisions entry, BACKLOG entry for pinning `eas-version`; GYM-38 description updated in Jira.

## Out of scope
- Applying this week's 6 Expo updates (a normal update PR later).
- Pinning `eas-version: latest` in `build-android.yml` (backlog entry).
- The other GYM-38 items (data tests, migration test, coverage threshold).
