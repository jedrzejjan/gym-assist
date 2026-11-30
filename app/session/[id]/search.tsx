import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { type ExerciseListItem, listExercises, setFavourite } from '../../../data/exercises';
import { mutate, useDb, useLive } from '../../../data/live';
import { addExerciseToSession, sessionWriteOptions } from '../../../data/sessions';
import { chooseRowText } from '../../../domain/catalogue';
import { type ChooseRow, favouritesFirst } from '../../../domain/favourites';
import { AppBar } from '../../../ui/AppBar';
import { BottomSheet } from '../../../ui/BottomSheet';
import { ListRow } from '../../../ui/ListRow';
import { Screen } from '../../../ui/Screen';
import { SearchField } from '../../../ui/SearchField';
import { Text } from '../../../ui/Text';
import { colors, fonts, sizes } from '../../../ui/theme';

/**
 * Boards `log / choose - search` and `- search no results` (GYM-149): English and Polish names and
 * other names (aliases, with an "also: …" note), best match first, then the most common.
 */
export default function SearchExercises() {
  const db = useDb();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [search, setSearch] = useState('');
  const exercises = useLive((d) => listExercises(d, { search }), [search]);
  const searching = search.trim() !== '';
  const choosing = useRef(false); // a double tap must not add the exercise twice
  const rows = favouritesFirst(exercises, 'byPattern');
  // The exercise whose ⋮ sheet is open (GYM-107).
  const [sheetFor, setSheetFor] = useState<ExerciseListItem | null>(null);

  const choose = (exerciseId: string) => {
    if (choosing.current) return;
    choosing.current = true;
    let seId: string;
    try {
      seId = mutate(
        db,
        (tx) => addExerciseToSession(tx, id, exerciseId),
        sessionWriteOptions(db, id),
      );
    } catch (e) {
      choosing.current = false; // let the trainer try again
      throw e;
    }
    // Leave the choose pages behind: back from the exercise returns to the session page.
    router.dismissTo(`/session/${id}`);
    router.push(`/session/${id}/exercise/${seId}`);
  };

  const e = sheetFor;
  const sheetActions = e
    ? [
        {
          label: 'Add to session',
          onPress: () => {
            setSheetFor(null);
            choose(e.id);
          },
        },
        {
          label: 'View details',
          onPress: () => {
            setSheetFor(null);
            router.push(`/library/${e.id}`);
          },
        },
        {
          label: e.isFavourite ? 'Remove from favourites' : 'Add to favourites',
          icon: e.isFavourite ? ('★' as const) : ('☆' as const),
          onPress: () => {
            setSheetFor(null);
            mutate(db, (tx) => setFavourite(tx, e.id, !e.isFavourite));
          },
        },
      ]
    : [];

  return (
    <Screen
      scroll={false}
      header={
        <AppBar title="All exercises" back={{ label: '‹ Session', onPress: () => router.back() }} />
      }
    >
      <View style={styles.controls}>
        <SearchField label="Search exercises" value={search} onChangeText={setSearch} />
        {searching && exercises.length > 0 ? (
          <Text variant="small" accessibilityLiveRegion="polite">
            {exercises.length === 1 ? '1 result' : `${exercises.length} results`}
          </Text>
        ) : null}
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r: ChooseRow<ExerciseListItem>) =>
          r.kind === 'header' ? `header:${r.label}` : r.item.id
        }
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        renderItem={({ item: r }) =>
          r.kind === 'header' ? (
            <Text style={styles.header} accessibilityRole="header">
              {r.label}
            </Text>
          ) : (
            <ListRow
              title={r.item.nameEn}
              subtitle={chooseRowText(r.item)}
              starred={r.item.isFavourite}
              onPress={() => choose(r.item.id)}
              onMore={() => setSheetFor(r.item)}
            />
          )
        }
        ListEmptyComponent={
          searching ? (
            <View style={styles.empty}>
              <Text>{`No exercises match "${search.trim()}".`}</Text>
              <Text variant="small">
                Check the spelling, or try another name, in English or Polish.
              </Text>
            </View>
          ) : undefined
        }
      />
      <BottomSheet
        visible={sheetFor !== null}
        title={sheetFor?.nameEn ?? ''}
        subtitle={sheetFor?.namePl}
        actions={sheetActions}
        onClose={() => setSheetFor(null)}
      />
    </Screen>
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
  controls: { padding: sizes.gutter, gap: 8 },
  empty: { padding: sizes.gutter, gap: 8 },
});
