import { type Importance, IMPORTANCES, importanceText } from '../domain/importance';
import { BottomSheet } from './BottomSheet';

type Props<T extends { nameEn: string; importance: number }> = {
  /** The exercise whose importance is being set; null keeps the sheet closed. */
  exercise: T | null;
  onPick: (e: T, importance: Importance) => void;
  onClose: () => void;
};

/**
 * Board `log / choose - set importance` (GYM-156): 1 · Most used … 4 · Rarely used, the current
 * one ticked. A pick saves and closes; tapping outside or Back closes without a change.
 */
export function ImportanceSheet<T extends { nameEn: string; importance: number }>({
  exercise,
  onPick,
  onClose,
}: Props<T>) {
  return (
    <BottomSheet
      visible={exercise !== null}
      title="Set importance"
      subtitle={exercise?.nameEn}
      footer="Lists sort by importance, 1 first"
      actions={
        exercise
          ? IMPORTANCES.map((i) => ({
              label: importanceText(i),
              selected: exercise.importance === i,
              onPress: () => {
                onClose();
                onPick(exercise, i);
              },
            }))
          : []
      }
      onClose={onClose}
    />
  );
}
