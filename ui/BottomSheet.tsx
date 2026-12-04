import { type ReactElement, useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { colors, fonts, sizes } from './theme';

export type SheetAction = {
  label: string;
  /** A text sign (＋ ✎ ⓘ ☆ ★ ⇅, like the favourite ★) or a drawn icon, before the label. */
  icon?: string | ReactElement;
  iconColor?: string;
  /** The label's colour when it isn't navy (the blue "Unhide exercise", GYM-156). */
  color?: string;
  /** Shown at the right, e.g. "2 · Often" next to "Set importance". */
  value?: string;
  /** A › at the right end: the action opens another screen or sheet. */
  chevron?: boolean;
  /** The current option in a picker sheet: highlighted, with a ✓ (the importance picker). */
  selected?: boolean;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string | null;
  actions: SheetAction[];
  /** A small hint under the actions ("Lists sort by importance, 1 first"). */
  footer?: string;
  /** Tapping the dimmed area or the Android back button. There's no Cancel row. */
  onClose: () => void;
};

type Content = {
  title: string;
  subtitle?: string | null;
  actions: SheetAction[];
  footer?: string;
  key: string;
};

const OPEN_MS = 250;
const CLOSE_MS = 200;

/**
 * The row menu sheet (GYM-107; board `log / choose - row menu - hide and importance`, GYM-156):
 * each action is a row with an icon, a line between rows, and an optional value and › at the
 * right, so it reads as tappable. The dimmed area fades in while the sheet slides up, and both go
 * away the same way on close (GYM-167). While it closes, the sheet keeps showing what it showed
 * last, ignores taps and Back, and is hidden from TalkBack.
 */
export function BottomSheet({ visible, title, subtitle, actions, footer, onClose }: Props) {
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
  const key = JSON.stringify([
    title,
    subtitle,
    footer,
    actions.map((a) => [
      a.label,
      typeof a.icon === 'string' ? a.icon : Boolean(a.icon),
      a.value,
      a.selected,
      a.chevron,
      a.color,
    ]),
  ]);
  if (visible && shown?.key !== key) setShown({ title, subtitle, actions, footer, key });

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

  const content = visible ? { title, subtitle, actions, footer } : shown;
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
          {content.actions.map((a, i) => (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              accessibilityLabel={a.value ? `${a.label}, ${a.value}` : a.label}
              accessibilityState={a.selected ? { selected: true } : undefined}
              onPress={a.onPress}
              style={({ pressed }) => [
                styles.action,
                i > 0 && styles.actionLine,
                (a.selected || pressed) && styles.actionOn,
              ]}
            >
              {a.icon !== undefined ? (
                <View style={styles.iconBox} accessible={false}>
                  {typeof a.icon === 'string' ? (
                    <Text style={[styles.icon, { color: a.iconColor ?? colors.slate }]}>
                      {a.icon}
                    </Text>
                  ) : (
                    a.icon
                  )}
                </View>
              ) : null}
              <Text
                style={[
                  styles.actionText,
                  a.selected && styles.actionTextOn,
                  a.color ? { color: a.color } : null,
                ]}
              >
                {a.label}
              </Text>
              {a.value ? <Text style={styles.value}>{a.value}</Text> : null}
              {a.selected ? <Text style={styles.check}>✓</Text> : null}
              {a.chevron ? <Text style={styles.chevron}>›</Text> : null}
            </Pressable>
          ))}
          {content.footer ? (
            <Text variant="small" style={styles.footer}>
              {content.footer}
            </Text>
          ) : null}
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
  action: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: sizes.gutter,
  },
  actionLine: { borderTopWidth: 1, borderTopColor: colors.line },
  actionOn: { backgroundColor: colors.line },
  iconBox: { width: 24, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 20, lineHeight: 24 },
  actionText: { flex: 1, fontSize: sizes.body, color: colors.navy },
  actionTextOn: { fontFamily: fonts.semibold },
  value: { fontSize: sizes.body, color: colors.slate },
  check: { fontSize: 18, color: colors.navy },
  chevron: { fontSize: 22, color: colors.muted },
  footer: { paddingHorizontal: sizes.gutter, paddingTop: 12 },
});
