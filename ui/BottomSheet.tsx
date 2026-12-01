import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';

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

type Content = { title: string; subtitle?: string | null; actions: SheetAction[]; key: string };

const OPEN_MS = 250;
const CLOSE_MS = 200;

/**
 * The row menu sheet (boards `log / choose - row menu` and `- starred`, GYM-107). The dimmed area
 * fades in while the sheet slides up, and both go away the same way on close (GYM-167). While it
 * closes, the sheet keeps showing what it showed last, ignores taps and Back, and is hidden from
 * TalkBack.
 */
export function BottomSheet({ visible, title, subtitle, actions, onClose }: Props) {
  const [progress] = useState(() => new Animated.Value(0));
  const [sheetHeight, setSheetHeight] = useState(600);
  const [wasVisible, setWasVisible] = useState(visible);
  const [closing, setClosing] = useState(false);
  const [shown, setShown] = useState<Content | null>(null);

  // Adjusting state while rendering (React docs, "storing information from previous renders").
  if (wasVisible !== visible) {
    setWasVisible(visible);
    setClosing(!visible);
  }
  const key = JSON.stringify([title, subtitle, actions.map((a) => [a.label, a.icon])]);
  if (visible && shown?.key !== key) setShown({ title, subtitle, actions, key });

  useEffect(() => {
    if (!visible && !closing) return;
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? OPEN_MS : CLOSE_MS,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setClosing(false);
    });
    return () => animation.stop();
  }, [visible, closing, progress]);

  const content = visible ? { title, subtitle, actions } : shown;
  if ((!visible && !closing) || !content) return null;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [sheetHeight, 0] });
  return (
    <Modal
      transparent
      visible
      animationType="none"
      onRequestClose={visible ? onClose : undefined}
      testID="bottom-sheet"
    >
      <View
        style={styles.fill}
        pointerEvents={visible ? 'auto' : 'none'}
        accessibilityElementsHidden={!visible}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      >
        <Animated.View style={[styles.scrim, { opacity: progress }]}>
          <Pressable
            style={styles.fillAll}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          />
        </Animated.View>
        <Animated.View
          style={[styles.sheet, { transform: [{ translateY }] }]}
          onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
        >
          <View style={styles.handle} />
          <View style={styles.names}>
            <Text style={styles.title}>{content.title}</Text>
            {content.subtitle ? <Text variant="small">{content.subtitle}</Text> : null}
          </View>
          <View style={styles.divider} />
          {content.actions.map((a) => (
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
        </Animated.View>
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
    backgroundColor: colors.scrim,
  },
  fillAll: { flex: 1 },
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
