// Modify exercise (GYM-157): from the ⋮ sheet, the Add exercise form pre-filled from an exercise
// saves a changed copy as a new custom exercise. Boards `log / choose - row menu - modify`,
// `library / add exercise - modify` and `- modify - name changed`.
import { router, Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import AddExercise from '../../app/library/add';
import SessionExercise from '../../app/session/[id]/exercise/[seId]';
import SessionPage from '../../app/session/[id]/index';
import PatternExercises from '../../app/session/[id]/pattern/[pattern]';
import SearchExercises from '../../app/session/[id]/search';
import { createClient } from '../../data/clients';
import { countExercises, getExercise, listExercises } from '../../data/exercises';
import { DbProvider } from '../../data/live';
import { listSessionExercises, startSession } from '../../data/sessions';
import { exerciseId, seededTestDb } from '../../data/testing/library';
import type { Db } from '../../data/types';

function setup() {
  const db = seededTestDb();
  const anna = createClient(db, { firstName: 'Anna', weightKg: 63.5, weightDate: '2026-10-01' });
  const sid = startSession(db, anna, '2026-11-12');
  return { db, sid };
}

function renderApp(db: Db, initialUrl: string) {
  return renderRouter(
    {
      _layout: () => (
        <DbProvider db={db}>
          <Stack screenOptions={{ headerShown: false }} />
        </DbProvider>
      ),
      'session/[id]/index': SessionPage,
      'session/[id]/pattern/[pattern]': PatternExercises,
      'session/[id]/search': SearchExercises,
      'session/[id]/exercise/[seId]': SessionExercise,
      'library/add': AddExercise,
    },
    { initialUrl },
  );
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const field = (label: string, value: string) =>
  screen.queryByRole('button', { name: `${label}, ${value}` });
const saveAsNew = () => screen.getByRole('button', { name: 'Save as new exercise' });

/** Session page → Full list → search → ⋮ → Modify exercise. */
async function openModify(db: Db, sid: string, name: string) {
  await renderApp(db, `/session/${sid}`);
  await press('Full list');
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), name);
  await press(`More for ${name}`);
  await press('Modify exercise');
}

test('the sheet lists Add to session, Modify exercise, View details, Add to favourites in that order', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/pattern/Push`);
  await press('More for Overhead Press');
  const labels = screen
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel as string)
    .filter((l) =>
      ['Add to session', 'Modify exercise', 'View details', 'Add to favourites'].includes(l),
    );
  expect(labels).toEqual([
    'Add to session',
    'Modify exercise',
    'View details',
    'Add to favourites',
  ]);
});

test('Modify exercise opens the form pre-filled, Polish name empty, with Secondary muscles and Level', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  expect(screen).toHavePathname('/library/add');
  expect(screen.getByText('New exercise')).toBeTruthy();
  expect(screen.getByText('Based on Lateral Raise')).toBeTruthy();
  expect(screen.getByLabelText('English name *').props.value).toBe('Lateral Raise');
  expect(screen.getByLabelText('Polish name').props.value).toBe('');
  for (const [label, value] of [
    ['Training type *', 'Strength'],
    ['Pattern *', 'Push'],
    ['Subcategory', 'Vertical'],
    ['Equipment *', 'Dumbbell'],
    ['Primary muscles *', 'Shoulders'],
    ['Secondary muscles', 'None'],
    ['Level', 'Beginner'],
  ]) {
    expect(field(label, value)).toBeTruthy();
  }
  expect(screen.getByRole('radio', { name: 'Unilateral: No' })).toBeChecked();
  expect(screen.getByText(/the English name must differ from the original/)).toBeTruthy();
});

test('Save as new exercise stays disabled until the English name changes', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  expect(saveAsNew()).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('English name *'), '  lateral RAISE ');
  expect(saveAsNew()).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Lateral  Raise');
  expect(saveAsNew()).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Lateral Raise Lean-Away');
  expect(saveAsNew()).toBeEnabled();
});

test('saving creates a custom copy, importance 1, with the hidden properties; the original is unchanged', async () => {
  const { db, sid } = setup();
  const originalId = exerciseId(db, 'Lateral Raise');
  const original = getExercise(db, originalId);
  await openModify(db, sid, 'Lateral Raise');
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Lateral Raise Lean-Away');
  await fireEvent.press(saveAsNew());

  expect(countExercises(db)).toBe(832);
  const copy = listExercises(db, { search: 'Lateral Raise Lean-Away' })[0];
  expect(copy.id).not.toBe(originalId);
  expect(getExercise(db, copy.id)).toMatchObject({
    nameEn: 'Lateral Raise Lean-Away',
    namePl: null,
    trainingType: 'Strength',
    pattern: 'Push',
    subcategory: 'vertical',
    equipment: 'dumbbell',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: [],
    level: 'beginner',
    mechanic: 'isolation',
    unilateral: false,
    usesBodyweight: false,
    importance: 1,
    isCustom: true,
    isFavourite: false,
    aliases: [],
  });
  expect(getExercise(db, originalId)).toEqual(original);
});

test('after saving, the copy is in the session and open; back goes to the session page', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Lateral Raise Lean-Away');
  await fireEvent.press(saveAsNew());
  const [se] = listSessionExercises(db, sid);
  expect(se.nameEn).toBe('Lateral Raise Lean-Away');
  expect(screen).toHavePathname(`/session/${sid}/exercise/${se.id}`);
  await act(() => router.back());
  expect(screen).toHavePathname(`/session/${sid}`);
});

test("a name that is another exercise's alias saves nothing and says so", async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'military PRESS');
  await fireEvent.press(saveAsNew());
  expect(screen.getByText('An exercise with this name already exists')).toBeTruthy();
  expect(countExercises(db)).toBe(831);
  expect(listSessionExercises(db, sid)).toEqual([]);
});

test('Secondary muscles leave out the chosen primary muscles', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  await fireEvent.press(field('Secondary muscles', 'None')!);
  expect(screen.queryByRole('checkbox', { name: 'Shoulders' })).toBeNull();
  expect(screen.getByRole('checkbox', { name: 'Triceps' })).toBeTruthy();
});

test('changing the pattern clears the subcategory and the copy keeps the new pattern', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Lateral Raise Core');
  await fireEvent.press(field('Pattern *', 'Push')!);
  await fireEvent.press(screen.getByRole('radio', { name: 'Core' }));
  await fireEvent.press(saveAsNew());
  const copy = listExercises(db, { search: 'Lateral Raise Core' })[0];
  expect(copy).toMatchObject({ pattern: 'Core', subcategory: null });
});

test('a Cardio original opens without Pattern and saves without one', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Running, Treadmill');
  expect(field('Training type *', 'Cardio')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Pattern \*/ })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Running, Hills');
  await fireEvent.press(saveAsNew());
  expect(listExercises(db, { search: 'Running, Hills' })[0].pattern).toBeNull();
});

test('an unknown basedOn opens the plain empty form', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/library/add?basedOn=nope&returnTo=session&sessionId=${sid}`);
  expect(screen.queryByText(/^Based on/)).toBeNull();
  expect(screen.getByLabelText('English name *').props.value).toBe('');
  expect(screen.getByRole('button', { name: 'Save exercise' })).toBeDisabled();
});

test('the plain New exercise form has no Secondary muscles or Level and reads Save exercise', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}`);
  await press('New exercise');
  expect(screen.queryByRole('button', { name: /^Secondary muscles/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Level/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Save exercise' })).toBeTruthy();
});

test('in Modify mode the back button reads ‹ Back and returns to the list (GYM-167)', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Lateral Raise');
  expect(screen.queryByRole('button', { name: '‹ Session' })).toBeNull();
  await press('‹ Back');
  expect(screen).toHavePathname(`/session/${sid}/search`);
});

/** Opens a multi-select field, ticks or unticks the named muscles, and presses Done. */
async function toggleMuscles(label: RegExp, muscles: string[]) {
  await fireEvent.press(screen.getByRole('button', { name: label }));
  for (const m of muscles) await fireEvent.press(screen.getByRole('checkbox', { name: m }));
  await fireEvent.press(screen.getByRole('button', { name: /^Done \(/ }));
}

test('a secondary muscle moved to Primary and then removed stays out of Secondary (GYM-167)', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Bench Press');
  expect(field('Secondary muscles', 'Triceps, Shoulders')).toBeTruthy();
  await toggleMuscles(/^Primary muscles \*/, ['Triceps']);
  expect(field('Primary muscles *', 'Chest, Triceps')).toBeTruthy();
  expect(field('Secondary muscles', 'Shoulders')).toBeTruthy();
  await toggleMuscles(/^Primary muscles \*/, ['Triceps']);
  expect(field('Primary muscles *', 'Chest')).toBeTruthy();
  expect(field('Secondary muscles', 'Shoulders')).toBeTruthy();
});

test('Modify on an original with secondary muscles pre-fills and saves them (GYM-167)', async () => {
  const { db, sid } = setup();
  await openModify(db, sid, 'Bench Press');
  expect(field('Secondary muscles', 'Triceps, Shoulders')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Bench Press Copy');
  await fireEvent.press(saveAsNew());
  const copy = listExercises(db, { search: 'Bench Press Copy' })[0];
  expect(getExercise(db, copy.id)).toMatchObject({
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
  });
});

test('from a pattern list: after saving, back goes to the session page (GYM-167)', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}`);
  await act(() => router.push(`/session/${sid}/pattern/Push`));
  await press('More for Lateral Raise');
  await press('Modify exercise');
  await fireEvent.changeText(screen.getByLabelText('English name *'), 'Lateral Raise Lean-Away');
  await fireEvent.press(saveAsNew());
  const [se] = listSessionExercises(db, sid);
  expect(screen).toHavePathname(`/session/${sid}/exercise/${se.id}`);
  await act(() => router.back());
  expect(screen).toHavePathname(`/session/${sid}`);
});
