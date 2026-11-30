import { cleanNote, NOTE_MAX } from '../notes';

describe('cleanNote (GYM-155)', () => {
  test('trims the note', () => {
    expect(cleanNote('  knee pain  ')).toBe('knee pain');
  });

  test('a blank note is null', () => {
    expect(cleanNote('')).toBeNull();
    expect(cleanNote('   \n ')).toBeNull();
  });

  test('a note longer than 200 characters is cut to 200', () => {
    expect(NOTE_MAX).toBe(200);
    expect(cleanNote('a'.repeat(250))).toBe('a'.repeat(200));
  });
});
