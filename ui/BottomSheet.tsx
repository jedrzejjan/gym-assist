import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { colors, fonts, sizes } from './theme';

export type SheetAction = { label: string; icon?: '☆' | '★'; onPress: () => void };

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string | null;
  actions: SheetAction[];
  /** Tapping the dimmed area or the Android back button. There's no Cancel row. */
  onClose: () => void;
};

/** The row menu sheet (boards `log / choose - row menu` and `- starred`, GYM-107). */
export function BottomSheet({ visible, title, subtitle, actions, onClose }: Props) {
  if (!visible) return null;
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose} testID="bottom-sheet">
      <View style={styles.fill}>
        <Pressable
          style={styles.scrim}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
        />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.names}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text variant="small">{subtitle}</Text> : null}
          </View>
          <View style={styles.divider} />
          {actions.map((a) => (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              onPress={a.onPress}
              style={styles.action}
            >
              <Text style={styles.actionText}>
                {a.icon ? <Text style={styles.icon}>{`${a.icon} `}</Text> : null}
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(148, 163, 184, 0.5)',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: sizes.tileRadius,
    borderTopRightRadius: sizes.tileRadius,
    paddingTop: 12,
    paddingBottom: 16,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.onNavy,
  },
  names: { paddingHorizontal: sizes.gutter, paddingVertical: 8, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 18, color: colors.navy },
  divider: { height: 1, backgroundColor: colors.line },
  action: { minHeight: 52, justifyContent: 'center', paddingHorizontal: sizes.gutter },
  actionText: { fontSize: sizes.body, color: colors.navy },
  icon: { color: colors.star },
});
