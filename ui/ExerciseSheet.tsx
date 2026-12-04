import { type Importance, importanceText } from '../domain/importance';
import { BottomSheet, type SheetAction } from './BottomSheet';
import { EyeIcon } from './EyeIcon';
import { colors } from './theme';

type SheetExercise = {
  nameEn: string;
  namePl: string | null;
  isFavourite: boolean;
  isHidden: boolean;
  importance: number;
};

type Props<T extends SheetExercise> = {
  /** The exercise whose ⋮ was tapped; null keeps the sheet closed. */
  exercise: T | null;
  /** "Add to session": the choose screens only (the Library has no session). */
  onAdd?: (e: T) => void;
  /** "Modify exercise" (GYM-157); the action shows only when given. */
  onModify?: (e: T) => void;
  onDetails: (e: T) => void;
  /** "Add to / Remove from favourites": the choose screens only. */
  onToggleFavourite?: (e: T) => void;
  /** "Set importance" (GYM-156): opens the importance picker. */
  onSetImportance: (e: T) => void;
  /** "Hide exercise" / "Unhide exercise" (GYM-156). */
  onToggleHidden: (e: T) => void;
  onClose: () => void;
};

/**
 * The ⋮ row menu (boards `log / choose - row menu - hide and importance` and `library / list -
 * row menu - hidden`, GYM-156). Choose screens: Add to session · Modify exercise · View details ·
 * Add to favourites · Set importance · Hide exercise. Library: View details · Set importance ·
 * Hide or Unhide exercise. Every action closes the sheet first. Icons are text signs like the
 * favourite ★; the eyes are drawn (owner decision, 2026-12-01).
 */
export function ExerciseSheet<T extends SheetExercise>({
  exercise,
  onAdd,
  onModify,
  onDetails,
  onToggleFavourite,
  onSetImportance,
  onToggleHidden,
  onClose,
}: Props<T>) {
  const run = (handler: (e: T) => void) => () => {
    if (!exercise) return;
    onClose();
    handler(exercise);
  };
  const actions: SheetAction[] = [];
  if (exercise) {
    if (onAdd) actions.push({ label: 'Add to session', icon: '+', onPress: run(onAdd) });
    if (onModify) actions.push({ label: 'Modify exercise', icon: '✎', onPress: run(onModify) });
    actions.push({ label: 'View details', icon: 'ⓘ', chevron: true, onPress: run(onDetails) });
    if (onToggleFavourite) {
      actions.push({
        label: exercise.isFavourite ? 'Remove from favourites' : 'Add to favourites',
        icon: exercise.isFavourite ? '★' : '☆',
        iconColor: colors.star,
        onPress: run(onToggleFavourite),
      });
    }
    actions.push({
      label: 'Set importance',
      icon: '⇅',
      value: importanceText(exercise.importance as Importance),
      chevron: true,
      onPress: run(onSetImportance),
    });
    actions.push(
      exercise.isHidden
        ? {
            label: 'Unhide exercise',
            icon: <EyeIcon />,
            color: colors.blue,
            onPress: run(onToggleHidden),
          }
        : { label: 'Hide exercise', icon: <EyeIcon crossed />, onPress: run(onToggleHidden) },
    );
  }
  return (
    <BottomSheet
      visible={exercise !== null}
      title={exercise?.nameEn ?? ''}
      subtitle={exercise?.namePl}
      actions={actions}
      onClose={onClose}
    />
  );
}
