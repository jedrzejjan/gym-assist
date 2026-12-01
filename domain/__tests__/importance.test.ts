// The trainer's importance scale (GYM-156).
import { IMPORTANCES, importanceText } from '../importance';

test('four levels with their labels, 1 first', () => {
  expect(IMPORTANCES).toEqual([1, 2, 3, 4]);
  expect(IMPORTANCES.map(importanceText)).toEqual([
    '1 · Most used',
    '2 · Often',
    '3 · Sometimes',
    '4 · Rarely used',
  ]);
});
