# Favourite exercises (GYM-107) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The trainer can star exercises from the ⋮ sheet on the two choose screens, and starred exercises are listed first, under a "Favourites" header, with a ★.

**Architecture:**
- **Data:** a new `is_favourite` column on `exercises` (migration 0002, schema version 3), and `setFavourite` in `data/exercises.ts`.
- **Ordering:** a pure function in `domain/favourites.ts` turns the already-filtered list into header rows and exercise rows.
- **Presentation:** `ui/ListRow` gets a ★ and a ⋮ button, and a new presentational `ui/BottomSheet` shows the actions.
- **Wiring:** the two screens connect the sheet to `mutate`, `router` and `setFavourite`.

**Tech Stack:** React Native, Expo SDK 58, TypeScript, expo-sqlite, Drizzle ORM and drizzle-kit, Jest with `@testing-library/react-native` and `expo-router/testing-library`.

**Spec:** `docs/superpowers/specs/2026-11-30-favourite-exercises-design.md`. The approved screen design is ticket GYM-107 together with the Penpot boards `log / choose - search - favourites`, `log / choose - pattern exercises - favourites`, `log / choose - row menu`, `log / choose - row menu - starred` and `log / choose - search - favourites match` (page "Log session").

## Global Constraints

- **Layers:** `app/` calls `data/`, and `data/` calls `domain/`. `domain/` touches no UI and no database. `ui/` is presentational: no data imports.
- **Every table keeps** UUID ids and `updated_at`. A toggle sets `updated_at`.
- **Labels, exact:**
  - "Add to session", "View details", "Add to favourites", "Remove from favourites";
  - the headers "Favourites" (pattern lists) and "Favourites · <pattern name>" (Full list and search);
  - ★ before a starred name. The favourites action shows ☆ when adding and ★ when removing.
- **Star colour:** `#F59E0B` (Penpot). Add it as `colors.star` in `ui/theme.ts`.
- **The sheet:**
  - it shows the English name (bold), the Polish name, a divider, then the 3 actions;
  - it has no Cancel row;
  - tapping the dimmed area or Android Back closes it.
- **Ordering:** favourites first, A–Z by English name inside each group. The other exercises keep the order `listExercises` returns, with no header. With no favourites in view, there's no header and the list is exactly today's.
- **Full list groups** go in `PATTERNS` order (Knee dominant, Hip dominant, Push, Pull, Core), then Cardio last (`patternName(null)`).
- **Migration:** it only adds the column (`DEFAULT false NOT NULL`). The library sync must never change the flag.
- **Commits:** one squash commit at merge, titled `feat(exercises): GYM-107 Favourite exercises: starred exercises listed first when choosing an exercise`. The PR carries `needs-owner` (schema change).

## Review Focus

1. **A starred Cardio exercise** (no pattern) in the Full list: it gets its own "Favourites · Cardio" group, last. Covered in Task 3.
2. **A long name with ⋮:** the title wraps and never runs under the ⋮ button (paddingRight). Checked on the phone; the test only checks the button exists per row.
3. **A double tap on "Add to session" in the sheet** must add once. It reuses the screen's `choosing` ref. Covered in Task 5.
4. **A search that matches a favourite only through an alias:** the favourite still comes first, with its "also: …" note. Covered in Task 3 and Task 5.
5. **Restoring a schema-2 backup** after the update shows the existing "older version" message, and nothing changes. Covered in Task 1 (`readBackup` with `currentSchema` 3).

---

### Task 1: The `is_favourite` column (migration 0002, schema 3)

**Files:**
- Modify: `data/schema.ts` (`exercises` table)
- Create: `data/migrations/0002_*.sql` and the meta snapshot (generated); modify `data/migrations/migrations.js` and `data/migrations/meta/_journal.json` (generated)
- Test: `data/__tests__/schema.test.ts` and `data/__tests__/backup.test.ts`

**Interfaces:**
- Produces: `exercises.isFavourite: boolean` (column `is_favourite`) and `SCHEMA_VERSION === 3`.

- [ ] **Step 1: Write the failing tests** in `data/__tests__/schema.test.ts`:
  - `'migration 0002 keeps every exercise and its sets, not favourite'`: use `createTestDbAt(2)`, insert an exercise (v2 columns), a finished session, a session exercise and a set, then call `migrateRest()`. Expect the row to keep its id and names, `is_favourite` to be `0`, and the set to still exist.
  - Change the existing `expect(SCHEMA_VERSION).toBe(2)` to `toBe(3)`, here and in `data/__tests__/backup.test.ts:38`.
  - In `backup.test.ts`, add `'a backup carries is_favourite'`: set one exercise's flag, call `exportAll`, and expect that row to have `isFavourite: true`.
  - In `domain/__tests__/backup.test.ts`, add `'a schema-2 backup is refused as older by schema 3'`: `readBackup(validFileWith(schemaVersion 2), 3, names)` returns `ok: false` with the "older version" message.
- [ ] **Step 2: Run** `npx jest data/__tests__/schema.test.ts data/__tests__/backup.test.ts domain/__tests__/backup.test.ts`. Expected: FAIL (no column, `SCHEMA_VERSION` is 2).
- [ ] **Step 3: Add the column.** Add `isFavourite: integer('is_favourite', { mode: 'boolean' }).notNull().default(false)` next to `isCustom`, with a comment naming GYM-107. Then run `npx drizzle-kit generate --name favourite_exercises` and check that the SQL is a single `ALTER TABLE \`exercises\` ADD \`is_favourite\` integer DEFAULT false NOT NULL;`. Then add `m0002` to `migrations.js` in the same style as `m0001`.
- [ ] **Step 4: Run** the three test files, then the full suite (`npx jest`). Expected: PASS. Fixtures and tests that hard-code schema 2 are updated in this step if the suite names them.
- [ ] **Step 5: Commit** `feat(db): GYM-107 Add the is_favourite column (schema 3)`.

### Task 2: Read and toggle favourites in `data/exercises.ts`

**Files:**
- Modify: `data/exercises.ts`
- Test: `data/__tests__/exercises.test.ts` and `data/__tests__/library.test.ts`

**Interfaces:**
- Consumes: `exercises.isFavourite` (Task 1).
- Produces:
  - `ExerciseListItem.isFavourite: boolean`, filled by `listItem`;
  - `setFavourite(db: DbOrTx, id: string, favourite: boolean): void`, which sets the flag and `updatedAt = nowIso()` and throws `Error('No exercise ' + id)` when the id doesn't exist. Call it inside one `mutate`.

- [ ] **Step 1: Write the failing tests:**
  - `'setFavourite stars and unstars an exercise and bumps updated_at'`: the flag reads back through `listExercises` (`isFavourite`), and `updated_at` changes.
  - `'setFavourite on an unknown id throws'`.
  - `'listExercises order is unchanged by favourites'`: starring an exercise doesn't move it in `listExercises`, because ordering is Task 3's job.
  - In `library.test.ts`: `'syncLibrary at v2 keeps favourites'`: star one exercise, run `syncLibrary(db, SEED_EXERCISES)` again, and the flag is still true.
- [ ] **Step 2: Run** `npx jest data/__tests__/exercises.test.ts data/__tests__/library.test.ts`. Expected: FAIL (`setFavourite` is not exported).
- [ ] **Step 3: Implement** `setFavourite` and the `isFavourite` field. `.run()` returns `changes` for the unknown-id check.
- [ ] **Step 4: Run** the two files. Expected: PASS.
- [ ] **Step 5: Commit** `feat(exercises): GYM-107 Star and unstar an exercise`.

### Task 3: Favourites-first ordering in `domain/favourites.ts`

**Files:**
- Create: `domain/favourites.ts`
- Test: `domain/__tests__/favourites.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type ChooseRow<T> = { kind: 'header'; label: string } | { kind: 'exercise'; item: T };
  export function favouritesFirst<T extends { nameEn: string; pattern: Pattern | null; isFavourite: boolean }>(
    items: readonly T[],
    mode: 'byPattern' | 'single',
  ): ChooseRow<T>[];
  ```
  - `byPattern` is for the Full list and search: one `Favourites · <patternName>` header for each pattern that has favourites.
  - `single` is for pattern lists: one `Favourites` header.
  - The non-favourites follow in input order, with no header.

- [ ] **Step 1: Write the failing tests:**
  - `'no favourites: exercise rows only, input order kept'`.
  - `'single: "Favourites" header, favourites A–Z, then the rest in input order'`.
  - `'byPattern: groups in PATTERNS order, then Cardio, A–Z inside'`: favourites given out of order (a Pull, a KD, a Cardio and two Push) come out as Knee dominant, Push (A–Z), Pull, then Cardio, each under `Favourites · <name>`.
  - `'a favourite keeps its object'`: `item` is the same object, so `matchedAlias` survives.
- [ ] **Step 2: Run** `npx jest domain/__tests__/favourites.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.** Use `PATTERNS`, `patternName` and `localeCompare(…, 'en')`.
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(exercises): GYM-107 Order favourites first`.

### Task 4: ★, ⋮ and the bottom sheet in `ui/`

**Files:**
- Modify: `ui/ListRow.tsx` and `ui/theme.ts`
- Create: `ui/BottomSheet.tsx`
- Test: covered by Task 5's screen tests. No separate ui test, matching how `Dialog` is tested today.

**Interfaces:**
- Produces:
  - `ListRow` gets two optional props:
    - `starred?: boolean`: an orange ★ before the title; the screen-reader label gets ", favourite".
    - `onMore?: () => void`: a ⋮ button on the right, at least 48×48, with `accessibilityLabel` `More for <title>`. The row gets right padding so the text never runs under it.
  - `BottomSheet({ visible, title, subtitle?, actions: { label: string; icon?: '☆' | '★'; onPress: () => void }[], onClose })`:
    - a transparent `Modal` with the scrim colour `colors.muted` at 50%;
    - pressing the scrim, or `onRequestClose` (Android Back), calls `onClose`;
    - each action is a 52-high button whose accessible name is its label without the icon.

- [ ] **Step 1:** Add `colors.star = '#F59E0B'`, then implement both components following the Penpot boards (white sheet, top corners 16, handle bar 40×4 `colors.onNavy`, name 18 semibold, Polish name small, a `colors.line` divider).
- [ ] **Step 2: Run** `npx tsc --noEmit` and `npx jest tests/app/choose-exercise.test.tsx`. Expected: PASS, with the existing screens unchanged (the new props are optional).
- [ ] **Step 3: Commit** `feat(exercises): GYM-107 Star, row menu and bottom sheet components`.

### Task 5: Wire the two choose screens

**Files:**
- Modify: `app/session/[id]/search.tsx` and `app/session/[id]/pattern/[pattern].tsx`
- Test: `tests/app/favourites.test.tsx` (new, with the same `renderApp` setup as `choose-exercise.test.tsx`, plus a `'library/[id]'` route)

**Interfaces:**
- Consumes: `setFavourite` and `ExerciseListItem.isFavourite` (Task 2), `favouritesFirst` (Task 3), `ListRow.starred/onMore` and `BottomSheet` (Task 4).

- [ ] **Step 1: Write the failing tests:**
  - `'⋮ opens the sheet with both names and 3 actions; Back closes it'`: press `More for Lateral Raise`. Expect "Lateral Raise", "Wznosy hantli bokiem", and the buttons "Add to session", "View details" and "Add to favourites". `fireEvent(modal, 'requestClose')` closes it.
  - `'Add to favourites puts the exercise first under "Favourites · Push" in the Full list'`: the header shows, the starred row comes first and is marked favourite, and the data has the flag set.
  - `'pattern list: only the selected chip's favourites, under "Favourites"'`: star Overhead Press (Vertical) and Bench Press (Horizontal). Vertical shows "Favourites" with Overhead Press first and no Bench Press. Horizontal shows Bench Press first.
  - `'search: starred matches first; no match among favourites, no header'`: "press" puts the starred Bench Press first under "Favourites · Push", while "lunge" shows no header.
  - `'Remove from favourites: header gone, list as before'`.
  - `'Add to session in the sheet adds once and opens the exercise'`: press it twice quickly, and the session has the exercise once.
  - `'View details opens the exercise's library page'`.
- [ ] **Step 2: Run** `npx jest tests/app/favourites.test.tsx`. Expected: FAIL (no "More for …" button).
- [ ] **Step 3: Implement.** In each screen:
  - keep `sheetFor: ExerciseListItem | null` state;
  - `data = favouritesFirst(exercises, 'byPattern' | 'single')`;
  - `renderItem` draws a header row (small semibold, `colors.slate`, padding 16/12) or a `ListRow` with `starred` and `onMore`;
  - the sheet's actions call `choose(id)`, `router.push(\`/library/${id}\`)`, or `mutate(db, tx => setFavourite(tx, id, !fav))`, and each closes the sheet first;
  - `keyExtractor` uses `header:<label>` or the exercise id;
  - the results count (search) counts only exercise rows.
- [ ] **Step 4: Run** `npx jest tests/app` and then `npx jest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(exercises): GYM-107 Favourites on the choose screens`.

### Task 6: Docs, PR and review

**Files:**
- Modify: `docs/superpowers/specs/2026-10-28-gym-assist-app-design.md` (data model: `is_favourite`; choose screens: ⋮ sheet and favourites) and `docs/engineering-log.md` (the GYM-107 decision: column over settings list, old backups refused, accepted by the owner)

- [ ] **Step 1:** Update both docs. Run `npx jest`, `npx tsc --noEmit` and `npx eslint .`, and all must be clean.
- [ ] **Step 2:** Commit `docs(exercises): GYM-107 Spec and engineering log for favourites`, push the branch, and open the PR with the title above. The description has the ticket link, the changes and tests, and "Agent notes". Add the `needs-owner` label.
- [ ] **Step 3:** When CI is green, move GYM-107 to In Review and run the review subagent. Fix what it requests, then ask the owner to approve the merge.
