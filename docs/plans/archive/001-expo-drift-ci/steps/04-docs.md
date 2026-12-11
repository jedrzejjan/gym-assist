# Step 04: Docs: spec, engineering log, GYM-38
inline · consult the owner: no

Do:
- Spec `docs/superpowers/specs/2026-10-28-gym-assist-app-design.md`: in the `ci.yml` table, the Expo check row says it runs offline against the installed SDK; add a short `expo-updates.yml` section (weekly, manual, not required); under Repository settings, Dependabot ignores Expo-managed packages; in backlog item 18, mark the Dependabot bullet as done in GYM-192.
- `docs/engineering-log.md`: a Decisions entry (newest first): why CI checks offline, the weekly report, the Dependabot rule, and the test evidence.
- Jira GYM-38: remove the Dependabot bullet, add "Moved to GYM-192".
- `docs/plans/BACKLOG.md`: an entry for pinning `eas-version` in `build-android.yml`, with priority left for the owner.
Copy the pattern of: the GYM-188 entry at the top of `docs/engineering-log.md` → Decisions.
Side effects: the spec changes, already covered by `needs-owner`.
Docs to update: the files above.
Done when: `grep -n "EXPO_OFFLINE\|expo-updates" docs/superpowers/specs/2026-10-28-gym-assist-app-design.md docs/engineering-log.md` finds both files; GYM-38's description has no Dependabot bullet.
