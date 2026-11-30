import { type ChooseRow, favouritesFirst } from '../favourites';
import type { Pattern } from '../catalogue';

type Item = { nameEn: string; pattern: Pattern | null; isFavourite: boolean };
const ex = (nameEn: string, pattern: Pattern | null, isFavourite = false): Item => ({
  nameEn,
  pattern,
  isFavourite,
});
const show = (rows: ChooseRow<Item>[]) =>
  rows.map((r) => (r.kind === 'header' ? `# ${r.label}` : r.item.nameEn));

test('no favourites: exercise rows only, input order kept', () => {
  const items = [ex('Zercher Squat', 'KD'), ex('Bench Press', 'Push')];
  expect(show(favouritesFirst(items, 'single'))).toEqual(['Zercher Squat', 'Bench Press']);
  expect(show(favouritesFirst(items, 'byPattern'))).toEqual(['Zercher Squat', 'Bench Press']);
});

test('single: "Favourites" header, favourites A–Z, then the rest in input order', () => {
  const items = [
    ex('Push Press', 'Push'),
    ex('Overhead Press', 'Push', true),
    ex('Arnold Press', 'Push'),
    ex('Lateral Raise', 'Push', true),
  ];
  expect(show(favouritesFirst(items, 'single'))).toEqual([
    '# Favourites',
    'Lateral Raise',
    'Overhead Press',
    'Push Press',
    'Arnold Press',
  ]);
});

test('byPattern: groups in PATTERNS order, then Cardio, A–Z inside', () => {
  const items = [
    ex('Rower', null, true),
    ex('Pull-Up', 'Pull', true),
    ex('Overhead Press', 'Push', true),
    ex('Back Squat', 'KD', true),
    ex('Bench Press', 'Push', true),
    ex('Deadlift', 'HD'),
  ];
  expect(show(favouritesFirst(items, 'byPattern'))).toEqual([
    '# Favourites · Knee dominant',
    'Back Squat',
    '# Favourites · Push',
    'Bench Press',
    'Overhead Press',
    '# Favourites · Pull',
    'Pull-Up',
    '# Favourites · Cardio',
    'Rower',
    'Deadlift',
  ]);
});

test('a favourite keeps its object', () => {
  const fav = { ...ex('Bench Press', 'Push', true), matchedAlias: 'flat bench' };
  const rows = favouritesFirst([fav], 'single');
  expect(rows[1]).toEqual({ kind: 'exercise', item: fav });
  expect(rows[1].kind === 'exercise' && rows[1].item).toBe(fav);
});
