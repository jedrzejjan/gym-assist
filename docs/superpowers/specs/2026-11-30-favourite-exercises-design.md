# Favourite exercises (GYM-107): short design

Approved by the owner on 2026-11-30. Ticket: https://jedrosz.atlassian.net/browse/GYM-107 (its approved screen design from 2026-11-29 is the contract for labels and list order).

## Intent

During a session the trainer picks from 831 exercises. Starring the ones they use most puts them at the top of the choose lists, so they don't scroll. There is one list of favourites, the same for every client.

**What the owner cares about:** after an app update, the history and the starred exercises are still there, exactly as they were marked.

## Goals and non-goals

- **Goals:**
  - star and unstar from the choose screens;
  - starred exercises come first in the Full list, the pattern lists and search results.
- **Non-goals:**
  - the Exercise library screen;
  - favourites per client;
  - a separate Favourites screen;
  - reordering favourites by hand.
- **Anti-goal:** an update or the library sync must never clear the stars or lose history.

## Approaches

1. **A column on `exercises` (picked by the owner).** A new `is_favourite` boolean, default false, added in a new migration. The schema version goes from 2 to 3.
   - It is the most natural data model: one flag per exercise, with `updated_at` ready for a future server.
   - **Cost:** backups made before the update (schema 2) are refused on restore by the new app.
   - **Accepted by the owner:** only one person uses the app, and restoring a backup on another phone isn't a real case.
2. **A list of ids in `app_settings`.** No schema change, so old backups keep restoring. It was rejected as the less logical model.
3. **A column plus an older-backup migration first.** Rejected: it's extra work for a case the owner doesn't have.

## Decisions

- **Storage:** `exercises.is_favourite` (boolean, not null, default false) in a migration that only adds the column, so an update keeps every row and its history.
  - The library sync only inserts new exercises, so it never touches the flag.
  - Backups include the column automatically, because they export whole tables.
- **Starring:** the two choose screens (`log / choose - search` and `log / choose - pattern exercises`) get a ⋮ button at the right of each row. Tapping the row still adds the exercise to the session.
  - ⋮ opens a bottom sheet with the English and Polish names and these actions: **Add to session · View details · Add to favourites**. The last one reads **Remove from favourites** when the exercise is already starred.
  - GYM-107 builds this sheet. GYM-157 later inserts **Modify exercise** as its second action.
  - Tapping the dimmed list or Android Back closes the sheet; there's no Cancel row.
- **Toggling:** a toggle sets `updated_at` and counts as a data change, so the automatic backup runs.
- **Lists:** as the ticket describes.
  - **Full list:** a "Favourites · <pattern>" header for each pattern group, A–Z inside each group, then everything else in today's order with no header.
  - **Pattern list:** the starred exercises of the selected chip under "Favourites", then the rest.
  - **Search:** starred matches first, then the other matches.
  - **Mark:** ★ before each starred name.
  - **No favourites:** the list looks as it does today.
  - The ordering is a pure function in `domain/` with its own tests.
- **Order of work:** Penpot boards for owner review, then the plan, then the code. The pull request carries `needs-owner` because of the schema change.

## Left to the builder

- The exact file and function names.
- How the sheet is built from the existing `ui/` pieces.
- How the list headers are rendered.
