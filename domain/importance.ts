// The trainer's importance scale (GYM-156): 1 lists first, 4 last. The seed sets a starting value
// for every exercise; the trainer can change it, and the library sync never does.
export type Importance = 1 | 2 | 3 | 4;

export const IMPORTANCES: readonly Importance[] = [1, 2, 3, 4];

const LABELS: Record<Importance, string> = {
  1: 'Most used',
  2: 'Often',
  3: 'Sometimes',
  4: 'Rarely used',
};

/** 2 → '2 · Often': the picker options and the value shown next to "Set importance". */
export function importanceText(i: Importance): string {
  return `${i} · ${LABELS[i]}`;
}
