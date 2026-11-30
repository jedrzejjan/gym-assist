import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Screen } from './Screen';
import { Text } from './Text';
import { sizes } from './theme';

/** The first lines of the stack: enough to find the cause, short enough for a screenshot. */
const STACK_LINES = 8;

export function errorText(error: Error): string {
  const stack = (error.stack ?? '')
    .split('\n')
    .filter((line) => line.trim().startsWith('at ') || line.includes('@'))
    .slice(0, STACK_LINES)
    .join('\n');
  return [`${error.name}: ${error.message}`, stack].filter(Boolean).join('\n');
}

/**
 * Shown instead of closing the app when it hits an unexpected error (GYM-158), so the trainer
 * can send a screenshot. Same layout as the migration error screen.
 */
export function AppError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <Screen footer={<Button label="Try again" onPress={onRetry} />}>
      <View style={styles.body}>
        <Text variant="title">Something went wrong</Text>
        <Text>
          The app stopped what it was doing. Your saved data is safe. Take a screenshot of this
          screen and report it, then tap Try again.
        </Text>
        <Text variant="small" selectable>
          {errorText(error)}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: sizes.gutter, paddingTop: 120, gap: 24 },
});
