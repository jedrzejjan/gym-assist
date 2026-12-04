import { StyleSheet, View } from 'react-native';

import { colors } from './theme';

type Props = {
  /** Crossed out: "hidden" / "Hide exercise". Open: "Unhide exercise". */
  crossed?: boolean;
  color?: string;
  /** What a screen reader says; without it the icon is decoration only. */
  label?: string;
};

/**
 * The eye and crossed eye of the GYM-156 boards, drawn with Views like the note icon (GYM-155):
 * text has no eye character, and the owner chose no icon library (2026-12-01).
 */
export function EyeIcon({ crossed = false, color = colors.blue, label }: Props) {
  return (
    <View
      style={styles.box}
      accessible={label !== undefined}
      accessibilityLabel={label}
      accessibilityRole={label !== undefined ? 'image' : undefined}
    >
      <View style={[styles.lid, { borderColor: color }]} />
      <View style={[styles.pupil, { borderColor: color }]} />
      {crossed ? <View style={[styles.slash, { backgroundColor: color }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  lid: {
    position: 'absolute',
    width: 18,
    height: 11,
    borderWidth: 1.8,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
  },
  pupil: { position: 'absolute', width: 6, height: 6, borderRadius: 3, borderWidth: 1.8 },
  slash: {
    position: 'absolute',
    width: 22,
    height: 1.8,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
});
