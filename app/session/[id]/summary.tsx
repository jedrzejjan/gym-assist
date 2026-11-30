import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteSession, sessionSummary } from '../../../data/history';
import { mutate, useDb, useLive } from '../../../data/live';
import { formatDayMonthYear } from '../../../domain/dates';
import { countsText } from '../../../domain/history';
import { formatSet } from '../../../domain/sets';
import { AppBar } from '../../../ui/AppBar';
import { Button } from '../../../ui/Button';
import { Dialog } from '../../../ui/Dialog';
import { NoteIcon } from '../../../ui/NoteIcon';
import { Screen } from '../../../ui/Screen';
import { Text } from '../../../ui/Text';
import { colors, fonts, sizes } from '../../../ui/theme';

/**
 * Board `history/session`: a finished session, read-only, with "Edit" (GYM-102: it opens the
 * session page in edit mode) and "Delete session". A draft is never shown here with them: it
 * has its own session page.
 */
export default function SessionSummary() {
  const db = useDb();
  const { id } = useLocalSearchParams<{ id: string }>();
  const summary = useLive((d) => sessionSummary(d, id), [id]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleting = useRef(false); // a double tap must not delete or go back twice
  if (!summary) return null; // e.g. just deleted, while going back
  const finished = summary.status === 'finished';

  const date = formatDayMonthYear(summary.date);
  const setCount = summary.exercises.reduce((n, e) => n + e.sets.length, 0);

  const remove = () => {
    if (deleting.current) return;
    deleting.current = true;
    setConfirmDelete(false);
    mutate(db, (tx) => deleteSession(tx, id));
    router.back();
  };

  return (
    <Screen
      header={<AppBar title={date} back={{ label: '‹ History', onPress: () => router.back() }} />}
      footer={
        finished ? (
          <>
            <Button label="Edit" onPress={() => router.push(`/session/${id}`)} />
            <Button
              label="Delete session"
              variant="secondary"
              onPress={() => setConfirmDelete(true)}
            />
          </>
        ) : undefined
      }
    >
      <View style={styles.list}>
        {summary.exercises.map((e) => (
          <View key={e.id} style={styles.card}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{e.nameEn}</Text>
              {e.note ? <NoteIcon label="Note" /> : null}
            </View>
            {e.namePl ? <Text variant="small">{e.namePl}</Text> : null}
            <Text style={styles.sets}>
              {e.sets.length > 0
                ? e.sets.map((s) => formatSet(s, e.usesBodyweight)).join(' · ')
                : '-'}
            </Text>
            {e.note ? (
              <Text variant="small" style={styles.note}>
                {e.note}
              </Text>
            ) : null}
          </View>
        ))}
        {finished ? <Text variant="small">Read-only. Tap Edit to change this session.</Text> : null}
      </View>
      <Dialog
        visible={confirmDelete}
        title="Delete this session? This cannot be undone."
        message={`${date} · ${countsText(summary.exercises.length, setCount)}`}
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: sizes.gutter, gap: 12 },
  card: {
    backgroundColor: colors.white,
    borderRadius: sizes.tileRadius,
    padding: sizes.gutter,
    gap: 2,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { marginTop: 8 },
  name: { fontFamily: fonts.semibold, fontSize: sizes.body, color: colors.navy },
  sets: { marginTop: 8, color: colors.slate },
});
