// The row menu sheet's open and close (ui/BottomSheet, GYM-107; animated close in GYM-167).
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { BottomSheet, type SheetAction } from '../../ui/BottomSheet';

const actions = (onPress = jest.fn()): SheetAction[] => [{ label: 'View details', onPress }];

test('while it closes, the sheet keeps its last title, hides its actions, then goes', async () => {
  const onClose = jest.fn();
  const { rerender } = await render(
    <BottomSheet visible title="Lateral Raise" actions={actions()} onClose={onClose} />,
  );
  expect(screen.getByRole('button', { name: 'View details' })).toBeTruthy();

  // The screen clears the content the moment it closes the sheet (as ExerciseSheet does).
  await rerender(<BottomSheet visible={false} title="" actions={[]} onClose={onClose} />);
  expect(screen.getByTestId('bottom-sheet')).toBeTruthy();
  expect(screen.getByText('Lateral Raise', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'View details' })).toBeNull();
  // Android Back during the close does nothing more.
  await fireEvent(screen.getByTestId('bottom-sheet'), 'requestClose');
  expect(onClose).not.toHaveBeenCalled();

  await waitFor(() => expect(screen.queryByTestId('bottom-sheet')).toBeNull(), { timeout: 3000 });
});

test('opening again during the close shows the new content and stays open', async () => {
  const onClose = jest.fn();
  const { rerender } = await render(
    <BottomSheet visible title="Lateral Raise" actions={actions()} onClose={onClose} />,
  );
  await rerender(<BottomSheet visible={false} title="" actions={[]} onClose={onClose} />);
  await rerender(<BottomSheet visible title="Bench Press" actions={actions()} onClose={onClose} />);

  expect(screen.getByText('Bench Press')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'View details' })).toBeTruthy();
  // Still open after the close animation would have ended.
  await new Promise((r) => setTimeout(r, 400));
  expect(screen.getByText('Bench Press')).toBeTruthy();
  await fireEvent(screen.getByTestId('bottom-sheet'), 'requestClose');
  expect(onClose).toHaveBeenCalledTimes(1);
});
