import { StyleSheet } from 'react-native';

import { Text } from './Text';
import { colors, fonts, sizes } from './theme';

/** A small header row inside a list, e.g. "Favourites · Push" (GYM-107). */
export function ListHeader({ label }: { label: string }) {
  return (
    <Text style={styles.header} accessibilityRole="header">
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  header: {
    fontFamily: fonts.semibold,
    fontSize: sizes.small,
    color: colors.slate,
    paddingHorizontal: sizes.gutter,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
