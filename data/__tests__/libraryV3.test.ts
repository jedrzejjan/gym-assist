/**
 * @jest-environment node
 */
// Library v3 (GYM-156): the owner removed 62 rarely used exercises. A phone on v2 deletes them once,
// except any the trainer has logged, given a 1RM or starred; the trainer's own exercises stay.
import { sql } from 'drizzle-orm';

import { createClient } from '../clients';
import { countExercises, listExercises, setFavourite } from '../exercises';
import { syncLibrary } from '../library';
import { setOneRepMax } from '../progress';
import { REMOVED_IN_V3, SEED_EXERCISES } from '../seed/exercises';
import { ARCHIVE_831 } from '../testing/archive831';
import { getSetting } from '../settings';
import { logSession } from '../testing/logSession';
import { createTestDb } from '../testing/testDb';
import type { Db } from '../types';

const T = '2026-11-01T10:00:00.000Z';

/** A phone on the v2 app: the 831-exercise library at library version 2. */
function v2Phone(): Db {
  const db = createTestDb();
  syncLibrary(db, ARCHIVE_831, 2, []);
  return db;
}

const idOf = (db: Db, name: string) =>
  db.get<{ id: string }>(sql`SELECT id FROM exercises WHERE name_en = ${name}`)?.id;

test('a v2 phone loses the 62 removed exercises and moves to library version 3', () => {
  const db = v2Phone();
  expect(countExercises(db)).toBe(831);

  const result = syncLibrary(db, SEED_EXERCISES);

  expect(result).toMatchObject({ removed: 62, inserted: 0, dropped: 0 });
  expect(countExercises(db)).toBe(769);
  for (const name of REMOVED_IN_V3) expect(idOf(db, name)).toBeUndefined();
  expect(idOf(db, 'Atlas Stones')).toBeDefined(); // importance 4, kept by the owner
  expect(getSetting(db, 'library.version')).toBe('3');
});

test('a removed exercise that was logged, has a 1RM or is starred stays, with its history', () => {
  const db = v2Phone();
  const anna = createClient(db, { firstName: 'Anna', weightKg: 63, weightDate: '2026-10-01' });
  const logged = idOf(db, 'Tire Flip')!;
  const withMax = idOf(db, 'Power Snatch')!;
  const starred = idOf(db, 'Yoke Walk')!;
  logSession(db, { clientId: anna, date: '2026-11-20', exerciseId: logged, sets: [[5, 100]] });
  setOneRepMax(db, anna, withMax, 60, 'manual');
  setFavourite(db, starred, true);

  expect(syncLibrary(db, SEED_EXERCISES)).toMatchObject({ removed: 59 });

  for (const id of [logged, withMax, starred]) {
    expect(db.get(sql`SELECT id FROM exercises WHERE id = ${id}`)).toBeDefined();
  }
  expect(
    db.get<{ n: number }>(
      sql`SELECT count(*) AS n FROM session_exercises WHERE exercise_id = ${logged}`,
    )!.n,
  ).toBe(1);
});

test("the trainer's own exercise with a removed name is never touched", () => {
  const db = v2Phone();
  db.run(sql`UPDATE exercises SET name_en = 'Tire Flip (old)' WHERE name_en = 'Tire Flip'`);
  db.run(
    sql`INSERT INTO exercises (id, name_en, training_type, pattern, equipment, is_custom, created_at, updated_at)
        VALUES ('mine', 'Tire Flip', 'Strength', 'KD', 'other', 1, ${T}, ${T})`,
  );

  syncLibrary(db, SEED_EXERCISES);

  expect(db.get(sql`SELECT id FROM exercises WHERE id = 'mine'`)).toBeDefined();
});

test('the removal runs once: a removed exercise added back by the trainer later stays', () => {
  const db = v2Phone();
  syncLibrary(db, SEED_EXERCISES);
  db.run(
    sql`INSERT INTO exercises (id, name_en, training_type, pattern, equipment, is_custom, created_at, updated_at)
        VALUES ('back', 'Tire Flip', 'Strength', 'KD', 'other', 1, ${T}, ${T})`,
  );

  expect(syncLibrary(db, SEED_EXERCISES)).toMatchObject({ removed: 0 });
  expect(db.get(sql`SELECT id FROM exercises WHERE id = 'back'`)).toBeDefined();
});

test('a fresh install gets the 769 exercises and none of the removed ones', () => {
  const db = createTestDb();
  syncLibrary(db, SEED_EXERCISES);
  expect(countExercises(db)).toBe(769);
  const names = new Set(listExercises(db, {}).map((e) => e.nameEn));
  for (const name of REMOVED_IN_V3) expect(names.has(name)).toBe(false);
});
