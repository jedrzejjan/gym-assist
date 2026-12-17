# Backlog

Tickets that aren't planned yet. Open this file only when the owner asks about the backlog or a ticket is picked for planning.

An entry wins over its Jira ticket: change the entry first, then mirror the change to Jira. When a ticket is planned, its entry leaves this file and becomes a plan folder plus a row in `INDEX.md`.

## Entry format

```markdown
### GYM-<n> <ticket name>

- **Why:** the reason, in a sentence or two.
- **What:** what changes for the owner.
- **Definition of Done:** how we know it's finished.
- **Notes:** open questions, links (optional).
```

## Entries

### GYM-? Pin the EAS CLI version in the Android build

- **Why:** `build-android.yml` uses `eas-version: latest`, so a new EAS CLI release can change or break the build with no change from us, like the Expo drift fixed in GYM-192.
- **What:** pin `eas-version` to a tested version, and update it on purpose.
- **Definition of Done:** the build workflow names a fixed EAS CLI version, and a manual build still succeeds.
- **Notes:** found while planning GYM-192 (plan 001). Priority and Jira ticket: for the owner.
