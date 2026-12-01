// Favourite exercises on the choose screens (GYM-107): the ⋮ sheet, starring, and favourites
// listed first, on a real Expo Router stack.
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import ExerciseDetailScreen from '../../app/library/[id]';
import SessionExercise from '../../app/session/[id]/exercise/[seId]';
import SessionPage from '../../app/session/[id]/index';
import PatternExercises from '../../app/session/[id]/pattern/[pattern]';
import SearchExercises from '../../app/session/[id]/search';
import { createClient } from '../../data/clients';
import { listExercises, setFavourite } from '../../data/exercises';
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
      'library/[id]': ExerciseDetailScreen,
    },
    { initialUrl },
  );
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
/** Exercise names in the order the list shows them (each row has a ⋮ button). */
const rows = () =>
  screen
    .getAllByRole('button', { name: /^More for / })
    .map((b) => String(b.props.accessibilityLabel).replace('More for ', ''));
const isFavourite = (db: Db, name: string) =>
  listExercises(db, {}).find((e) => e.nameEn === name)!.isFavourite;

test('⋮ opens the sheet with both names and 4 actions; Back closes it', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/search`);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'Lateral Raise');
  await press('More for Lateral Raise');
  expect(screen.getByText('Wznosy hantli bokiem')).toBeTruthy();
  for (const name of ['Add to session', 'View details', 'Add to favourites']) {
    expect(screen.getByRole('button', { name })).toBeTruthy();
  }
  // Android Back: the Modal's onRequestClose.
  await fireEvent(screen.getByTestId('bottom-sheet'), 'requestClose');
  // Closing (GYM-167): the actions are hidden at once; the sheet leaves after its animation.
  expect(screen.queryByRole('button', { name: 'View details' })).toBeNull();
  await waitFor(() => expect(screen.queryByTestId('bottom-sheet')).toBeNull());
  // Tapping the dimmed list closes it too.
  await press('More for Lateral Raise');
  await press('Close menu');
  expect(screen.queryByRole('button', { name: 'View details' })).toBeNull();
  await waitFor(() => expect(screen.queryByTestId('bottom-sheet')).toBeNull());
});

test('Add to favourites puts the exercise first under "Favourites · Push" in the Full list', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/search`);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'Lateral Raise');
  await press('More for Lateral Raise');
  await press('Add to favourites');
  expect(isFavourite(db, 'Lateral Raise')).toBe(true);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), '');
  expect(screen.getByText('Favourites · Push')).toBeTruthy();
  expect(rows()[0]).toBe('Lateral Raise');
  expect(screen.getByLabelText(/^Lateral Raise, favourite/)).toBeTruthy();
});

test('pattern list: only the selected chip\'s favourites, under "Favourites"', async () => {
  const { db, sid } = setup();
  setFavourite(db, exerciseId(db, 'Overhead Press'), true);
  setFavourite(db, exerciseId(db, 'Bench Press'), true);
  await renderApp(db, `/session/${sid}/pattern/Push`);
  expect(screen.getByRole('radio', { name: 'Vertical' })).toBeChecked();
  expect(screen.getByText('Favourites')).toBeTruthy();
  expect(rows()[0]).toBe('Overhead Press');
  expect(rows()).not.toContain('Bench Press');
  await fireEvent.press(screen.getByRole('radio', { name: 'Horizontal' }));
  expect(rows()[0]).toBe('Bench Press');
});

test('search: starred matches first; no match among favourites, no header', async () => {
  const { db, sid } = setup();
  setFavourite(db, exerciseId(db, 'Bench Press'), true);
  await renderApp(db, `/session/${sid}/search`);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'press');
  expect(screen.getByText('Favourites · Push')).toBeTruthy();
  expect(rows()[0]).toBe('Bench Press');
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'lunge');
  expect(screen.queryByText(/^Favourites/)).toBeNull();
});

test('Remove from favourites: header gone, list as before', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/pattern/Push`);
  const before = rows();
  setFavourite(db, exerciseId(db, 'Overhead Press'), true);
  await renderApp(db, `/session/${sid}/pattern/Push`);
  await press('More for Overhead Press');
  expect(screen.getByRole('button', { name: 'Remove from favourites' })).toBeTruthy();
  await press('Remove from favourites');
  expect(isFavourite(db, 'Overhead Press')).toBe(false);
  expect(screen.queryByText('Favourites')).toBeNull();
  expect(rows()).toEqual(before);
});

test('Add to session in the sheet adds once and opens the exercise', async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/search`);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'Lateral Raise');
  await press('More for Lateral Raise');
  const add = screen.getByRole('button', { name: 'Add to session' });
  await fireEvent.press(add);
  await fireEvent.press(add);
  expect(listSessionExercises(db, sid).map((e) => e.nameEn)).toEqual(['Lateral Raise']);
  expect(screen.getByText('Lateral Raise')).toBeTruthy();
  expect(screen.queryByLabelText('Search exercises')).toBeNull();
});

test("View details opens the exercise's library page", async () => {
  const { db, sid } = setup();
  await renderApp(db, `/session/${sid}/search`);
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'Lateral Raise');
  await press('More for Lateral Raise');
  await press('View details');
  expect(screen).toHavePathname(`/library/${exerciseId(db, 'Lateral Raise')}`);
});
