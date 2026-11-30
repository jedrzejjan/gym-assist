// Favourites first on the choose screens (GYM-107). Pure: it orders a list the data layer has
// already filtered and searched, so the screens only render the rows.
import { type Pattern, patternName, PATTERNS } from './catalogue';

export type ChooseRow<T> = { kind: 'header'; label: string } | { kind: 'exercise'; item: T };

type Favouritable = { nameEn: string; pattern: Pattern | null; isFavourite: boolean };

const byName = (a: Favouritable, b: Favouritable) => a.nameEn.localeCompare(b.nameEn, 'en');

/**
 * Starred exercises first, A–Z, under a header; then the rest in the order given, with no header.
 * `byPattern` (Full list and search): one "Favourites · <pattern>" group per pattern, in PATTERNS
 * order, Cardio last. `single` (a pattern list): one "Favourites" group. No favourites, no header.
 */
export function favouritesFirst<T extends Favouritable>(
  items: readonly T[],
  mode: 'byPattern' | 'single',
): ChooseRow<T>[] {
  const favourites = items.filter((i) => i.isFavourite);
  const rest = items
    .filter((i) => !i.isFavourite)
    .map((item) => ({ kind: 'exercise' as const, item }));
  if (favourites.length === 0) return rest;

  const groups: { label: string; items: T[] }[] =
    mode === 'single'
      ? [{ label: 'Favourites', items: favourites }]
      : [...PATTERNS, null].map((p) => ({
          label: `Favourites · ${patternName(p)}`,
          items: favourites.filter((f) => f.pattern === p),
        }));

  const rows: ChooseRow<T>[] = [];
  for (const g of groups) {
    if (g.items.length === 0) continue;
    rows.push({ kind: 'header', label: g.label });
    for (const item of [...g.items].sort(byName)) rows.push({ kind: 'exercise', item });
  }
  return [...rows, ...rest];
}
