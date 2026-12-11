# Plans

Open plans for Gym Assist, one row per plan. Read this first, then open only the plan you need: `NNN-short-name/plan.md`, then that plan's `steps/NN-*.md` for the step you work on.

| ID | Title | Priority | Status | Ticket | Folder |
|---|---|---|---|---|---|
| 001 | Stop Expo releases from breaking CI | High | in progress | GYM-192 | [001-expo-drift-ci](001-expo-drift-ci/plan.md) |

- **Example row:** `| 002 | Plan a session in advance | Medium | planned | GYM-55 | [002-plan-session](002-plan-session/plan.md) |`
- **Priority:** set by the owner (Highest to Lowest); Jira mirrors it.
- **Status:** planned, in progress or blocked.
- **IDs:** 3 digits (`001`, `002`, ...). The next ID is the highest one in this file and in `archive/INDEX.md`, plus 1. An ID is never reused.
- **Done plans:** after the work PR is squash-merged, the plan folder moves to `archive/` and its row to `archive/INDEX.md`. Reopening moves both back with the same ID.
- **Not planned yet:** tickets without a plan are in `BACKLOG.md`.

Older plans: `docs/superpowers/plans/`
