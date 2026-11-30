import { BottomSheet, type SheetAction } from './BottomSheet';

type SheetExercise = { nameEn: string; namePl: string | null; isFavourite: boolean };

type Props<T extends SheetExercise> = {
  /** The exercise whose ⋮ was tapped; null keeps the sheet closed. */
  exercise: T | null;
  onAdd: (e: T) => void;
  /** "Modify exercise" (GYM-157); the action shows only when given. */
  onModify?: (e: T) => void;
  onDetails: (e: T) => void;
  onToggleFavourite: (e: T) => void;
  onClose: () => void;
};

/**
 * The row menu of the choose screens (boards `log / choose - row menu`, `- starred`, `- modify`):
 * Add to session · Modify exercise · View details · Add to / Remove from favourites. Every action
 * closes the sheet first. One component, so both choose screens show the same sheet.
 */
export function ExerciseSheet<T extends SheetExercise>({
  exercise,
  onAdd,
  onModify,
  onDetails,
  onToggleFavourite,
  onClose,
}: Props<T>) {
  const run = (handler: (e: T) => void) => () => {
    if (!exercise) return;
    onClose();
    handler(exercise);
  };
  const actions: SheetAction[] = exercise
    ? [
        { label: 'Add to session', onPress: run(onAdd) },
        ...(onModify ? [{ label: 'Modify exercise', onPress: run(onModify) }] : []),
        { label: 'View details', onPress: run(onDetails) },
        {
          label: exercise.isFavourite ? 'Remove from favourites' : 'Add to favourites',
          icon: exercise.isFavourite ? '★' : '☆',
          onPress: run(onToggleFavourite),
        },
      ]
    : [];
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
