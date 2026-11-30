/** The longest note on an exercise in a session (GYM-155, owner decision 2026-11-30). */
export const NOTE_MAX = 200;

/** A note as it is saved: trimmed, at most NOTE_MAX characters, null when blank. */
export function cleanNote(text: string): string | null {
  const t = text.trim().slice(0, NOTE_MAX).trim();
  return t === '' ? null : t;
}
