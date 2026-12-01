/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { createClient } from '../clients';
import { listExercises } from '../exercises';
import { currentOneRepMax } from '../progress';
import { oneRepMaxes, sessionExercises, sessions } from '../schema';
import {
  addExerciseToSession,
  addSet,
  deleteSet,
  discardSession,
  exerciseScreenData,
  finishExercise,
  finishSession,
  moveExercise,
  NoExercisesError,
  removeExercise,
  resumePoint,
  getSessionExercise,
  listSets,
  reopenExercise,
  updateSet,
  DraftExistsError,
  LastExerciseError,
  updateSessionDate,
  getDraft,
  getSession,
  lastTimeSets,
  listSessionExercises,
  setExerciseNote,
  startSession,
} from '../sessions';
import { logSession } from '../testing/logSession';
import { exerciseId, seededTestDb } from '../testing/library';
import type { Db } from '../types';

const OLD = '2026-01-01T00:00:00.000Z';

function setup() {
  const db = seededTestDb();
  const anna = createClient(db, {
    firstName: 'Anna',
    lastName: 'Kowalska',
    weightKg: 63.5,
    weightDate: '2026-10-01',
  });
  const jan = createClient(db, { firstName: 'Jan', weightKg: 80, weightDate: '2026-10-01' });
  const id = (name: string) => exerciseId(db, name);
  return { db, anna, jan, squat: id('Back Squat'), bench: id('Bench Press') };
}

test('startSession makes a draft for the client on that date', () => {
  const { db, anna } = setup();
  const sid = startSession(db, anna, '2026-11-10');
  expect(getSession(db, sid)).toMatchObject({
    clientId: anna,
    clientName: 'Anna Kowalska',
    date: '2026-11-10',
    status: 'draft',
  });
  expect(getDraft(db)).toEqual({
    sessionId: sid,
    clientId: anna,
    clientName: 'Anna Kowalska',
    exerciseCount: 0,
  });
});

test('only one draft in the whole app: starting another throws DraftExistsError', () => {
  const { db, anna, jan } = setup();
  startSession(db, anna, '2026-11-10');
  expect(() => startSession(db, jan, '2026-11-10')).toThrow(DraftExistsError);
  expect(() => startSession(db, anna, '2026-11-11')).toThrow(DraftExistsError);
});

test('addExerciseToSession appends at the end of the list', () => {
  const { db, anna, squat, bench } = setup();
  const sid = startSession(db, anna, '2026-11-10');
  const a = addExerciseToSession(db, sid, squat);
  const b = addExerciseToSession(db, sid, bench);
  expect(listSessionExercises(db, sid).map((e) => [e.id, e.nameEn, e.position])).toEqual([
    [a, 'Back Squat', 1],
    [b, 'Bench Press', 2],
  ]);
  expect(getDraft(db)!.exerciseCount).toBe(2);
});

test('lastTimeSets: no history is null', () => {
  const { db, anna, squat } = setup();
  expect(lastTimeSets(db, anna, squat)).toBeNull();
});

test('lastTimeSets takes the latest finished session by date, sets in order', () => {
  const { db, anna, bench } = setup();
  logSession(db, { clientId: anna, date: '2026-10-27', exerciseId: bench, sets: [[55, 10]] });
  // Logged later, but back-dated to before 27 Oct: it is not "last time".
  logSession(db, {
    clientId: anna,
    date: '2026-10-20',
    exerciseId: bench,
    sets: [[50, 12]],
    finishedAt: '2026-11-05T12:00:00.000Z',
  });
  logSession(db, {
    clientId: anna,
    date: '2026-11-05',
    exerciseId: bench,
    sets: [
      [60, 8],
      [60, 8],
      [62.5, 6],
    ],
  });
  expect(lastTimeSets(db, anna, bench)).toEqual([
    { weightKg: 60, reps: 8 },
    { weightKg: 60, reps: 8 },
    { weightKg: 62.5, reps: 6 },
  ]);
});

test('lastTimeSets: on the same date, the later finished session wins', () => {
  const { db, anna, bench } = setup();
  logSession(db, {
    clientId: anna,
    date: '2026-11-05',
    exerciseId: bench,
    sets: [[70, 3]],
    finishedAt: '2026-11-05T18:00:00.000Z',
  });
  logSession(db, {
    clientId: anna,
    date: '2026-11-05',
    exerciseId: bench,
    sets: [[60, 8]],
    finishedAt: '2026-11-05T09:00:00.000Z',
  });
  expect(lastTimeSets(db, anna, bench)).toEqual([{ weightKg: 70, reps: 3 }]);
});

test('lastTimeSets ignores drafts and other clients', () => {
  const { db, anna, jan, bench } = setup();
  logSession(db, { clientId: anna, date: '2026-10-27', exerciseId: bench, sets: [[55, 10]] });
  logSession(db, { clientId: jan, date: '2026-11-08', exerciseId: bench, sets: [[100, 5]] });
  logSession(db, {
    clientId: anna,
    date: '2026-11-10',
    exerciseId: bench,
    sets: [[65, 5]],
    status: 'draft',
  });
  expect(lastTimeSets(db, anna, bench)).toEqual([{ weightKg: 55, reps: 10 }]);
});

test('lastTimeSets: a latest session with the exercise but no sets gives []', () => {
  const { db, anna, bench } = setup();
  logSession(db, { clientId: anna, date: '2026-10-27', exerciseId: bench, sets: [[55, 10]] });
  logSession(db, { clientId: anna, date: '2026-11-05', exerciseId: bench, sets: [] });
  expect(lastTimeSets(db, anna, bench)).toEqual([]);
});

test('lastTimeSets keeps blank values', () => {
  const { db, anna, bench } = setup();
  logSession(db, {
    clientId: anna,
    date: '2026-10-27',
    exerciseId: bench,
    sets: [
      [null, 10],
      [60, null],
    ],
  });
  expect(lastTimeSets(db, anna, bench)).toEqual([
    { weightKg: null, reps: 10 },
    { weightKg: 60, reps: null },
  ]);
});

describe('sets', () => {
  function withExercise() {
    const s = setup();
    const sid = startSession(s.db, s.anna, '2026-11-10');
    const seId = addExerciseToSession(s.db, sid, s.bench);
    return { ...s, sid, seId };
  }
  const numbers = (db: Parameters<typeof listSets>[0], seId: string) =>
    listSets(db, seId).map((x) => x.setNo);

  test('numbers continue after a delete: 1, 3, 4 → 5', () => {
    const { db, seId } = withExercise();
    const ids = [1, 2, 3, 4].map(() => addSet(db, seId, { weightKg: 60, reps: 8 }));
    deleteSet(db, ids[1]);
    addSet(db, seId, { weightKg: 62.5, reps: 6 });
    expect(numbers(db, seId)).toEqual([1, 3, 4, 5]);
  });

  test('blank weight and reps are saved as NULL', () => {
    const { db, seId } = withExercise();
    addSet(db, seId, { weightKg: null, reps: null });
    expect(listSets(db, seId)[0]).toMatchObject({ setNo: 1, weightKg: null, reps: null });
  });

  test('updateSet changes the values and keeps the number', () => {
    const { db, seId } = withExercise();
    const id = addSet(db, seId, { weightKg: 60, reps: 8 });
    updateSet(db, id, { weightKg: 60, reps: 10 });
    expect(listSets(db, seId)).toMatchObject([{ id, setNo: 1, weightKg: 60, reps: 10 }]);
  });

  test('invalid values are refused', () => {
    const { db, seId } = withExercise();
    expect(() => addSet(db, seId, { weightKg: -5, reps: 8 })).toThrow();
    expect(() => addSet(db, seId, { weightKg: 60, reps: 0 })).toThrow();
    expect(() => addSet(db, seId, { weightKg: 60, reps: 8.5 })).toThrow();
  });

  test('finishing an exercise, and a new set reopens it', () => {
    const { db, seId } = withExercise();
    finishExercise(db, seId);
    expect(getSessionExercise(db, seId)!.finishedAt).not.toBeNull();
    addSet(db, seId, { weightKg: 60, reps: 8 });
    expect(getSessionExercise(db, seId)!.finishedAt).toBeNull();
    finishExercise(db, seId);
    reopenExercise(db, seId);
    expect(getSessionExercise(db, seId)!.finishedAt).toBeNull();
  });

  test('currentOneRepMax is the newest row by created_at', () => {
    const { db, anna, bench } = withExercise();
    expect(currentOneRepMax(db, anna, bench)).toBeNull();
    const row = (id: string, valueKg: number, createdAt: string, source: 'manual' | 'estimated') =>
      db
        .insert(oneRepMaxes)
        .values({
          id,
          clientId: anna,
          exerciseId: bench,
          valueKg,
          source,
          createdAt,
          updatedAt: createdAt,
        })
        .run();
    row('a', 55, '2026-09-01T10:00:00.000Z', 'estimated');
    row('b', 60, '2026-10-20T10:00:00.000Z', 'manual');
    expect(currentOneRepMax(db, anna, bench)).toEqual({
      valueKg: 60,
      source: 'manual',
      createdAt: '2026-10-20T10:00:00.000Z',
    });
  });

  test('exerciseScreenData gathers sets, 1RM, body weight on the session date and last time', () => {
    const { db, anna, bench, seId } = withExercise();
    addSet(db, seId, { weightKg: 60, reps: 8 });
    const d = exerciseScreenData(db, seId)!;
    expect(d.exercise).toMatchObject({ id: bench, nameEn: 'Bench Press', usesBodyweight: false });
    expect(d.sets.map((x) => [x.setNo, x.weightKg, x.reps])).toEqual([[1, 60, 8]]);
    expect(d.oneRepMax).toBeNull();
    expect(d.bodyWeight).toEqual({ valueKg: 63.5, date: '2026-10-01' });
    expect(d.lastTime).toBeNull();
    expect(d.clientId).toBe(anna);
    expect(d.finished).toBe(false);
  });
});

describe('finish, discard, reorder, remove, resume', () => {
  function threeExercises() {
    const s = setup();
    const id = (name: string) => exerciseId(s.db, name);
    const sid = startSession(s.db, s.anna, '2026-11-10');
    const a = addExerciseToSession(s.db, sid, s.squat);
    const b = addExerciseToSession(s.db, sid, s.bench);
    const c = addExerciseToSession(s.db, sid, id('Deadlift'));
    return { ...s, sid, a, b, c };
  }
  const order = (db: Parameters<typeof listSessionExercises>[0], sid: string) =>
    listSessionExercises(db, sid).map((e) => e.id);

  test('finishSession needs an exercise; then the draft is finished', () => {
    const { db, anna } = setup();
    const empty = startSession(db, anna, '2026-11-10');
    expect(() => finishSession(db, empty)).toThrow(NoExercisesError);
    expect(getSession(db, empty)!.status).toBe('draft');
    discardSession(db, empty);
    const { sid } = (() => {
      const s2 = startSession(db, anna, '2026-11-11');
      addExerciseToSession(db, s2, listExercises(db, { search: 'Bench Press' })[0].id);
      return { sid: s2 };
    })();
    finishSession(db, sid);
    expect(getSession(db, sid)!.status).toBe('finished');
    expect(getDraft(db)).toBeNull();
    expect(() => finishSession(db, sid)).toThrow(); // only a draft can be finished
  });

  test('a finished session counts for "Last time"', () => {
    const { db, anna, bench } = setup();
    const sid = startSession(db, anna, '2026-11-10');
    const se = addExerciseToSession(db, sid, bench);
    addSet(db, se, { weightKg: 60, reps: 8 });
    expect(lastTimeSets(db, anna, bench)).toBeNull();
    finishSession(db, sid);
    expect(lastTimeSets(db, anna, bench)).toEqual([{ weightKg: 60, reps: 8 }]);
  });

  test('moveExercise swaps with the neighbour; the ends do nothing', () => {
    const { db, sid, a, b, c } = threeExercises();
    moveExercise(db, a, 'up');
    moveExercise(db, c, 'down');
    expect(order(db, sid)).toEqual([a, b, c]);
    moveExercise(db, c, 'up');
    expect(order(db, sid)).toEqual([a, c, b]);
    moveExercise(db, a, 'down');
    expect(order(db, sid)).toEqual([c, a, b]);
  });

  test('moveExercise works across a gap left by a removed exercise', () => {
    const { db, sid, a, b, c } = threeExercises();
    removeExercise(db, b); // positions are now 1 and 3
    moveExercise(db, c, 'up');
    expect(order(db, sid)).toEqual([c, a]);
  });

  test('removeExercise deletes its sets', () => {
    const { db, sid, a, b } = threeExercises();
    addSet(db, b, { weightKg: 60, reps: 8 });
    removeExercise(db, b);
    expect(listSets(db, b)).toEqual([]);
    expect(order(db, sid)).not.toContain(b);
    expect(order(db, sid)[0]).toBe(a);
  });

  test('discardSession deletes the session, its exercises and sets', () => {
    const { db, sid, a } = threeExercises();
    addSet(db, a, { weightKg: 100, reps: 5 });
    discardSession(db, sid);
    expect(getSession(db, sid)).toBeNull();
    expect(listSessionExercises(db, sid)).toEqual([]);
    expect(listSets(db, a)).toEqual([]);
    expect(getDraft(db)).toBeNull();
  });

  test('discardSession refuses a finished session', () => {
    const { db, sid } = threeExercises();
    finishSession(db, sid);
    expect(() => discardSession(db, sid)).toThrow();
    expect(getSession(db, sid)).not.toBeNull();
  });

  test('resumePoint: the first open exercise, else the session page', () => {
    const { db, sid, a, b, c } = threeExercises();
    finishExercise(db, a);
    expect(resumePoint(db, sid)).toEqual({ screen: 'exercise', seId: b });
    finishExercise(db, b);
    finishExercise(db, c);
    expect(resumePoint(db, sid)).toEqual({ screen: 'session' });
    addSet(db, a, { weightKg: 60, reps: 8 }); // a set change reopens it
    expect(resumePoint(db, sid)).toEqual({ screen: 'exercise', seId: a });
  });

  test('resumePoint of an empty session is the session page', () => {
    const { db, anna } = setup();
    const sid = startSession(db, anna, '2026-11-10');
    expect(resumePoint(db, sid)).toEqual({ screen: 'session' });
  });
});

describe('editing a finished session (GYM-102)', () => {
  test('removeExercise on the only exercise of a finished session throws LastExerciseError', () => {
    const { db, anna, squat, bench } = setup();
    const sid = logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[80, 5]],
    });
    const [only] = listSessionExercises(db, sid);
    expect(() => removeExercise(db, only.id)).toThrow(LastExerciseError);
    expect(listSessionExercises(db, sid)).toHaveLength(1);
    expect(listSets(db, only.id)).toHaveLength(1);
    // with two exercises, one can go
    const second = addExerciseToSession(db, sid, bench);
    removeExercise(db, second);
    expect(listSessionExercises(db, sid)).toHaveLength(1);
    // a draft can still be emptied
    const draft = startSession(db, anna, '2026-11-10');
    const se = addExerciseToSession(db, draft, squat);
    removeExercise(db, se);
    expect(listSessionExercises(db, draft)).toHaveLength(0);
  });

  test('updateSessionDate moves the session and refuses a future or invalid date', () => {
    const { db, anna, squat } = setup();
    const sid = logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[80, 5]],
    });
    updateSessionDate(db, sid, '2026-11-03', '2026-11-12');
    expect(getSession(db, sid)!.date).toBe('2026-11-03');
    updateSessionDate(db, sid, '2026-11-12', '2026-11-12'); // today is allowed
    expect(getSession(db, sid)!.date).toBe('2026-11-12');
    expect(() => updateSessionDate(db, sid, '2026-11-13', '2026-11-12')).toThrow();
    expect(() => updateSessionDate(db, sid, '2026-02-30', '2026-11-12')).toThrow();
    expect(() => updateSessionDate(db, sid, 'soon', '2026-11-12')).toThrow();
    expect(getSession(db, sid)!.date).toBe('2026-11-12');
    expect(getSession(db, sid)!.status).toBe('finished');
  });

  test('lastTimeSets with before ignores the edited session and later ones', () => {
    const { db, anna, squat } = setup();
    logSession(db, { clientId: anna, date: '2026-11-01', exerciseId: squat, sets: [[70, 5]] });
    const nov5 = logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[80, 5]],
    });
    logSession(db, { clientId: anna, date: '2026-11-09', exerciseId: squat, sets: [[90, 5]] });
    expect(lastTimeSets(db, anna, squat)).toEqual([{ weightKg: 90, reps: 5 }]);
    const before = { sessionId: nov5, date: '2026-11-05', finishedAt: '2026-11-05T12:00:00.000Z' };
    expect(lastTimeSets(db, anna, squat, { before })).toEqual([{ weightKg: 70, reps: 5 }]);
    // and the exercise page of the 5 Nov session shows 1 Nov
    const [se] = listSessionExercises(db, nov5);
    expect(exerciseScreenData(db, se.id)!.lastTime).toEqual([{ weightKg: 70, reps: 5 }]);
  });

  test('lastTimeSets with before: on the same date, only a session finished earlier counts', () => {
    const { db, anna, squat } = setup();
    logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[60, 5]],
      finishedAt: '2026-11-05T09:00:00.000Z',
    });
    const edited = logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[80, 5]],
      finishedAt: '2026-11-05T12:00:00.000Z',
    });
    logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[99, 5]],
      finishedAt: '2026-11-05T18:00:00.000Z',
    });
    const before = {
      sessionId: edited,
      date: '2026-11-05',
      finishedAt: '2026-11-05T12:00:00.000Z',
    };
    expect(lastTimeSets(db, anna, squat, { before })).toEqual([{ weightKg: 60, reps: 5 }]);
  });

  test('a set change in a finished session keeps the session finished and the exercise finished', () => {
    const { db, anna, squat } = setup();
    const sid = startSession(db, anna, '2026-11-05');
    const se = addExerciseToSession(db, sid, squat);
    const setId = addSet(db, se, { weightKg: 80, reps: 5 });
    finishExercise(db, se);
    finishSession(db, sid);
    addSet(db, se, { weightKg: 85, reps: 3 });
    updateSet(db, setId, { weightKg: 82.5, reps: 5 });
    deleteSet(db, setId);
    expect(getSession(db, sid)!.status).toBe('finished');
    expect(getSessionExercise(db, se)!.finishedAt).not.toBeNull();
    expect(getDraft(db)).toBeNull();
  });
});

describe('exercise notes (GYM-155)', () => {
  const seRow = (db: Db, id: string) =>
    db.select().from(sessionExercises).where(eq(sessionExercises.id, id)).get()!;
  const sessionRow = (db: Db, id: string) =>
    db.select().from(sessions).where(eq(sessions.id, id)).get()!;

  test('setExerciseNote saves the cleaned note and touches the session, not finished_at', () => {
    const { db, anna, squat } = setup();
    const sid = startSession(db, anna, '2026-11-10');
    const se = addExerciseToSession(db, sid, squat);
    finishExercise(db, se);
    const finishedAt = seRow(db, se).finishedAt;
    db.update(sessionExercises).set({ updatedAt: OLD }).where(eq(sessionExercises.id, se)).run();
    db.update(sessions).set({ updatedAt: OLD }).where(eq(sessions.id, sid)).run();

    setExerciseNote(db, se, '  knee pain on the last set ');

    const row = seRow(db, se);
    expect(row.note).toBe('knee pain on the last set');
    expect(row.finishedAt).toBe(finishedAt);
    expect(row.updatedAt).not.toBe(OLD);
    expect(sessionRow(db, sid).updatedAt).not.toBe(OLD);
  });

  test('a blank note is saved as null', () => {
    const { db, anna, squat } = setup();
    const se = addExerciseToSession(db, startSession(db, anna, '2026-11-10'), squat);
    setExerciseNote(db, se, 'narrow grip');
    setExerciseNote(db, se, '   ');
    expect(seRow(db, se).note).toBeNull();
  });

  test('setExerciseNote on an unknown session exercise throws', () => {
    const { db } = setup();
    expect(() => setExerciseNote(db, 'nope', 'x')).toThrow('Session exercise not found');
  });

  test("exerciseScreenData returns the note and last time's note with its date", () => {
    const { db, anna, squat } = setup();
    const older = logSession(db, {
      clientId: anna,
      date: '2026-11-01',
      exerciseId: squat,
      sets: [[70, 5]],
    });
    setExerciseNote(db, listSessionExercises(db, older)[0].id, 'narrow grip');
    const se = addExerciseToSession(db, startSession(db, anna, '2026-11-10'), squat);
    setExerciseNote(db, se, 'felt strong');

    const d = exerciseScreenData(db, se)!;
    expect(d.note).toBe('felt strong');
    expect(d.lastTimeNote).toEqual({ note: 'narrow grip', date: '2026-11-01' });
  });

  test("last time's note shows even when last time had no sets (GYM-167)", () => {
    const { db, anna, squat } = setup();
    const older = startSession(db, anna, '2026-11-01');
    setExerciseNote(db, addExerciseToSession(db, older, squat), 'skipped: knee pain');
    finishSession(db, older);
    const se = addExerciseToSession(db, startSession(db, anna, '2026-11-10'), squat);

    const d = exerciseScreenData(db, se)!;
    expect(d.lastTime).toEqual([]);
    expect(d.lastTimeNote).toEqual({ note: 'skipped: knee pain', date: '2026-11-01' });
  });

  test("last time's note comes from the same session as the sets, also when editing", () => {
    const { db, anna, squat } = setup();
    const nov1 = logSession(db, {
      clientId: anna,
      date: '2026-11-01',
      exerciseId: squat,
      sets: [[70, 5]],
    });
    const nov5 = logSession(db, {
      clientId: anna,
      date: '2026-11-05',
      exerciseId: squat,
      sets: [[80, 5]],
    });
    setExerciseNote(db, listSessionExercises(db, nov1)[0].id, 'from 1 Nov');
    const [se5] = listSessionExercises(db, nov5);
    setExerciseNote(db, se5.id, 'from 5 Nov');

    // a new draft sees 5 Nov
    const draft = addExerciseToSession(db, startSession(db, anna, '2026-11-10'), squat);
    expect(exerciseScreenData(db, draft)!.lastTimeNote).toEqual({
      note: 'from 5 Nov',
      date: '2026-11-05',
    });
    // editing 5 Nov sees 1 Nov, like its Last time sets
    const d = exerciseScreenData(db, se5.id)!;
    expect(d.lastTime).toEqual([{ weightKg: 70, reps: 5 }]);
    expect(d.lastTimeNote).toEqual({ note: 'from 1 Nov', date: '2026-11-01' });
  });

  test('lastTimeNote is null when last time had no note', () => {
    const { db, anna, squat } = setup();
    logSession(db, { clientId: anna, date: '2026-11-01', exerciseId: squat, sets: [[70, 5]] });
    const se = addExerciseToSession(db, startSession(db, anna, '2026-11-10'), squat);
    const d = exerciseScreenData(db, se)!;
    expect(d.lastTime).toEqual([{ weightKg: 70, reps: 5 }]);
    expect(d.lastTimeNote).toBeNull();
    expect(d.note).toBeNull();
  });
});
