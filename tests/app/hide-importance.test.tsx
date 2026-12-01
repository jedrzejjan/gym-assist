// Hide an exercise and set its importance (GYM-156): boards `log / choose - row menu - hide and
// importance`, `log / choose - set importance`, `library / list - show hidden` and
// `library / list - row menu - hidden`, on a real Expo Router stack.
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import ExerciseDetailScreen from '../../app/library/[id]';
import Library from '../../app/library/index';
import SessionPage from '../../app/session/[id]/index';
import PatternExercises from '../../app/session/[id]/pattern/[pattern]';
import SearchExercises from '../../app/session/[id]/search';
import { createClient } from '../../data/clients';
import { listExercises, setHidden } from '../../data/exercises';
import { DbProvider } from '../../data/live';
import { startSession } from '../../data/sessions';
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
      library: Library,
      'library/[id]': ExerciseDetailScreen,
    },
    { initialUrl },
  );
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const exercise = (db: Db, name: string) =>
  listExercises(db, { includeHidden: true }).find((e) => e.nameEn === name)!;
const rows = () =>
  screen
    .getAllByRole('button', { name: /^More for / })
    .map((b) => String(b.props.accessibilityLabel).replace('More for ', ''));
const sheetGone = () =>
  waitFor(() => expect(screen.queryByTestId('bottom-sheet')).toBeNull(), { timeout: 3000 });

test('the ⋮ sheet on a choose screen has 6 actions; Set importance shows the current value', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/search`);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'Lateral Raise');
  await press('More for Lateral Raise');
  for (const name of [
    'Add to session',
    'Modify exercise',
    'View details',
    'Add to favourites',
    'Set importance, 1 · Most used',
    'Hide exercise',
  ]) {
    expect(screen.getByRole('button', { name })).toBeTruthy();
  }
});

test('Hide exercise takes it off the pattern list and Search straight away', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/pattern/Push`);
  expect(rows()).toContain('Lateral Raise');
  await press('More for Lateral Raise');
  await press('Hide exercise');
  expect(exercise(db, 'Lateral Raise').isHidden).toBe(true);
  await sheetGone();
  expect(rows()).not.toContain('Lateral Raise');
});

test('Set importance opens the picker with the current one ticked; a pick re-sorts the list', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/pattern/Push`);
  const before = rows().indexOf('Lateral Raise');
  await press('More for Lateral Raise');
  await press(/^Set importance/);

  await waitFor(() => expect(screen.getByText('Set importance')).toBeTruthy());
  expect(screen.getByText('Lists sort by importance, 1 first')).toBeTruthy();
  for (const name of ['1 · Most used', '2 · Often', '3 · Sometimes', '4 · Rarely used']) {
    expect(screen.getByRole('button', { name })).toBeTruthy();
  }
  expect(screen.getByRole('button', { name: '1 · Most used' })).toBeSelected();

  await press('4 · Rarely used');
  expect(exercise(db, 'Lateral Raise').importance).toBe(4);
  await sheetGone();
  // It moved down among the importance-4 exercises, past the rows the list has drawn so far.
  expect(rows()[before]).not.toBe('Lateral Raise');
  expect(rows().indexOf('Lateral Raise') === -1 || rows().indexOf('Lateral Raise') > before).toBe(
    true,
  );
});

test('the Library hides hidden exercises until "Show hidden" is on, then marks them', async () => {
  const { db } = setup();
  setHidden(db, exerciseId(db, 'Back Squat'), true);
  await renderApp(db, '/library');
  expect(screen.queryByText('Back Squat')).toBeNull();

  const toggle = screen.getByRole('switch', { name: 'Show hidden' });
  expect(toggle.props.value).toBe(false);
  await fireEvent(toggle, 'valueChange', true);

  expect(screen.getByText('Back Squat')).toBeTruthy();
  expect(screen.getByLabelText(/^Back Squat, hidden/)).toBeTruthy();
});

test('the Library ⋮ menu: View details · Set importance · Hide, or Unhide for a hidden one', async () => {
  const { db } = setup();
  setHidden(db, exerciseId(db, 'Back Squat'), true);
  await renderApp(db, '/library');

  await press('More for Bench Press');
  expect(screen.getByRole('button', { name: 'View details' })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Set importance/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Hide exercise' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add to session' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add to favourites' })).toBeNull();
  await press('Close menu');
  await sheetGone();

  await fireEvent(screen.getByRole('switch', { name: 'Show hidden' }), 'valueChange', true);
  await press('More for Back Squat');
  await press('Unhide exercise');
  expect(exercise(db, 'Back Squat').isHidden).toBe(false);
});
