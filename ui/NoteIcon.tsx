import { StyleSheet, View } from 'react-native';

import { colors } from './theme';

/**
 * The notepad-and-pencil icon of the GYM-155 boards: three lines of text and a slanted pencil,
 * drawn with Views (in the style of Material Symbols "edit_note"), so no icon library is needed.
 */
export function NoteIcon({ label }: { label?: string }) {
  return (
    <View
      style={styles.box}
      accessible={label !== undefined}
      accessibilityLabel={label}
      accessibilityRole={label !== undefined ? 'image' : undefined}
    >
      <View style={[styles.line, { top: 3, width: 12 }]} />
      <View style={[styles.line, { top: 8, width: 12 }]} />
      <View style={[styles.line, { top: 13, width: 7 }]} />
      <View style={styles.pencil} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 20, height: 20 },
  line: { position: 'absolute', left: 1, height: 2, backgroundColor: colors.accent },
  pencil: {
    position: 'absolute',
    left: 9,
    top: 12,
    width: 11,
    height: 3.5,
    backgroundColor: colors.accent,
    transform: [{ rotate: '-45deg' }],
  },
});
