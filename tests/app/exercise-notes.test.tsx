// Notes on an exercise (GYM-155): the Note box, last time's note and the summary.
// Boards `log / exercise - note`, `log / exercise - last time note`, `history / session - note`.
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import SessionExercise from '../../app/session/[id]/exercise/[seId]';
import SessionPage from '../../app/session/[id]/index';
import SessionSummary from '../../app/session/[id]/summary';
import { createClient } from '../../data/clients';
import { DbProvider } from '../../data/live';
import {
  addExerciseToSession,
  addSet,
  finishSession,
  getSessionExercise,
  listSessionExercises,
  setExerciseNote,
  startSession,
} from '../../data/sessions';
import type { Db } from '../../data/types';
import { exerciseId as idOf, seededTestDb } from '../../data/testing/library';

function setup() {
  const db = seededTestDb();
  const anna = createClient(db, { firstName: 'Anna', weightKg: 80, weightDate: '2026-10-01' });
  return { db, anna, bench: idOf(db, 'Bench Press'), squat: idOf(db, 'Back Squat') };
}

/** A finished session with one exercise and one set; returns its session exercise id. */
function logged(db: Db, clientId: string, date: string, exerciseId: string, note?: string) {
  const sid = startSession(db, clientId, date);
  const se = addExerciseToSession(db, sid, exerciseId);
  addSet(db, se, { weightKg: 60, reps: 8 });
  if (note) setExerciseNote(db, se, note);
  finishSession(db, sid);
  return { sid, se };
}

function renderAt(db: Db, url: string) {
  return renderRouter(
    {
      _layout: () => (
        <DbProvider db={db}>
          <Stack screenOptions={{ headerShown: false }} />
        </DbProvider>
      ),
      'session/[id]/index': SessionPage,
      'session/[id]/summary': SessionSummary,
      'session/[id]/exercise/[seId]': SessionExercise,
    },
    { initialUrl: url },
  );
}

const noteOf = (db: Db, seId: string) => getSessionExercise(db, seId)!.note;

test('the exercise page has an empty Note box with 0 / 200', async () => {
  const { db, anna, bench } = setup();
  const sid = startSession(db, anna, '2026-11-10');
  const se = addExerciseToSession(db, sid, bench);
  await renderAt(db, `/session/${sid}/exercise/${se}`);
  const box = screen.getByLabelText('Note');
  expect(box.props.value).toBe('');
  expect(box.props.placeholder).toBe('Add a note (optional)');
  expect(box.props.maxLength).toBe(200);
  expect(screen.getByText('0 / 200')).toBeTruthy();
});

test('typing a note saves it at once and the counter follows', async () => {
  const { db, anna, bench } = setup();
  const sid = startSession(db, anna, '2026-11-10');
  const se = addExerciseToSession(db, sid, bench);
  await renderAt(db, `/session/${sid}/exercise/${se}`);
  await fireEvent.changeText(screen.getByLabelText('Note'), 'Knee pain');
  expect(noteOf(db, se)).toBe('Knee pain');
  await fireEvent.changeText(screen.getByLabelText('Note'), 'Knee pain on the last set ');
  expect(noteOf(db, se)).toBe('Knee pain on the last set');
  // the box keeps what was typed (the trailing space too) while the page re-reads the data
  expect(screen.getByLabelText('Note').props.value).toBe('Knee pain on the last set ');
  expect(screen.getByText('26 / 200')).toBeTruthy();
});

test('clearing the note saves no note', async () => {
  const { db, anna, bench } = setup();
  const sid = startSession(db, anna, '2026-11-10');
  const se = addExerciseToSession(db, sid, bench);
  setExerciseNote(db, se, 'narrow grip');
  await renderAt(db, `/session/${sid}/exercise/${se}`);
  expect(screen.getByLabelText('Note').props.value).toBe('narrow grip');
  await fireEvent.changeText(screen.getByLabelText('Note'), '');
  expect(noteOf(db, se)).toBeNull();
});

test("last time's note: the icon opens the pop-up with the date and the note; Close shuts it", async () => {
  const { db, anna, bench } = setup();
  logged(db, anna, '2026-11-01', bench, 'Use the narrow grip');
  const sid = startSession(db, anna, '2026-11-10');
  const se = addExerciseToSession(db, sid, bench);
  await renderAt(db, `/session/${sid}/exercise/${se}`);
  expect(screen.getByText('Last time: 60 kg × 8')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Note from last time' }));
  expect(screen.getByText('Note from last time')).toBeTruthy(); // the pop-up's title
  expect(screen.getByText('1 Nov 2026')).toBeTruthy();
  expect(screen.getByText('Use the narrow grip')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByText('Use the narrow grip')).toBeNull();
});

test('no icon on Last time when last time had no note', async () => {
  const { db, anna, bench } = setup();
  logged(db, anna, '2026-11-01', bench);
  const sid = startSession(db, anna, '2026-11-10');
  const se = addExerciseToSession(db, sid, bench);
  await renderAt(db, `/session/${sid}/exercise/${se}`);
  expect(screen.getByText('Last time: 60 kg × 8')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Note from last time' })).toBeNull();
});

test('the summary shows the icon and the full note only on exercises with a note', async () => {
  const { db, anna, bench, squat } = setup();
  const sid = startSession(db, anna, '2026-11-05');
  const first = addExerciseToSession(db, sid, squat);
  addSet(db, first, { weightKg: 80, reps: 5 });
  setExerciseNote(db, first, 'Knee pain on the last set');
  const second = addExerciseToSession(db, sid, bench);
  addSet(db, second, { weightKg: 50, reps: 8 });
  finishSession(db, sid);

  await renderAt(db, `/session/${sid}/summary`);
  expect(screen.getByText('Knee pain on the last set')).toBeTruthy();
  expect(screen.getAllByLabelText('Note')).toHaveLength(1); // the icon, on the squat card only
});

test('editing a finished session: the Note box shows the saved note and changes it', async () => {
  const { db, anna, bench } = setup();
  const { sid } = logged(db, anna, '2026-11-05', bench, 'narrow grip');
  const [se] = listSessionExercises(db, sid);
  await renderAt(db, `/session/${sid}/exercise/${se.id}`);
  expect(screen.getByLabelText('Note').props.value).toBe('narrow grip');
  await fireEvent.changeText(screen.getByLabelText('Note'), 'wide grip');
  expect(noteOf(db, se.id)).toBe('wide grip');
});

test('a note of only spaces saves no note and shows no icon anywhere (GYM-167)', async () => {
  const { db, anna, bench } = setup();
  const sid = startSession(db, anna, '2026-11-05');
  const se = addExerciseToSession(db, sid, bench);
  addSet(db, se, { weightKg: 60, reps: 8 });
  await renderAt(db, `/session/${sid}/exercise/${se}`);
  await fireEvent.changeText(screen.getByLabelText('Note'), '    ');
  expect(noteOf(db, se)).toBeNull();
  finishSession(db, sid);

  await renderAt(db, `/session/${sid}/summary`);
  expect(screen.queryAllByLabelText('Note')).toHaveLength(0);

  const next = startSession(db, anna, '2026-11-10');
  const nextSe = addExerciseToSession(db, next, bench);
  await renderAt(db, `/session/${next}/exercise/${nextSe}`);
  expect(screen.getByText('Last time: 60 kg × 8')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Note from last time' })).toBeNull();
});
