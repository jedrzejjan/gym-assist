// Installing and upgrading the exercise library at start-up (spec section 5, Seed; GYM-149).
// data/db/open.ts calls syncLibrary in one transaction after the migrations, every start.
import { and, asc, eq, inArray } from 'drizzle-orm';

import { foldName, planLibraryUpgrade } from '../domain/library';
import {
  exerciseAliases,
  exerciseMuscles,
  exercises,
  oneRepMaxes,
  sessionExercises,
  sessions,
} from './schema';
import type { SeedExercise } from './seed/exercises';
import { REMOVED_IN_V3, SEED_VERSION } from './seed/exercises';
import { getSetting, setSetting } from './settings';
import { type DbOrTx, newId, nowIso } from './types';

/** app_settings key: the library version this database has (missing = v1, before GYM-144). */
export const LIBRARY_VERSION = 'library.version';

/** The version that brought the 831-exercise library: only phones below it get the one-time upgrade. */
export const LIBRARY_V2 = 2;

/** The version that removed 62 rarely used exercises (GYM-156): phones on v2 delete them once. */
export const LIBRARY_V3 = 3;

/** SQLite's limit on bound variables: insert and delete in chunks so 831 rows can't hit it. */
const CHUNK = 100;

function chunks<T>(rows: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

export type SyncResult = {
  mapped: number;
  merged: number;
  dropped: number;
  inserted: number;
  sessionsDeleted: number;
  /** Library exercises removed by the v3 step (GYM-156). */
  removed: number;
};

/**
 * Brings the library up to the seed. Below the seed's version this is the one-time upgrade:
 * existing exercises are mapped onto library exercises by name or alias (ids, and so history,
 * stay); exercises with no match are deleted with their session exercises, sets and 1RMs, and a
 * session left with no exercises goes too (owner rules, GYM-149); the rest of the library is
 * inserted. At the seed's version it only adds library exercises whose names are all free, so
 * nothing the trainer made is ever touched again. A phone on v2 moving to v3 or later first
 * deletes the exercises the owner removed (`removed`), except any the trainer logged, gave a 1RM
 * or starred (GYM-156). Existing rows are never updated, so the trainer's importance, hidden and
 * favourite settings survive every update. Run it inside one transaction.
 */
export function syncLibrary(
  db: DbOrTx,
  seed: SeedExercise[],
  seedVersion: number = SEED_VERSION,
  removed: readonly string[] = REMOVED_IN_V3,
): SyncResult {
  const version = Number(getSetting(db, LIBRARY_VERSION) ?? '1');
  // The destructive upgrade belongs to v1 → v2 only: a later seed version only adds exercises,
  // so custom exercises made since v2 are never deleted (review finding, GYM-144).
  if (version < LIBRARY_V2) {
    const result = { ...upgrade(db, seed), removed: 0 };
    if (version < seedVersion) setSetting(db, LIBRARY_VERSION, String(seedVersion));
    return result;
  }
  const removedCount =
    version < LIBRARY_V3 && seedVersion >= LIBRARY_V3 ? removeUnused(db, removed) : 0;
  const result = {
    ...addNew(db, seed),
    mapped: 0,
    merged: 0,
    dropped: 0,
    sessionsDeleted: 0,
    removed: removedCount,
  };
  if (version < seedVersion) setSetting(db, LIBRARY_VERSION, String(seedVersion));
  return result;
}

/**
 * Deletes the built-in exercises with these English names that the trainer never used: not in
 * any session (drafts included), with no 1RM and not starred (GYM-156). Returns how many went.
 */
function removeUnused(db: DbOrTx, names: readonly string[]): number {
  if (names.length === 0) return 0;
  const wanted = new Set(names.map(foldName));
  const used = new Set([
    ...db
      .select({ id: sessionExercises.exerciseId })
      .from(sessionExercises)
      .all()
      .map((r) => r.id),
    ...db
      .select({ id: oneRepMaxes.exerciseId })
      .from(oneRepMaxes)
      .all()
      .map((r) => r.id),
  ]);
  const ids = db
    .select({ id: exercises.id, nameEn: exercises.nameEn })
    .from(exercises)
    .where(and(eq(exercises.isCustom, false), eq(exercises.isFavourite, false)))
    .all()
    .filter((e) => wanted.has(foldName(e.nameEn)) && !used.has(e.id))
    .map((e) => e.id);
  for (const part of chunks(ids)) db.delete(exercises).where(inArray(exercises.id, part)).run(); // muscles and aliases cascade
  return ids.length;
}

function existingWithAliases(db: DbOrTx) {
  // Built-in rows first, then by age, so the row that wins a merge doesn't depend on chance.
  const rows = db
    .select({ id: exercises.id, nameEn: exercises.nameEn })
    .from(exercises)
    .orderBy(asc(exercises.isCustom), asc(exercises.createdAt), asc(exercises.id))
    .all();
  const aliasesOf = new Map<string, string[]>();
  for (const a of db.select().from(exerciseAliases).all()) {
    aliasesOf.set(a.exerciseId, [...(aliasesOf.get(a.exerciseId) ?? []), a.alias]);
  }
  return rows.map((r) => ({ ...r, aliases: aliasesOf.get(r.id) ?? [] }));
}

function upgrade(db: DbOrTx, seed: SeedExercise[]): Omit<SyncResult, 'removed'> {
  const existing = existingWithAliases(db);
  const plan = planLibraryUpgrade(existing, seed);
  mergeExercises(db, plan.merge);
  const sessionsDeleted = dropExercises(db, plan.drop);
  const now = nowIso();

  // Every name and alias the library will hold, so an old name only becomes an alias when free.
  const used = new Set(seed.flatMap((s) => [s.nameEn, ...s.aliases]).map(foldName));
  const oldName = new Map(existing.map((e) => [e.id, e.nameEn]));

  for (const { id, seedIndex } of plan.map) {
    const s = seed[seedIndex];
    db.update(exercises)
      .set({ ...exerciseColumns(s), isCustom: false, updatedAt: now })
      .where(eq(exercises.id, id))
      .run();
    db.delete(exerciseMuscles).where(eq(exerciseMuscles.exerciseId, id)).run();
    db.delete(exerciseAliases).where(eq(exerciseAliases.exerciseId, id)).run();
    const aliases = [...s.aliases];
    const old = oldName.get(id)!.trim();
    if (!used.has(foldName(old))) {
      aliases.push(old);
      used.add(foldName(old));
    }
    insertChildren(db, [{ id, s, aliases }], now);
  }
  const inserted = insertExercises(
    db,
    plan.insert.map((i) => seed[i]),
    now,
  );
  return {
    mapped: plan.map.length,
    merged: plan.merge.length,
    dropped: plan.drop.length,
    inserted,
    sessionsDeleted,
  };
}

/** Moves the history of each merged exercise to the one it joins, then deletes it. */
function mergeExercises(db: DbOrTx, merges: { from: string; into: string }[]) {
  for (const { from, into } of merges) {
    db.update(sessionExercises)
      .set({ exerciseId: into })
      .where(eq(sessionExercises.exerciseId, from))
      .run();
    db.update(oneRepMaxes).set({ exerciseId: into }).where(eq(oneRepMaxes.exerciseId, from)).run();
    db.delete(exercises).where(eq(exercises.id, from)).run(); // muscles and aliases cascade
  }
}

/** Deletes exercises and everything that points at them; returns how many sessions it emptied. */
function dropExercises(db: DbOrTx, ids: string[]): number {
  if (ids.length === 0) return 0;
  const touched = new Set<string>();
  for (const part of chunks(ids)) {
    for (const se of db
      .select({ sessionId: sessionExercises.sessionId })
      .from(sessionExercises)
      .where(inArray(sessionExercises.exerciseId, part))
      .all()) {
      touched.add(se.sessionId);
    }
    db.delete(oneRepMaxes).where(inArray(oneRepMaxes.exerciseId, part)).run();
    db.delete(sessionExercises).where(inArray(sessionExercises.exerciseId, part)).run(); // sets cascade
    db.delete(exercises).where(inArray(exercises.id, part)).run(); // muscles and aliases cascade
  }
  if (touched.size === 0) return 0;
  // A session needs an exercise: those the deletes emptied go too (drafts included).
  const stillUsed = new Set(
    db
      .select({ sessionId: sessionExercises.sessionId })
      .from(sessionExercises)
      .where(inArray(sessionExercises.sessionId, [...touched]))
      .all()
      .map((r) => r.sessionId),
  );
  const empty = [...touched].filter((id) => !stillUsed.has(id));
  for (const part of chunks(empty)) db.delete(sessions).where(inArray(sessions.id, part)).run();
  return empty.length;
}

function addNew(db: DbOrTx, seed: SeedExercise[]): { inserted: number } {
  const taken = new Set(
    existingWithAliases(db)
      .flatMap((e) => [e.nameEn, ...e.aliases])
      .map(foldName),
  );
  const fresh: SeedExercise[] = [];
  for (const s of seed) {
    const names = [s.nameEn, ...s.aliases].map(foldName);
    if (names.some((n) => taken.has(n))) continue;
    for (const n of names) taken.add(n);
    fresh.push(s);
  }
  return { inserted: insertExercises(db, fresh, nowIso()) };
}

function exerciseColumns(s: SeedExercise) {
  return {
    nameEn: s.nameEn,
    namePl: s.namePl,
    trainingType: s.trainingType,
    pattern: s.pattern,
    subcategory: s.subcategory,
    equipment: s.equipment,
    mechanic: s.mechanic,
    level: s.level,
    unilateral: s.unilateral,
    usesBodyweight: s.usesBodyweight,
    importance: s.importance,
  };
}

function insertExercises(db: DbOrTx, seed: SeedExercise[], now: string): number {
  const rows = seed.map((s) => ({ id: newId(), s, aliases: s.aliases }));
  for (const part of chunks(rows)) {
    db.insert(exercises)
      .values(
        part.map(({ id, s }) => ({
          id,
          ...exerciseColumns(s),
          isCustom: false,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .run();
  }
  insertChildren(db, rows, now);
  return rows.length;
}

function insertChildren(
  db: DbOrTx,
  rows: { id: string; s: SeedExercise; aliases: string[] }[],
  now: string,
) {
  const muscles = rows.flatMap(({ id, s }) => [
    ...s.primaryMuscles.map((muscle) => ({
      exerciseId: id,
      muscle,
      role: 'primary' as const,
      updatedAt: now,
    })),
    ...s.secondaryMuscles.map((muscle) => ({
      exerciseId: id,
      muscle,
      role: 'secondary' as const,
      updatedAt: now,
    })),
  ]);
  for (const part of chunks(muscles)) db.insert(exerciseMuscles).values(part).run();
  const aliases = rows.flatMap(({ id, aliases: list }) =>
    list.map((alias) => ({ exerciseId: id, alias, updatedAt: now })),
  );
  for (const part of chunks(aliases)) db.insert(exerciseAliases).values(part).run();
}
