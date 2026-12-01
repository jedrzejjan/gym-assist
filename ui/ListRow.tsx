import { Pressable, StyleSheet, View } from 'react-native';

import { EyeIcon } from './EyeIcon';
import { Text } from './Text';
import { colors, fonts, sizes } from './theme';

type Props = {
  title: string;
  subtitle?: string;
  /** A small mark next to the title, e.g. "me". */
  tag?: string;
  onPress?: () => void;
  /** Shown as a button that can't be used now (e.g. a pattern with no exercises). */
  disabled?: boolean;
  /** What a screen reader says instead of the title and subtitle. */
  accessibilityLabel?: string;
  /** An orange ★ before the title: a favourite exercise (GYM-107). */
  starred?: boolean;
  /** A ⋮ button at the right end that opens the row's menu (GYM-107). */
  onMore?: () => void;
  /** A hidden exercise in the Library with "Show hidden" on (GYM-156): grey, with a crossed eye. */
  hidden?: boolean;
};

export function ListRow({
  title,
  subtitle,
  tag,
  onPress,
  disabled = false,
  accessibilityLabel,
  starred = false,
  onMore,
  hidden = false,
}: Props) {
  const marks = [starred && 'favourite', hidden && 'hidden'].filter(Boolean).join(', ');
  const label =
    accessibilityLabel ??
    (marks ? [`${title}, ${marks}`, subtitle].filter(Boolean).join(', ') : undefined);
  const main = (
    <Pressable
      accessibilityRole={onPress || disabled ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      onPress={disabled ? undefined : onPress}
      disabled={disabled || !onPress}
      style={onMore ? [styles.content, styles.withMore] : [styles.row, styles.content]}
    >
      <View style={styles.titleLine}>
        {starred ? (
          <Text style={styles.star} accessible={false}>
            ★
          </Text>
        ) : null}
        {hidden ? <EyeIcon crossed color={colors.muted} /> : null}
        <Text style={[styles.title, hidden && styles.muted]}>{title}</Text>
        {hidden ? <Text style={[styles.hiddenTag, styles.muted]}>hidden</Text> : null}
        {tag ? <Text style={styles.tag}>{tag}</Text> : null}
      </View>
      {subtitle ? (
        <Text variant="small" style={hidden ? styles.muted : undefined}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
  if (!onMore) return main;
  return (
    <View style={[styles.row, styles.split]}>
      {main}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`More for ${title}`}
        onPress={onMore}
        style={styles.more}
      >
        <Text style={styles.moreText}>⋮</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 72,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  content: { paddingHorizontal: sizes.gutter, justifyContent: 'center' },
  // The text stops before the ⋮ button, so a long name wraps instead of running under it.
  withMore: { flex: 1, minHeight: 72, paddingRight: 0 },
  split: { flexDirection: 'row', alignItems: 'stretch' },
  more: {
    width: sizes.minTap,
    minHeight: sizes.minTap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { fontSize: 22, color: colors.slate },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  star: { fontSize: sizes.body, color: colors.star },
  title: { fontFamily: fonts.semibold, fontSize: sizes.body, color: colors.navy, flexShrink: 1 },
  muted: { color: colors.muted },
  hiddenTag: { fontSize: sizes.small },
  tag: {
    fontSize: sizes.small,
    color: colors.white,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 8,
    overflow: 'hidden',
  },
});
