import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from './Text';
import { colors, fonts, sizes } from './theme';

type Props = { value: string; onChangeText: (t: string) => void; max: number };

/** The "Note" box with its "<n> / <max>" counter (board `log / exercise - note`, GYM-155). */
export function NoteField({ value, onChangeText, max }: Props) {
  return (
    <View style={styles.box}>
      <Text variant="label">Note</Text>
      <TextInput
        accessibilityLabel="Note"
        value={value}
        onChangeText={onChangeText}
        maxLength={max}
        multiline
        placeholder="Add a note (optional)"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Text variant="small" style={styles.counter}>{`${value.length} / ${max}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  input: {
    minHeight: sizes.minTap,
    padding: 0,
    fontFamily: fonts.regular,
    fontSize: sizes.body,
    color: colors.navy,
    textAlignVertical: 'top',
  },
  counter: { alignSelf: 'flex-end' },
});
