# Engineering log

Important decisions, incidents and bugs during development. Each entry links to its Jira ticket (project `GYM`) and pull request. Claude adds an entry at the end of every ticket that had a decision or an incident worth remembering, newest first in each section.

- **Decision:** a choice that shapes the code or the product, with the reason and the alternative we didn't take.
- **Incident:** something that went wrong (a bug, a broken build, a wrong claim, a process slip), how it was found, the fix, and the lesson.
- **Watch:** a known risk that a later ticket must handle.

Earlier work (Stage 0, Stage 1 and Sprint 1, PRs #1–#31) is recorded in each pull request's "Agent notes".

Links: Jira `https://jedrosz.atlassian.net/browse/GYM-<n>`, GitHub `https://github.com/jedrzejjan/gym-assist/pull/<n>`.

## Decisions

### 2026-12-12: CI checks Expo versions offline; a weekly job reports new releases (GYM-192)
- **Problem:** `expo-doctor` asked Expo's servers for the newest SDK versions, so the same commit went red whenever Expo published. It blocked every PR five times (GYM-101, GYM-150, GYM-159, GYM-189, the Build Android run on 2026-12-10).
- **Decision (owner):** CI runs `doctor` with `EXPO_OFFLINE=1`, so its package version check uses the installed `expo` package's own version list and new Expo releases don't turn it red. Two other doctor checks (Expo config schema, React Native Directory) still call online services; change-reviewer caught that the first wording claimed otherwise. Tested on `main`: online 19/20 ("6 packages out of date"), offline 20/20, and offline with `expo-router` faked to 58.0.20 it fails and names it.
- **Updates:** a weekly "Expo updates" workflow (`expo-updates.yml`) runs the online check and goes red when Expo has new versions. It's not required, so it blocks nothing; updating is an `npx expo install --fix` PR when the owner asks. Dependabot ignores the Expo-managed packages and the extra ones Expo's version list sets (list in `.github/dependabot.yml`).
- **Process:** the plan (001) shipped in the work PR instead of its own `docs(plans)` PR, because a plans-only PR couldn't go green on the red `main` (found by plan-critic; owner: "Yes, one PR").

### 2026-12-07: Terraform for the GitHub repo, local and optional (GYM-28)
- **Decisions (owner):** the state is a local file, not HCP Terraform or S3 (S3 would also break the "no AWS" rule). Then a second step: no CI job and no backup copy. The setup is local and optional: the owner *can* run `apply`, but nothing depends on it. Because no CI step can see the state, the ticket's "`plan` in CI" was dropped.
- **Import blocks, kept for good:** each resource has an `import {}` block (Terraform 1.5+, `for_each` for the labels). The PR shows what gets adopted, and a lost state rebuilds itself on the next `apply`, so the state needs no backup.
- **What's described:** the repo settings, the `protect-main` ruleset (PR only, squash only, the `title` and `checks` CI checks, no force-push or delete), the 14 labels, the Actions and workflow permissions, and Dependabot alerts (off). `prevent_destroy` on the repo. No token in code: the provider uses the owner's `gh` login.
- **Done check:** `terraform plan` gives "19 to import, 0 to add, 0 to change, 0 to destroy", so GitHub doesn't change.
- **What the plan caught:** the first plan showed "1 to change" on the repo. It came from two Terraform-only fields (`archive_on_destroy`, and the bookkeeping field that comes with `vulnerability_alerts`), not from GitHub settings. `archive_on_destroy` was dropped (`prevent_destroy` already blocks a destroy), and Dependabot alerts moved to their own resource, which also removed two deprecation warnings (`has_downloads` and `vulnerability_alerts`).
- **What the review caught:** the label import loop used the same list as the labels themselves, so adding a new label would make every `plan` fail with a 404 (Terraform would try to import a label that doesn't exist yet). The import now loops over a fixed list of the 14 adopted labels; a new label goes only in the main list and gets created. The README also says a lost state rebuilds only while everything the import blocks name still exists on GitHub, and the ruleset id has a note to update it if the ruleset is ever recreated.
- **Watch:** the repo is public, but secret scanning and push protection are off. Turning them on is now a one-line change; it's the owner's call, in a separate ticket.

### 2026-12-04: Plans live in the repo, in `docs/plans/` (GYM-188)
- **Decision (owner):** plans and their steps move from Jira comments to `docs/plans/`: `INDEX.md` → `NNN-short-name/plan.md` → `steps/`, plus `history.md`, `archive/` and `BACKLOG.md`. The plan file and a BACKLOG entry win over Jira; Jira mirrors them. A new session reads the INDEX first, so "work on GYM-n" is enough.
- **Merge rules:** a planning session opens one `docs(plans)` PR, which merges on green CI without the review subagent. A plan is archived only after its work PR is merged; IDs are never reused.
- **What the review caught:** CLAUDE.md still sent new ideas only to the Jira backlog, and didn't say a new plan must be merged before the work branch. Both fixed before merge.

### 2026-12-01: A smaller library, hidden exercises and the trainer's importance (GYM-156)
- **Decisions (owner):** the owner went through the 101 importance-4 exercises on a checklist and removed 62, so the library goes from 831 to 769. The full 831 list stays in the repo, byte for byte (`data/seed/archive/exercises-831.json`), so any exercise can come back in a small update; there's no restore screen. The removed names are a committed list that `build-seed.mjs` skips, so a rebuild can't bring them back. On the phone, a one-time step (library v3) deletes them, except any that is logged, has a 1RM or is starred.
- **Hide and importance:** hidden is its own column (`is_hidden`, migration 0004, schema 5), like favourites, not importance 5. Hidden exercises leave the choose lists, the pattern counts and search; the Library shows them with "Show hidden". The library sync never updates an existing row, so hidden, importance and favourites survive updates; a test pins that down.
- **Sheet design (owner, in Penpot):** every action row got an icon, a line and, where it opens something, a ›, so the sheet reads as tappable. The crossed eye is blue in the menu and grey on hidden rows. The owner chose text signs for the icons, like the ★, so no icon library; text has no eye, so the eyes are drawn with Views, like the note icon. The three old row-menu boards were deleted at the owner's request.
- **Trade-off, as before:** schema-4 backups are refused after the update; the owner makes a fresh backup after installing.
- **What the checks caught:** `prettier --write data` reformatted the 831 archive, which must stay byte for byte; it's restored, checked against main's original file and added to `.prettierignore`. The bottom-sheet close test sometimes timed out under the full suite (the 200 ms close plus a busy runner), so its waits got a 3-second limit. A screen test expected a re-sorted row lower in the list, but the list only draws its first rows, so it now checks that the row left its old place.

### 2026-12-01: Review cleanup: names ignore extra spaces, Modify says "Back", the sheet animates (GYM-167)
- **Decisions (owner):** in Modify mode the back button reads "‹ Back", because it returns to the list the trainer came from (the Penpot boards were changed to match). `foldName` folds runs of spaces inside a name, so "Lateral  Raise" is the same name everywhere: the duplicate check, "Save as new exercise", search, the import and the library upgrade. The spec already said "ignoring case and spaces", so it didn't change.
- **Bottom sheet:** the dimmed area fades in while the sheet slides up, and both go away the same way on close (React Native's `Animated`, no new library). While it closes, the sheet keeps its last content, ignores taps and Android Back, and TalkBack no longer sees it. The scrim colour is a theme token, `colors.scrim`.
- **Modify:** adding a muscle to Primary removes it from Secondary for good. Before, the form only hid it, so it came back when the muscle left Primary.
- **What the review caught:** the CSV import had its own copy of the name folding (`foldImportName`), so it still saw "Lateral  Raise" as unknown. It now uses `foldName`, so names match the same way everywhere. The review also asked for direct tests of the sheet's open and close (reopening mid-close, Back while closing).
- **What the tests caught:** the favourites test expected the sheet to vanish the moment it closed. With the close animation it stays for 200 ms, so the test now checks that the actions are hidden at once and waits for the sheet to leave. Five new tests only pin down what already worked (from the GYM-155 and GYM-157 reviews), so they passed straight away.
- **Not checkable by tests:** how the animation looks. The owner checks it on the phone.

### 2026-11-30: A note per exercise, not per set, and it never reopens an exercise (GYM-155)
- **Decision (owner):** one note per exercise in a session (`session_exercises.note`, migration 0003, schema 4), up to 200 characters. On the summary the note shows in full under the sets, next to a notepad icon; on the next session's "Last time" line only the icon shows, and a tap opens the note in a pop-up. `sets.note` stays as it was (imported history only, no UI); set notes stay in the backlog.
- **Developer calls:** writing a note doesn't reopen a finished exercise (a remark after "Finish exercise" isn't more training), unlike a set change in a draft. Last time's note comes from the same query as the Last time sets (`latestEntry`), so the two can't come from different sessions. The icon is drawn with Views, so no icon library was added.
- **Typing and saving:** the note is saved on every change. The box keeps its own text, because the live query re-renders the page after each write and would otherwise drop a trailing space or move the cursor.
- **Trade-off, as with GYM-107:** schema-3 backups are refused after the update (GYM-131 was closed "never needed"). The owner makes a fresh backup after installing.
- **What the checks caught:** the library tests write sessions into an old-schema test phone through a Drizzle helper. Drizzle now named the new `note` column there, so `data/testing/logSession.ts` writes that row in plain SQL. A Penpot slip while drawing: the first icon landed inside the `clients / list` app bar (a kit component copy), where it could only be hidden, not deleted.

### 2026-11-30: Modify exercise copies everything, and the sheet is shared (GYM-157)
- **Decision (owner):** a modified copy takes all the original's properties, including the ones the form never asked for. So the form, only when modifying, shows Secondary muscles and Level, and the mechanic is copied silently. The plain Add exercise form is unchanged.
- **Shared sheet:** the GYM-107 review found the sheet's actions copied into both choose screens. Before adding "Modify exercise", they moved into `ui/ExerciseSheet`, so the two screens can't drift apart.
- **Data guard:** `exercise_muscles` is keyed by exercise and muscle, so a muscle in both roles would crash the save. The form doesn't offer primary muscles as secondary, and `addCustomExercise` drops any overlap.
- **Navigation:** after saving with a session, the form goes back to the session page and then opens the exercise (`dismissTo` + `push`, as the choose screens do), so Back works from either entry point.

### 2026-11-30: Favourites are a column, and older backups stay refused (GYM-107)
- **Decision (owner):** a starred exercise is `exercises.is_favourite`, added by migration 0002 (schema 3). The migration only adds the column, so an update keeps every row and its history; `syncLibrary` never touches the flag; backups carry it because they export whole tables.
- **Trade-off accepted by the owner:** backups made before the update (schema 2) are refused on restore, because restoring older schemas (GYM-131) was never built. Rejected: a list of ids in `app_settings` (no schema change, but a less natural model) and building older-backup restore first.
- **How it was built:** the design, Penpot boards and plan came from a side session; this session built it inline from the plan, with one reviewer at the end. The ordering is a pure function (`domain/favourites.ts`); the ⋮ sheet (`ui/BottomSheet.tsx`) is shared with GYM-157, which adds "Modify exercise".
- **What the checks caught:** the React compiler lint rejected a helper called during render that built closures touching a ref ("Cannot access refs during render"); the sheet's actions became a plain array.

### 2026-11-29: New tickets are made with the owner through a skill (GYM-160)
- **Decision (owner):** `.claude/skills/create-ticket` runs ticket creation as an interview. The steps:
  - clickable questions, and the owner's own thoughts after every round and sketch;
  - a sketch for anything with a screen;
  - the owner picks the priority, never pre-selected;
  - images are attached or described in words;
  - the full draft is shown for approval before anything is written to Jira.
- **Why:** the owner's ideas arrive as one line. GYM-157 showed that a short interview plus a sketch turns them into a ticket the owner recognises as theirs.
- **Tested:** a dry run on a made-up idea (nothing written to Jira) and the live redesign of GYM-107. The owner's feedback from the second test, "ask for my own thoughts", is now a step.

### 2026-11-29: Errors show an error screen instead of closing the app (GYM-158)
- **What:** the owner reported that the app sometimes closes when opening a client. Reading the code found no cause. A release build closes on any uncaught JavaScript error and leaves no trace on the phone.
- **Decision (owner):** catch the error first. The root layout exports Expo Router's `ErrorBoundary` (errors while drawing a screen), and `ui/fatalError.ts` replaces React Native's global handler for fatal errors (buttons, timers; unhandled promise rejections aren't fatal in React Native). Both show `ui/AppError.tsx` with the error and the first stack lines, and a "Try again" button.
- **Also:** the client row now has the double-tap guard the Profile tab already had. It's the one timing-dependent path found, but not a proven cause.
- **Lesson:** a product needs a way to see its own errors. Crash reporting (e.g. Sentry) means network calls and a new library, so it waits for the server decision.

### 2026-11-24: The library upgrade runs in app code, once, keyed by a version (GYM-144, GYM-149)
- **Decision (owner-approved plan):** migration 0001 changes the schema only. A JS step, `syncLibrary` (`data/library.ts`), runs at every start in one transaction. Below `library.version = 2` it maps the old exercises onto the 831-exercise library by name or alias (ids and history stay), deletes the unmatched ones with their history and emptied sessions, and inserts the rest. At version 2 it only adds exercises whose names are all free.
- **Why:** matching by aliases with Polish case folding needs JS, not SQL. The version key makes the destructive part happen exactly once, so a custom exercise added after the upgrade is never deleted on a later start.
- **Alternative not taken:** data changes inside the SQL migration (no alias or case-folding logic in SQLite), or re-running the mapping at every start (it would delete new custom exercises).

### 2026-11-24: Only primary muscles count for Recovery; the golden test is retired (GYM-149)
- **Decision (owner, 2026-11-23):** the Muscles view counts an exercise's primary muscles only (a bench press refreshes chest, not triceps), and the Patterns view shows the 5 patterns.
- **Consequence:** `legacy/gym_tracker.py` knows the old 9 patterns and counts every muscle, so the golden-file test against it (GYM-23) can no longer agree; it was removed with its fixtures. The recovery thresholds keep their unit tests, and the new rules have explicit tests. **Owner decision (2026-11-24):** the Python tool is no longer a reference point at all ("all we needed from it is retrieved; we move forward without it"), so the planned Sprint 2 phone check against `gym_tracker.py status` is dropped too.

### 2026-11-24: The hidden `category` column is dropped (GYM-144, reverses GYM-99's "hidden, not dropped")
- **Decision (owner-approved plan):** with 5 patterns the category equalled the pattern, so it carried no information.

### 2026-11-14: "Estimate all 1RMs" keeps the 1RMs set by hand (GYM-134)
- **Decision (owner, after the phone review):**
  - One button estimates every exercise.
  - A missing 1RM is set, and an estimated one is refreshed from the best set.
  - A manual one is kept.
  - An estimated 1RM that already equals the estimate is not written again.
- **Why:** a 1RM typed by hand is the trainer's judgement (for example from a real max test), so a bulk action must not overwrite it. Skipping equal values makes the action idempotent: a second tap changes nothing and adds no rows.
- **How:**
  - `planEstimateAll` in `domain/progress.ts` is the pure rule, and the screen uses it for the dialog text and the disabled state.
  - `estimateAll` in `data/progress.ts` reads the list again inside the write, so it acts on the data as it is then.
  - It is one `mutate`: all or nothing, one automatic export.

### 2026-11-14: Profile gets a kebab menu, and "Start session" moves back to it (GYM-133, plan decision 2 changed)
- **Decision (owner, after the phone review):**
  - "Start session" is the only button at the bottom of Profile; History has none.
  - Edit profile, Weight history and Archive client are in a kebab menu (⋮) at the top right.
  - The profile shows the age in years, without the date of birth.
- **Why:** the owner found "Archive client" and "Weight history" too prominent for actions used rarely, and starting a session from Profile more natural. This is progressive disclosure: the main action stays visible, rare or risky ones are one tap away.
- **How:** `ui/Menu.tsx` is a reusable menu, opened through `AppBar`'s new `menu` prop. It closes on an item, a tap outside it and the Android back button. The draft dialog moved with "Start session", code and all.
- **Lesson:** the Penpot design was approved, but using the app on the phone changed the owner's mind within a day. Testing a real build early is cheaper than redesigning later.

### 2026-11-13: Restore makes a safety copy and accepts only the same schema (GYM-103, PR #43, plan decision 8)
- **Decision:**
  - Before replacing anything, restore writes `gym-assist-before-restore.json`, unless there is no folder or no clients. If that write fails, nothing is restored.
  - The replace is one `mutate(..., { export: false })`: all or nothing, and today's backup isn't overwritten.
  - This phone's `backup.*` settings are kept.
  - Only a backup with the same `schemaVersion` is accepted.
- **Why:** restoring the wrong file is the most likely mistake, and it should be undoable. Accepting an older schema without a migration step could load rows the current tables don't fit.
- **Follow-up:** GYM-131 (restore older backups) is needed before the next schema change.

### 2026-11-13: The CSV import is all or nothing, and never doubles history (GYM-25, PR #42, plan decision 9)
- **Decision:** every row is checked before any write.
  - Unknown exercise names are all listed at once, so the trainer fixes them in one go.
  - The write is one `mutate`.
  - It refuses dates "Me" already has, rather than merging.
  - Without a "Me", Create my profile opens first, then the import continues.
  - Imported sessions get a finish time (noon UTC on their date), so "Last time" handles them like any other (GYM-25 watch item).
- **Why:** a half-imported or doubled history is worse than a refused file. The trainer can always fix the CSV and retry.
- **Alternative not taken:** merging or skipping taken dates. That's hard to explain, and it quietly hides a mistake.

### 2026-11-13: The automatic export fails safe (GYM-26, PR #40)
- **Decision:** `mutate` takes `{ export?: boolean }`, true unless the caller says otherwise. Only writes that change no finished data pass `false`: a draft, choosing the folder, saving the backup status.
- **Why:** a forgotten flag then costs one extra export, never a missing backup.
- **Guards:**
  - it never exports a database with no clients, so a fresh install can't overwrite a real backup with an empty one;
  - writes that arrive during an export give one more export, not one each;
  - saving the export's own status can't start another export.
- **Also:**
  - today's file is deleted and created again, rather than overwritten, because Android document providers don't always truncate a file;
  - rows are exported in `rowid` order for GYM-103.

### 2026-11-13: Ties on the stored 1RM go to the row saved last (GYM-24, PR #38)
- **Decision:** the current 1RM is the newest `one_rep_maxes` row by `created_at`. When two rows have the same timestamp, the one inserted last wins, using SQLite's `rowid` as the second sort key.
- **Why:** timestamps aren't unique, so sorting on them alone gives a random winner on a tie (see the incident below).
- **Alternative not taken:** a sequence column. It would need a schema change for a case only fast machines hit.
- **Follow-up:** Restore must keep this order (GYM-103).

### 2026-11-13: A bodyweight 1RM is the total load (GYM-24, PR #38, plan decision 6)
- **Decision:** for exercises like pull-ups, the stored 1RM, the best set and the e1RM all use body weight plus the added load. The body weight is the one on the session date; for the "BW + x" label it's the latest one.
- **Why:** "BW + 10 kg" means something different for a 60 kg and a 90 kg client. The total load is what the muscles moved.
- **Alternative not taken:** the Python tool ranks such sets by the added load only. This is a known, intended difference from the tool.

### 2026-11-13: Golden-file test against the Python tool (GYM-23, PR #37)
- **Decision:** `tests/golden/make_recovery_golden.py` runs the real `build_recovery` from `legacy/gym_tracker.py` on a made-up sample and saves its output as JSON. A Jest test checks that `domain/recovery.ts` gives the same days and status for every pattern and muscle.
- **Why:** it proves the port matches the old tool, instead of trusting a re-reading of the code. Anonymised fixtures keep personal data out of git.

### 2026-11-13: A finished session is edited with the same screens (GYM-102, PR #36, plan decision 4)
- **Decision:** the session, reorder and exercise pages get an edit mode, instead of separate edit screens.
  - A set change doesn't reopen an exercise in a finished session.
  - Reorder stays available with one exercise left, so "delete last exercise" can happen.
  - "Last time" uses a point-in-time query, so it never shows the edited session or a later one.
- **Why:** one set of screens to build, test and keep consistent.
- **Cost:** the pages branch on `session.status`.

### 2026-11-13: History in one aggregate query (GYM-22, PR #35)
- **Decision:** `listHistory` gets each session with its exercise and set counts in one `LEFT JOIN … GROUP BY` query.
- **Why:** it avoids the N+1 query problem, which would cost one extra query per session. The owner asked whether loading the whole history would be slow (owner, in chat).

### 2026-11-13: Client tabs switch with `router.replace` (GYM-22, PR #35, plan decision 2)
- **Decision:** Profile | History | Recovery | Progress replace each other in the navigation stack, so "‹ Clients" always goes back in one tap. "Start session" moved to the History tab.
- **Why:** pushing a screen per tab would pile up the stack, and back would walk through every tab visited.

### 2026-11-13: Category is hidden, not dropped (GYM-99, PR #34)
- **Decision:** the `exercises.category` column, the seed values and `CATEGORIES` stay; no screen shows or asks for it. Add exercise derives it from the pattern (`categoryForPattern`), because the column is NOT NULL.
- **Why:** the owner may reuse it for equipment categories (GYM-109). Hiding can be undone; dropping data can't.
- **History:** the first version dropped the column with a migration, and the owner reversed that (see the incident below).

### 2026-11-12: Oversized stories split by user value (PR #32)
- **Decision:**
  - GYM-22 lost "edit a finished session", which became GYM-102.
  - GYM-26 lost "restore from backup", which became GYM-103.
- **Why:** one story, one reviewable PR. The split is by what the user can do, not by technical layer.

## Incidents and bugs

### 2026-12-04: CI red again after Expo patch releases (GYM-189, blocked GYM-188)
- **What:** `npm run doctor` failed on `main` and PR #64 after Expo released `expo` 58.1.1, `expo-router` 58.0.34 and `expo-file-system` 58.0.16. The fourth time this drift has blocked every PR.
- **Fix:** `npx expo install --fix` in its own PR (#65), merged first; #64 was rebased on it. The lockfile also moved `@expo/metro` to 58.1.0, so a Metro bundle on the phone is worth checking before the next EAS build.
- **Still open:** GYM-38 (make `expo-doctor` advisory) and GYM-43 (Expo upgrade routine).

### 2026-11-29: CI red again after Expo upstream releases (GYM-159, after GYM-101 and GYM-150)
- **What:** `npm run doctor` failed on PR #53 because Expo released `expo` 58.1.0 and five patch versions. Nothing in our code changed. It's the third time this kind of drift has blocked every PR.
- **Fix:** `npx expo install --fix` in its own PR, merged before the PR it blocked (owner: "fix the CI first").
- **Open question for the owner:** make `expo-doctor` advisory in CI (GYM-38), so drift is reported without blocking.

### 2026-11-24: drizzle-kit wrote a migration that would have failed on every phone (GYM-144)
- **What happened:** `drizzle-kit generate` needs a terminal to ask "is this a rename?" when a column is dropped and others are added, so the migration was generated in two passes and merged. The generated table rebuild then copied the *new* columns from the old table (`INSERT … SELECT "subcategory", "equipment" … FROM exercises`), and it quoted the `lower("name_en")` index expression as a column name. Both would have failed on an updated phone.
- **How it was caught:** the test "migration 0001 keeps a v1 exercise, its id and its sets", which migrates a real version-1 database (`createTestDbAt(1)`), and every `createTestDb()`.
- **Fix:** the SQL was corrected by hand (copy only the old columns; unquoted expression), and a fresh `drizzle-kit generate` confirmed "No schema changes", so the snapshot matches the schema.
- **Lesson:** generated migrations are code: read them, and test them on a database in the old state, not only on a fresh one.

### 2026-11-24: Test expectations came from a superseded mapping (GYM-149)
- **What happened:** the plan said "Bench press" becomes "Barbell Bench Press - Medium Grip", taken from the GYM-144 mapping table that the owner's library replaced. The owner's library names it "Bench Press".
- **Caught by:** the first upgrade test run. The test now asserts the real seed, which is the source of truth.
- **Lesson:** when a ticket says a file is the source of truth, take test values from the file, not from earlier comments.

### 2026-11-24: A bulk test rename made a helper call itself (GYM-149)
- **What happened:** a scripted change renamed lookups to a new `exerciseId()` helper; in two files a local variable of the same name shadowed it (`const exerciseId = (n) => exerciseId(db, n)`), an endless recursion.
- **Caught by:** reading the diff before running the app tests. Fixed with an import alias.
- **Lesson:** after a scripted rename, grep for the new name being defined locally.

### Watch: the legacy CSV still names the removed hip flexor (GYM-149)
- The owner's real `sessions.csv` has rows for "Hip flexor variation with locked leg", which the library no longer has, so importing that file again would be refused. The import is one-time and already done; GYM-145 converts the backup instead.

### 2026-11-14: A 0 kg set would have blocked "Estimate all 1RMs" (GYM-134, caught in review)
- **What the review found:** sets of 0 kg × reps are allowed (jumps, band drills), so their estimate is 0 kg. `setOneRepMax` refuses a 1RM of 0, and because "Estimate all" is one transaction, that one refusal rolled back every other exercise. The owner's real history has three such exercises, so the feature would never have worked after the import.
- **Fix:** the plan skips an estimate that rounds to 0 kg, and the per-exercise Estimate is disabled for it (the same throw existed there since GYM-24).
- **Lesson:** all-or-nothing writes make one bad row fail everything. Filter what can't be stored before the write, and test with edge values that real data contains, not only typical ones.

### 2026-11-14: An un-awaited unmount broke the tests after it (GYM-134)
- **What happened:** `tests/app/progress.test.tsx` had a test that called `unmount()` without `await`. It was the last test in the file, so the "overlapping act() calls" warning it caused hid nothing. When new tests were added after it, they failed to render, although they passed on their own.
- **Fix:** `await unmount();`. No other test had the pattern.
- **Lesson:** this is the same class of bug as the GYM-103 restore test: an async step left running leaks into the next test. A test that passes alone but fails in the file points to shared state or unfinished async work, not to the test itself.

### 2026-11-13: A wrong ticket reference, and an async test that broke the tests after it (GYM-103, PR #43)
- **Wrong reference:** GYM-103's description said older backups were covered by GYM-100. GYM-100 is actually "One draft session per client". Checking the ticket before relying on it caught this. The real backlog ticket, GYM-131, was created and the description corrected.
- **Async test:** one screen test rendered a second Settings screen while the first restore's async work was still running. React reported "overlapping act() calls", and the tests after it failed. Each case is now its own test and waits for the restore to finish.
- **Lesson:** open a ticket before citing it. In UI tests, wait for the end of an async flow, not just for one of its effects.

### 2026-11-13: Docs edited by script lost their `\r\n` text (GYM-25, PR #42)
- **What:** the edit scripts ran through two layers of escaping: a shell heredoc, then a Python string or a `re.sub` replacement. Both treat a backslash specially, so the text `\r\n` in the spec, this log and a test comment became a real line break.
- **Found by:** the review subagent ("REQUEST_CHANGES: docs only").
- **Fix:** a script that builds backslashes with `chr(92)` and passes a function, not a string, to `re.sub`. A sweep confirmed no other changed file has a stray carriage return.
- **Lesson:** when text contains backslashes, avoid stacked escaping, and read the result back before committing.

### 2026-11-13: A test passed by luck, and git would have rewritten the fixture (GYM-25, PR #42)
- **The test:** the recovery golden test read the sample CSV with a naive `split(',')`. When the sample gained a BOM, `\r\n` and a quoted note with a comma, the test still passed. `trim()` happens to remove the BOM, and the broken columns were ones it never read. It now uses `parseCsv`.
- **The fixture:** the repo's `.gitattributes` (`* text=auto eol=lf`) would have turned the fixture's `\r\n` into `\n` on commit, quietly removing the case the import test exists for. A narrow `-text` rule keeps that one file byte-for-byte.
- **Lesson:** check that a test fails for the right reason, and check what git does to binary-ish test data.

### 2026-11-13: PR title without a Jira key (GYM-122, PR #39)
- **What:** this log's first PR title had no `GYM-<n>` key, and the `title` check (commitlint with the Jira plugin) failed.
- **Fix:** ticket GYM-122 was created and the PR renamed.
- **Lesson:** every change, docs included, starts from a Jira ticket. That's also what the squash-commit rule enforces.

### 2026-11-13: Spec-changing PRs opened without `needs-owner` (PR #37, PR #38)
- **What:** CLAUDE.md requires owner approval for PRs that change the spec. PRs #37 and #38 edited the spec but were opened without the label. The #38 reviewer caught it.
- **Impact:** none in the end. The owner approved both merges (owner, in chat).
- **Lesson:** before opening a PR, check its diff against the owner-approval list, not only the plan's labels.

### 2026-11-13: Two 1RMs with the same timestamp, so the "current" one was random (GYM-24, PR #38)
- **Found by:** CI. The fast GitHub runner saved two 1RMs in the same millisecond, so the test got the wrong current 1RM. The slower local Windows run passed.
- **Fix:** a `rowid` tie-break, plus a test that freezes the clock to force the tie. The test was checked to fail without the fix.
- **Lesson:** never sort on a non-unique timestamp alone. Timing-dependent tests are flaky tests in disguise.

### 2026-11-13: Merge blocked by the permission check (PR #37)
- **What:** Claude Code's auto-mode permission check refused a merge that had no explicit owner approval in chat (recorded in chat only).
- **Fix:** the owner approved in chat.
- **Note:** the owner asked for approvals to come as clickable buttons.

### 2026-11-13: `FlatList` hid rows in a test (GYM-23, PR #37)
- **What:** the Recovery list rendered only the first 10 of 12 muscles, because `FlatList` virtualizes. The "12 never logged" test failed.
- **Fix:** a plain list, since there are never more than 12 rows. Virtualization is for long lists.

### 2026-11-13: The dialog's `alert` role can't be found in tests (GYM-22, PR #35)
- **What:** the React Native `Modal` doesn't expose `accessibilityRole="alert"` to Testing Library queries.
- **Fix:** tests find dialogs by their text and buttons, as the other dialog tests already did.

### 2026-11-13: The owner reversed "drop the Category column" after it was built (GYM-99, PR #34)
- **What:** migration `0001` dropping the column was written, tested and reviewed. Then the owner decided to keep the column and only hide it.
- **Fix:** the branch was reset to `main` and redone as a UI-only change, so the squash commit has no migration. Sub-task GYM-104 was moved to Done with a comment saying it wasn't needed.
- **Lesson:** for removing data, offer the reversible option (hide) first.

### 2026-11-13: CI red on every branch after Expo patch releases (GYM-101, PR #33)
- **What:** `expo-doctor` failed because Expo released `expo` 58.0.25 and `expo-sqlite` 58.0.17 upstream. Nothing in our code changed. This is dependency drift.
- **Fix:** `npx expo install --fix` in its own small PR before the Sprint 2 plan could merge.
- **Lesson:** pinned versions and a doctor check in CI catch drift early. An "Expo SDK upgrade routine" is on the backlog (GYM-43).

### 2026-11-12: Two wrong claims in planning, corrected on Jira (GYM-22, GYM-99)
- **GYM-22:** Claude said the profile needed a new "Workout history" entry, but the board already had a History tab.
- **GYM-99:** Claude said dropping a column needs a table rebuild in SQLite. SQLite 3.35+ supports `DROP COLUMN` for a column with no index.
- **Fix:** both were corrected in Jira comments and the PR description.
- **Lesson:** check the board and the database docs before stating them as facts.

## Watch list

- **GYM-26 (PR #40 review, small risks):**
  - **Picker errors:** `pickFolder` treats any picker error as a cancel, so a real failure is silent.
  - **Export now vs auto-export:** they aren't queued together, so if both run at the same moment they could leave a "(1)" copy.
  - **Timing gap:** a write made in the tiny gap after an export's last check would be missed until the next write. Nothing triggers this today.
  - **Fresh install:** on a fresh install, creating "Me" before restoring would overwrite today's backup, so Task 10 restores first.
- **Task 10 (phone):** file names from expo-file-system 58 come from the URI. `baseName` strips "primary:" and decodes the name, and the phone check confirms the folder name, and that a second export on one day leaves no "(1)" copy.
- **GYM-103 (Restore):** re-insert `one_rep_maxes` in `(created_at, rowid)` order, so the last 1RM saved stays current after a round trip.
- **GYM-119 (backlog):** a session dated after today would show "-1 days ago" on Recovery. Clamp the value, or have `startSession` refuse a future date. The same ticket makes the golden script write LF line endings.
