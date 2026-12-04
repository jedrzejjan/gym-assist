// Database tables: spec section 6. Dates are 'YYYY-MM-DD'; timestamps are ISO strings.
import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const clients = sqliteTable(
  'clients',
  {
    id: text('id').primaryKey(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    gender: text('gender', { enum: ['female', 'male', 'other', 'prefer_not_to_say'] }),
    dateOfBirth: text('date_of_birth'),
    heightCm: real('height_cm'),
    isSelf: integer('is_self', { mode: 'boolean' }).notNull().default(false),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    archivedAt: text('archived_at'),
  },
  (t) => [
    // At most one "Me".
    uniqueIndex('clients_one_self')
      .on(t.isSelf)
      .where(sql`${t.isSelf} = 1`),
  ],
);

export const measurements = sqliteTable(
  'measurements',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    type: text('type').notNull(),
    value: real('value').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('measurements_client_type_date').on(t.clientId, t.type, t.date)],
);

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    nameEn: text('name_en').notNull(),
    namePl: text('name_pl'),
    trainingType: text('training_type').notNull(),
    // null for cardio (GYM-149). Codes and display names: domain/catalogue.ts.
    pattern: text('pattern'),
    subcategory: text('subcategory'),
    // One per exercise (GYM-144). The default only fills rows that existed before migration 0001;
    // syncLibrary then sets the real value or drops the row.
    equipment: text('equipment').notNull().default('other'),
    // Stored, not shown or asked (GYM-149 screen review).
    mechanic: text('mechanic'),
    level: text('level'),
    unilateral: integer('unilateral', { mode: 'boolean' }).notNull().default(false),
    usesBodyweight: integer('uses_bodyweight', { mode: 'boolean' }).notNull().default(false),
    // 1 = most common, listed first; 4 = really uncommon. The trainer's own exercises get 1.
    importance: integer('importance').notNull().default(1),
    isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
    // Starred by the trainer, listed first when choosing an exercise (GYM-107). The library sync
    // never changes it.
    isFavourite: integer('is_favourite', { mode: 'boolean' }).notNull().default(false),
    // Hidden by the trainer: left out of the choose lists and the Library unless "Show hidden" is
    // on; history and progress keep it (GYM-156). The library sync never changes it.
    isHidden: integer('is_hidden', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    // "Dips" and "dips" are the same exercise (the CSV import matches by name). SQLite's
    // lower() folds ASCII only and keeps spaces, so data/exercises.ts trims names and checks
    // duplicates in JS too; this index is the backstop.
    uniqueIndex('exercises_name_en_nocase').on(sql`lower(${t.nameEn})`),
  ],
);

export const exerciseMuscles = sqliteTable(
  'exercise_muscles',
  {
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    muscle: text('muscle').notNull(),
    // Only primary muscles count for Recovery (GYM-149).
    role: text('role', { enum: ['primary', 'secondary'] })
      .notNull()
      .default('primary'),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.muscle] })],
);

/** Other names of an exercise (the old app names among them), searched like the real ones. */
export const exerciseAliases = sqliteTable(
  'exercise_aliases',
  {
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    alias: text('alias').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.exerciseId, t.alias] }),
    // Backstop only: data/exercises.ts checks names and aliases together in JS (Polish letters).
    uniqueIndex('exercise_aliases_alias_nocase').on(sql`lower(${t.alias})`),
  ],
);

export const oneRepMaxes = sqliteTable(
  'one_rep_maxes',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    valueKg: real('value_kg').notNull(),
    source: text('source', { enum: ['estimated', 'manual'] }).notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('one_rep_maxes_client_exercise').on(t.clientId, t.exerciseId)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    status: text('status', { enum: ['draft', 'finished'] }).notNull(),
    startedAt: text('started_at').notNull(),
    finishedAt: text('finished_at'),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    // Only one draft in the whole app (spec section 4, "One draft at a time").
    uniqueIndex('sessions_one_draft')
      .on(t.status)
      .where(sql`${t.status} = 'draft'`),
    index('sessions_client_date').on(t.clientId, t.date),
  ],
);

export const sessionExercises = sqliteTable(
  'session_exercises',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    position: integer('position').notNull(),
    finishedAt: text('finished_at'),
    // The trainer's note on this exercise in this session (GYM-155): trimmed, at most 200
    // characters, NULL when blank.
    note: text('note'),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('session_exercises_session').on(t.sessionId),
    // "Last time", progress and recovery look sessions up by exercise.
    index('session_exercises_exercise').on(t.exerciseId),
  ],
);

export const sets = sqliteTable(
  'sets',
  {
    id: text('id').primaryKey(),
    sessionExerciseId: text('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id, { onDelete: 'cascade' }),
    setNo: integer('set_no').notNull(),
    weightKg: real('weight_kg'),
    reps: integer('reps'),
    // Backlog columns (spec section 6): kept for the imported history, no UI in the MVP.
    side: text('side'),
    heightCm: real('height_cm'),
    speedKmh: real('speed_kmh'),
    minutes: real('minutes'),
    note: text('note'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('sets_session_exercise').on(t.sessionExerciseId)],
);

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});
