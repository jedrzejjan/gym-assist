/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core';

import { BACKUP_TABLES, exportAll, SCHEMA_VERSION } from '../backup';
import { createClient } from '../clients';
import { mutate, onWrite } from '../live';
import journal from '../migrations/meta/_journal.json';
import { setOneRepMax } from '../progress';
import * as schema from '../schema';
import { createTestDb } from '../testing/testDb';
import { seededTestDb } from '../testing/library';

test('exportAll has every schema table and the schemaVersion from the journal', () => {
  const db = seededTestDb();
  createClient(db, { firstName: 'Anna', weightKg: 63.5, weightDate: '2026-10-01' });
  const schemaTables = (Object.values(schema) as unknown[])
    .filter((v): v is SQLiteTable => v instanceof SQLiteTable)
    .map((t) => getTableConfig(t).name)
    .sort();
  expect(BACKUP_TABLES.map((t) => t.name).sort()).toEqual(schemaTables);
  // parents before children, so a restore can insert in this order
  const order = BACKUP_TABLES.map((t) => t.name);
  expect(order.indexOf('clients')).toBeLessThan(order.indexOf('sessions'));
  expect(order.indexOf('sessions')).toBeLessThan(order.indexOf('session_exercises'));
  expect(order.indexOf('session_exercises')).toBeLessThan(order.indexOf('sets'));
  expect(order.indexOf('exercises')).toBeLessThan(order.indexOf('exercise_muscles'));
  expect(order.indexOf('exercises')).toBeLessThan(order.indexOf('exercise_aliases'));

  const file = exportAll(db);
  expect(file).toMatchObject({ app: 'gym-assist', formatVersion: 1 });
  expect(SCHEMA_VERSION).toBe(journal.entries.length);
  expect(file.schemaVersion).toBe(journal.entries.length);
  expect(Object.keys(file.tables).sort()).toEqual(schemaTables);
  expect(file.tables.exercises).toHaveLength(769);
  expect(file.tables.exercise_aliases).not.toHaveLength(0);
  expect(SCHEMA_VERSION).toBe(5);
  expect(file.tables.clients).toEqual([expect.objectContaining({ firstName: 'Anna' })]);
  expect(Number.isNaN(Date.parse(file.exportedAt))).toBe(false);
});

test('exportAll keeps insertion order, so a 1RM tie stays resolved after a restore', () => {
  const db = seededTestDb();
  const anna = createClient(db, { firstName: 'Anna', weightKg: 63.5, weightDate: '2026-10-01' });
  const bench = (exportAll(db).tables.exercises as { id: string; nameEn: string }[]).find(
    (e) => e.nameEn === 'Bench Press',
  )!.id;
  const spy = jest.spyOn(Date.prototype, 'toISOString').mockReturnValue('2026-11-12T10:00:00.000Z');
  try {
    setOneRepMax(db, anna, bench, 60, 'manual');
    setOneRepMax(db, anna, bench, 61, 'manual');
  } finally {
    spy.mockRestore();
  }
  const rows = exportAll(db).tables.one_rep_maxes as { valueKg: number }[];
  expect(rows.map((r) => r.valueKg)).toEqual([60, 61]);
});

test('mutate tells onWrite listeners about each write; export is true unless said otherwise', () => {
  const db = createTestDb();
  const seen: boolean[] = [];
  const stop = onWrite((e) => seen.push(e.export));
  mutate(db, (tx) => createClient(tx, { firstName: 'A', weightKg: 60, weightDate: '2026-11-01' }));
  mutate(db, () => undefined, { export: false });
  mutate(db, () => undefined, { export: true });
  stop();
  mutate(db, () => undefined);
  expect(seen).toEqual([true, false, true]);
});

test('a failed write tells no listener', () => {
  const db = createTestDb();
  const seen: boolean[] = [];
  const stop = onWrite((e) => seen.push(e.export));
  expect(() =>
    mutate(db, () => {
      throw new Error('boom');
    }),
  ).toThrow('boom');
  stop();
  expect(seen).toEqual([]);
});

test('a backup carries is_favourite (GYM-107)', () => {
  const db = seededTestDb();
  const [first] = db.select().from(schema.exercises).all();
  db.update(schema.exercises)
    .set({ isFavourite: true })
    .where(eq(schema.exercises.id, first.id))
    .run();
  const file = exportAll(db);
  const row = (file.tables.exercises as { id: string; isFavourite: boolean }[]).find(
    (r) => r.id === first.id,
  );
  expect(row?.isFavourite).toBe(true);
});

test('a backup carries is_hidden and importance (GYM-156)', () => {
  const db = seededTestDb();
  const [first] = db.select().from(schema.exercises).all();
  db.update(schema.exercises)
    .set({ isHidden: true, importance: 4 })
    .where(eq(schema.exercises.id, first.id))
    .run();
  const file = exportAll(db);
  const row = (
    file.tables.exercises as { id: string; isHidden: boolean; importance: number }[]
  ).find((r) => r.id === first.id);
  expect(row).toMatchObject({ isHidden: true, importance: 4 });
});

test('a backup carries the exercise note (GYM-155)', () => {
  const db = seededTestDb();
  const clientId = createClient(db, {
    firstName: 'Anna',
    weightKg: 63.5,
    weightDate: '2026-10-01',
  });
  const [ex] = db.select().from(schema.exercises).all();
  const now = '2026-11-30T10:00:00.000Z';
  db.insert(schema.sessions)
    .values({
      id: 's1',
      clientId,
      date: '2026-11-30',
      status: 'finished',
      startedAt: now,
      finishedAt: now,
      updatedAt: now,
    })
    .run();
  db.insert(schema.sessionExercises)
    .values({
      id: 'se1',
      sessionId: 's1',
      exerciseId: ex.id,
      position: 1,
      note: 'narrow grip',
      updatedAt: now,
    })
    .run();
  const file = exportAll(db);
  expect(file.tables.session_exercises).toEqual([
    expect.objectContaining({ id: 'se1', note: 'narrow grip' }),
  ]);
});
