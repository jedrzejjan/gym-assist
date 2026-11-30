# Modify exercise (GYM-157) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From the ⋮ sheet on the two choose screens, the trainer opens "Modify exercise". This shows the Add exercise form pre-filled from an exercise, and "Save as new exercise" saves a changed copy as a new custom exercise (importance 1), adds it to the session and opens it. The original never changes.

**Architecture:**
- **Shared sheet:** first, the ⋮ sheet's action list and the list header (today copied into both choose screens, a GYM-107 review finding) move into presentational `ui/` components. The screens keep only their handlers.
- **Data:** `addCustomExercise` learns to save the properties the form doesn't ask for today (secondary muscles, level, mechanic), and `getExercise` returns `mechanic`.
- **Form:** `app/library/add.tsx` gets a "based on" mode, `?basedOn=<id>`, which pre-fills the form and shows the two extra fields.

**Tech Stack:** React Native, Expo SDK 58, TypeScript, expo-sqlite, Drizzle ORM, and Jest with `expo-router/testing-library`.

**Spec:** Jira GYM-157: its description (design approved 2026-11-29) and its comments of 2026-11-30 (the owner's decisions and board approval). Penpot boards: `log / choose - row menu - modify` (page "Log session"), and `library / add exercise - modify` and `- modify - name changed` (page "Other screens"). The project spec `docs/superpowers/specs/2026-10-28-gym-assist-app-design.md` section 5 (Add exercise, choose an exercise).

## Global Constraints

- **Layers:** `app/` → `data/` → `domain/`. `ui/` is presentational and imports no data. No new folders and no new libraries, so this needs no owner approval for layers.
- **No schema change:** the columns `mechanic` and `level` and the table `exercise_muscles.role` already exist.
- **Sheet actions, exact order and labels:** "Add to session", "Modify exercise", "View details", then "☆ Add to favourites" or "★ Remove from favourites".
- **Form in based-on mode:**
  - the app bar title is "New exercise", with the subtitle "Based on <original English name>" (small text under the app bar);
  - pre-filled: the English name, training type, pattern, subcategory, equipment, primary muscles, unilateral, uses body weight, and the two extra fields **"Secondary muscles"** (multi-select, "None" when empty) and **"Level"** (Beginner / Intermediate / Advanced);
  - the Polish name is empty;
  - the button reads **"Save as new exercise"** and stays disabled while the English name equals the original's (ignoring case and spaces) or the usual required fields are missing;
  - the footnote adds "the English name must differ from the original".
- **The copy:** a new id, `is_custom = 1`, importance 1, `is_favourite = 0`, and no aliases or history. Mechanic is copied silently (not shown). The original row is unchanged.
- **After saving:** the exercise is added to the session and opened, and back goes to the session page, not the choose screen.
- **The plain Add exercise screen** (Library and "New exercise") is unchanged: no Secondary or Level fields, and the button reads "Save exercise".
- **Commits:** one squash commit at merge, titled `feat(exercises): GYM-157 Modify exercise: save a changed copy as a new exercise` (under 100 characters). The PR carries `needs-owner`, because it updates the spec (CLAUDE.md's owner-approval list). There's no schema, layer or library change, and the screens follow the approved boards.

## Review Focus

1. **A secondary muscle that is also primary:** `exercise_muscles` has the primary key (exercise, muscle), so saving one muscle in both roles would crash. The Secondary options leave out the chosen primary muscles, and `addCustomExercise` drops any overlap. Covered in Task 2 (data) and Task 4 (screen).
2. **Changing the pattern in the form:** the subcategory is cleared as today, and the copy saves the new pattern. Covered by an existing test path; Task 4 checks a pattern change once.
3. **Cardio as the original** (no pattern): the form hides Pattern, and the copy saves no pattern. Covered in Task 4.
4. **A name that is an alias of another exercise:** "An exercise with this name already exists", and nothing is saved. Covered in Task 4.
5. **An unknown `basedOn` id** (e.g. deleted in between): the form opens as a plain empty "New exercise" and doesn't crash. Covered in Task 4.

---

### Task 1: Share the sheet and the list header in `ui/`

**Files:**
- Create: `ui/ExerciseSheet.tsx` and `ui/ListHeader.tsx`
- Modify: `app/session/[id]/search.tsx` and `app/session/[id]/pattern/[pattern].tsx`
- Test: `tests/app/favourites.test.tsx` (existing, must stay green)

**Interfaces:**
- Produces:
  - `ExerciseSheet({ exercise: { nameEn: string; namePl: string | null; isFavourite: boolean } | null, onAdd, onModify?, onDetails, onToggleFavourite, onClose })` wraps `BottomSheet`. Each handler closes the sheet first; `onModify` is optional until Task 4 wires it, and its action is shown only when given.
  - `ListHeader({ label })`: the small semibold slate header row from GYM-107.

- [ ] **Step 1:** Run `npx jest tests/app/favourites.test.tsx`. Expected: PASS (the baseline).
- [ ] **Step 2:** Create both components and replace the copied code in both screens (the inline action arrays and the `header` style).
- [ ] **Step 3:** Run `npx jest tests/app` and `npm run lint`. Expected: PASS, with no "Cannot access refs during render" error.
- [ ] **Step 4:** Commit `refactor(exercises): GYM-157 Share the exercise sheet between the choose screens`.

### Task 2: Save the hidden properties in `data/exercises.ts`

**Files:**
- Modify: `data/exercises.ts`
- Test: `data/__tests__/exercises.test.ts`

**Interfaces:**
- Produces:
  - `NewExercise` gets optional fields: `secondaryMuscles?: Muscle[]`, `level?: Level | null` and `mechanic?: Mechanic | null`.
  - `addCustomExercise` saves them. Secondary muscles are saved with role `'secondary'`, after the primary ones, and leave out any muscle that is also primary.
  - `ExerciseDetail` gets `mechanic: Mechanic | null`.

- [ ] **Step 1: Write the failing tests:**
  - `'addCustomExercise saves secondary muscles, level and mechanic'`: `getExercise` returns them.
  - `'a muscle given as both primary and secondary is saved once, as primary'`.
  - `'getExercise returns the mechanic'`: Lateral Raise is `'isolation'`.
- [ ] **Step 2: Run** `npx jest data/__tests__/exercises.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** it, then `npx jest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(exercises): GYM-157 Save secondary muscles, level and mechanic for a new exercise`.

### Task 3: `MultiSelect` shows "None" when empty

**Files:**
- Modify: `ui/MultiSelect.tsx`
- Test: covered in Task 4.

**Interfaces:**
- Produces: `MultiSelect` gets an optional prop `emptyText?: string`, shown as the value when nothing is chosen. The primary-muscles field keeps today's empty look, because the prop is optional.

- [ ] **Step 1:** Implement it. Run `npx tsc --noEmit` and `npx jest tests/app/add-exercise.test.tsx`. Expected: PASS.
- [ ] **Step 2:** Commit together with Task 4 (it has no behaviour of its own).

### Task 4: The based-on form and "Modify exercise" in the sheet

**Files:**
- Modify: `app/library/add.tsx`, plus the two choose screens (pass `onModify`)
- Test: `tests/app/modify-exercise.test.tsx` (new, with the `renderApp` set-up of `favourites.test.tsx` plus the `'library/add'` route)

**Interfaces:**
- Consumes: `getExercise` with `mechanic`, `addCustomExercise` with the new fields (Task 2), `ExerciseSheet.onModify` (Task 1) and `MultiSelect.emptyText` (Task 3).
- Route: `/library/add?basedOn=<id>&returnTo=session&sessionId=<sid>`.

- [ ] **Step 1: Write the failing tests:**
  - `'the sheet lists Add to session, Modify exercise, View details, Add to favourites in that order'`.
  - `'Modify exercise opens the form pre-filled, Polish name empty, with Secondary muscles and Level'`: from Lateral Raise, expect "Based on Lateral Raise", the English name "Lateral Raise", Strength, Push, Vertical, Dumbbell, Shoulders, Secondary muscles "None", Level "Beginner", and an empty Polish name.
  - `'Save as new exercise stays disabled until the English name changes'`: also try a change of letter case only.
  - `'saving creates a custom copy, importance 1, with the hidden properties, and the original is unchanged'`:
    - rename to "Lateral Raise Lean-Away" and save;
    - the new row is custom, importance 1, not favourite, mechanic 'isolation', level 'beginner', no aliases;
    - Lateral Raise still has its aliases and isn't custom.
  - `'after saving, the copy is in the session and open; back goes to the session page'`.
  - `'a name that is another exercise's alias saves nothing and says so'`.
  - `'Secondary muscles leave out the chosen primary muscles'`.
  - `'a Cardio original opens without Pattern and saves without one'`.
  - `'an unknown basedOn opens the plain empty form'`.
  - `'the plain New exercise form has no Secondary muscles or Level and reads Save exercise'`.
- [ ] **Step 2: Run** `npx jest tests/app/modify-exercise.test.tsx`. Expected: FAIL (no "Modify exercise" action).
- [ ] **Step 3: Implement:**
  - In `add.tsx`, read `basedOn` and get the original once with `getExercise`, using `useState` initialisers. When found, pre-fill the state, show the subtitle and the two fields, require the English name to differ, and pass `secondaryMuscles`, `level` and `mechanic` to `addCustomExercise`.
  - After saving with a session, call `router.dismissTo(\`/session/${sid}\`)` and then `router.push` the exercise, as the choose screens do, so back reaches the session page from either entry point.
  - In the choose screens, `onModify` pushes the route above.
- [ ] **Step 4: Run** `npx jest tests/app`, then `npx jest`, `npm run lint`, `npm run format:check` and `npm run typecheck`. Expected: all clean.
- [ ] **Step 5: Commit** `feat(exercises): GYM-157 Modify exercise from the choose screens`.

### Task 5: Docs, PR and review

**Files:**
- Modify: the spec, section 5 (choose an exercise: the 4th action; Add exercise: the based-on mode), and `docs/engineering-log.md` (the GYM-157 decisions: copy every property, the two extra fields only when modifying, the shared sheet).

- [ ] **Step 1:** Update both. Run all the checks.
- [ ] **Step 2:** Commit `docs(exercises): GYM-157 Spec and engineering log for Modify exercise`, push, and open the PR with the title above. The description has the ticket link, the changes and tests, and "Agent notes".
- [ ] **Step 3:** When CI is green, move GYM-157 to In Review and run the review subagent. Fix what it requests, then ask the owner to approve the merge (`needs-owner`).
