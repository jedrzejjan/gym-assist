# Exercise notes (GYM-155) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The trainer writes a note (up to 200 characters) on an exercise while logging a session or editing a finished one. A notepad icon then marks that exercise on the session summary, where the note shows in full, and on the next session's "Last time" line, where a tap opens the note in a pop-up.

**Architecture:**
- **Data:** a new nullable `note` column on `session_exercises` (migration 0003, schema 4). The JSON backup carries it with no extra code, because `exportAll` and restore copy whole rows.
- **Domain:** a small pure function cleans the note.
- **Data layer:** `data/sessions.ts` saves the note and returns this exercise's note plus last time's note and date. `data/history.ts` returns each exercise's note for the summary.
- **UI:** two presentational `ui/` components: `NoteIcon`, drawn with Views (no icon library), and `NoteField`, a multi-line box with a counter. Two screens use them.

**Tech Stack:** React Native, Expo SDK 58, TypeScript, expo-sqlite, Drizzle ORM and drizzle-kit, and Jest with `expo-router/testing-library`.

**Spec:** Jira GYM-155: its description, the owner's decisions (comment, 2026-11-30) and the board approval (comment, 2026-11-30). Penpot boards: `log / exercise - note` and `log / exercise - last time note` (page "Log session"), and `history / session - note` (page "Other screens"). The project spec `docs/superpowers/specs/2026-10-28-gym-assist-app-design.md`: section 4 (log session), sections 5 and 6 (data model), and Stage 3 item 4.

## Global Constraints

- **Layers:** `app/` → `data/` → `domain/`. `ui/` is presentational and imports no data. No new folders and no new libraries.
- **Schema change (owner approval at PR time):** `session_exercises.note text` (nullable, no default). `SCHEMA_VERSION` becomes 4. `sets.note` stays as it is, with no UI.
- **Backups:**
  - schema-4 backups carry `note`.
  - A schema-3 backup is refused as "older" by schema 4. This is the owner's GYM-131 decision ("It will never be needed"), the same as with GYM-107.
  - **After installing this build, the owner makes a fresh backup:** the phone's own data migrates on its own, but schema-3 backup files (made before the install) will no longer restore.
- **Note rules:**
  - at most 200 characters (`NOTE_MAX = 200`);
  - saved trimmed, and blank becomes `NULL`;
  - saved on every change, like the sets.
- **The icon:**
  - shows only for a note that isn't blank;
  - is not stored per set;
  - its accessibility label is "Note".
- **Exact copy:**
  - the field label is **"Note"**, with the placeholder **"Add a note (optional)"**;
  - the counter reads **"<n> / 200"**;
  - the pop-up title is **"Note from last time"**, its message is the date as `formatDayMonthYear` ("24 Nov 2026"), then the note, then a **"Close"** button;
  - the Last time icon's accessibility label is **"Note from last time"**.
- **Developer calls, to check in review:**
  - A note change touches `updated_at` on the session exercise and the session, but **doesn't reopen a finished exercise**: writing a remark after "Finish exercise" isn't new training.
  - In a draft, a note change doesn't start the automatic export (the same as sets). In a finished session, it does (`writeOpts` already does this).
- **Commits:** one squash commit at merge, `feat(log): GYM-155 Notes on an exercise during a session, with a note icon in history` (under 100 characters). The PR carries `needs-owner` (schema, spec and CLAUDE.md change).

## Review Focus

1. **Typing fast:** each keystroke writes, and the live query re-renders the page. The text box must keep its own state (start it from the database once) so the cursor and the text don't jump. Covered in Task 3 (type several changes, the box keeps them all).
2. **Spaces only, or a note cleared:** it's saved as `NULL`, the summary shows no icon, and the next Last time shows no icon. Covered in Tasks 2 and 3.
3. **More than 200 characters, pasted:** the box stops at 200 (`maxLength`), and `cleanNote` cuts it again at the source. Covered in Task 2.
4. **Last time with sets but no note, or a note but no sets:** the icon follows the note only. The line's text doesn't change. Today `formatLastTime` reads "First time" for an earlier session with no sets too, so that rare case shows "First time" plus the icon. That's accepted as is: changing the text is out of scope. Covered in Task 2 (data) and Task 3.
5. **Editing a finished session:** Last time then looks only at earlier sessions (`before`), and so must last time's note. Covered in Task 2.

---

### Task 1: Schema 4: the `note` column

**Files:**
- Modify: `data/schema.ts` (`sessionExercises`: `note: text('note')`)
- Create (generated): `data/migrations/0003_exercise_notes.sql`, `meta/0003_snapshot.json`, plus updates to `_journal.json` and `migrations.js` (run `npx drizzle-kit generate --name exercise_notes`; the SQL must be exactly `ALTER TABLE \`session_exercises\` ADD \`note\` text;`)
- Test: `data/__tests__/schema.test.ts`, `data/__tests__/backup.test.ts`, `domain/__tests__/backup.test.ts`

- [ ] **Step 1: Write the failing tests:**
  - `'migration 0003 keeps every session exercise and its sets, with no note (GYM-155)'`: `createTestDbAt(3)` with the rows of the 0002 test, then `migrateRest()`. Expect the `se1` row with `note: null`, 1 set and `foreign_key_check` `[]`.
  - Raise `SCHEMA_VERSION` from 3 to 4 in the two existing assertions.
  - `'a backup carries the exercise note (GYM-155)'`: set a note on a session exercise; `exportAll` has it in `session_exercises`.
  - `'a schema-3 backup is refused as older by schema 4 (GYM-155)'`: `readBackup(good({ schemaVersion: 3 }), 4, TABLES)` gives the "older version … (schema 3; this app uses 4)" message.
- [ ] **Step 2: Run** `npx jest data/__tests__/schema.test.ts data/__tests__/backup.test.ts domain/__tests__/backup.test.ts`. Expected: FAIL (no migration 0003, `SCHEMA_VERSION` is 3).
- [ ] **Step 3:** Add the column and generate the migration. Check the generated SQL.
- [ ] **Step 4: Run** the same tests, then `npx jest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): GYM-155 Add the note column on session exercises (schema 4)`.

### Task 2: Save and read notes (`domain/` and `data/`)

**Files:**
- Modify: `domain/sets.ts` (or a new `domain/notes.ts` if `sets.ts` reads better without it), `data/sessions.ts`, `data/history.ts`
- Test: `domain/__tests__/notes.test.ts`, `data/__tests__/sessions.test.ts`, `data/__tests__/history.test.ts`

**Interfaces:**
- Produces:
  - `NOTE_MAX = 200` and `cleanNote(text: string): string | null`: trims, cuts to `NOTE_MAX`, and returns `null` when blank.
  - `setExerciseNote(db: DbOrTx, sessionExerciseId: string, text: string): void` saves `cleanNote(text)`, sets `updated_at` on the session exercise and the session, and leaves `finished_at` unchanged. It throws `'Session exercise not found'` for an unknown id.
  - `ExerciseScreenData` gets `note: string | null` (this exercise's) and `lastTimeNote: { note: string; date: string } | null` (from the same session `lastTimeSets` picks, with the same `before` rule).
  - `SessionSummary.exercises[]` gets `note: string | null`.
  - Approach: move `lastTimeSets`' "latest session" query into one private helper that returns `{ id, date, note }`, and use it in both places, so the sets and the note always come from the same session.

- [ ] **Step 1: Write the failing tests:**
  - `cleanNote`: `'  knee pain  '` → `'knee pain'`; `'   '` → `null`; `''` → `null`; 250 × `'a'` → 200 characters.
  - `'setExerciseNote saves the cleaned note and touches the session, not finished_at'`: finish the exercise first; after the call, `finished_at` is unchanged, and both `updated_at` values moved.
  - `'a blank note is saved as null'`.
  - `'exerciseScreenData returns the note and last time's note with its date'`: two finished sessions, the older with the note "narrow grip". The draft's data has `lastTimeNote: { note: 'narrow grip', date: <older date> }`.
  - `'last time's note comes from the same session as the sets, also when editing'`: with `before` (editing the newer finished session), the note comes from the older one.
  - `'lastTimeNote is null when last time had no note'`.
  - `'sessionSummary returns each exercise's note'` (one with a note, one `null`).
- [ ] **Step 2: Run** `npx jest domain/__tests__/notes.test.ts data/__tests__/sessions.test.ts data/__tests__/history.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** them, then `npx jest` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(log): GYM-155 Save an exercise note and read last time's note`.

### Task 3: The screens: Note box, icon, pop-up and summary

**Files:**
- Create: `ui/NoteIcon.tsx` (about 18×18: three navy bars and a slanted bar; `accessibilityLabel` from props), `ui/NoteField.tsx` (label, multi-line `TextInput` with `maxLength={NOTE_MAX}`, placeholder, counter; props `value`, `onChangeText`, `max`)
- Modify: `app/session/[id]/exercise/[seId].tsx` and `app/session/[id]/summary.tsx`
- Test: `tests/app/exercise-notes.test.tsx` (new; the set-up of `tests/app/log-sets.test.tsx` and `edit-session.test.tsx`)

**Interfaces:**
- Consumes: `setExerciseNote`, `ExerciseScreenData.note` and `.lastTimeNote`, `SessionSummary.exercises[].note` (Task 2), and `NOTE_MAX`.
- Exercise page:
  - `NoteField` goes under the sets list (board `log / exercise - note`). Its text is `useState(() => data.note ?? '')`, and each change calls `mutate(db, (tx) => setExerciseNote(tx, seId, text), writeOpts)`.
  - When `lastTimeNote` is set, the Last time line is a row with the text and a `Pressable` `NoteIcon` ("Note from last time"). It opens `Dialog` with `actions={[{ label: 'Close', … }]}`, the title, the date as the message and the note as the child.
- Summary: the name row gets a `NoteIcon` ("Note") when `note` is set, and the note in small slate text under the sets (board `history / session - note`).

- [ ] **Step 1: Write the failing tests:**
  - `'the exercise page has an empty Note box with 0 / 200'` (the placeholder "Add a note (optional)").
  - `'typing a note saves it and the counter follows'`: type "Knee pain", then "Knee pain on the last set". The database holds the last text, and the counter reads "24 / 200".
  - `'clearing the note saves nothing'`: the column is `NULL`.
  - `'last time's note: the icon opens the pop-up with the date and the note; Close shuts it'`.
  - `'no icon on Last time when last time had no note'`.
  - `'the summary shows the icon and the full note only on exercises with a note'`.
  - `'editing a finished session: the Note box shows the saved note and can change it'`.
- [ ] **Step 2: Run** `npx jest tests/app/exercise-notes.test.tsx`. Expected: FAIL (no "Note" box).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest tests/app`, then `npx jest`, `npm run lint`, `npm run format:check` and `npm run typecheck`. Expected: all clean, with no "Cannot access refs during render" lint error.
- [ ] **Step 5: Commit** `feat(log): GYM-155 Note box, note icon and last time's note`.

### Task 4: Docs, PR and review

**Files:**
- Modify:
  - **the spec:** section 4 (the Note box and last time's note), section 6 (`session_exercises.note`, schema 4), and Stage 3 item 4 ("set notes" stays backlog; exercise notes moved forward by GYM-155);
  - **CLAUDE.md:** the backlog line "extra set properties (box height, cardio, notes)" becomes "(box height, cardio, set notes)", with exercise notes noted as built;
  - **`docs/engineering-log.md`:** the GYM-155 decisions: per exercise, not per set; the note doesn't reopen a finished exercise; the icon is drawn with Views and no library; schema-3 backups are refused, so make a fresh backup before installing.

- [ ] **Step 1:** Update all three. Run all the checks.
- [ ] **Step 2:** Commit `docs(log): GYM-155 Spec, CLAUDE.md and engineering log for exercise notes`, push, and open the PR with the title above and the `needs-owner` label. The description has the ticket link, the changes and tests, and "Agent notes".
- [ ] **Step 3:** When CI is green, move GYM-155 to In Review and run the review subagent. Fix what it requests, then ask the owner to approve the merge (schema 4, spec, CLAUDE.md).
