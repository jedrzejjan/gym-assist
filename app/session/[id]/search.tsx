import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import {
  type ExerciseListItem,
  listExercises,
  setFavourite,
  setHidden,
  setImportance,
} from '../../../data/exercises';
import { mutate, useDb, useLive } from '../../../data/live';
import { addExerciseToSession, sessionWriteOptions } from '../../../data/sessions';
import { chooseRowText } from '../../../domain/catalogue';
import { type ChooseRow, favouritesFirst } from '../../../domain/favourites';
import { AppBar } from '../../../ui/AppBar';
import { ExerciseSheet } from '../../../ui/ExerciseSheet';
import { ImportanceSheet } from '../../../ui/ImportanceSheet';
import { ListHeader } from '../../../ui/ListHeader';
import { ListRow } from '../../../ui/ListRow';
import { Screen } from '../../../ui/Screen';
import { SearchField } from '../../../ui/SearchField';
import { Text } from '../../../ui/Text';
import { sizes } from '../../../ui/theme';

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
  // The exercise whose importance picker is open (GYM-156).
  const [importanceFor, setImportanceFor] = useState<ExerciseListItem | null>(null);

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
            <ListHeader label={r.label} />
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
      <ExerciseSheet
        exercise={sheetFor}
        onAdd={(e) => choose(e.id)}
        onModify={(e) =>
          router.push(`/library/add?basedOn=${e.id}&returnTo=session&sessionId=${id}`)
        }
        onDetails={(e) => router.push(`/library/${e.id}`)}
        onToggleFavourite={(e) => mutate(db, (tx) => setFavourite(tx, e.id, !e.isFavourite))}
        onSetImportance={setImportanceFor}
        onToggleHidden={(e) => mutate(db, (tx) => setHidden(tx, e.id, !e.isHidden))}
        onClose={() => setSheetFor(null)}
      />
      <ImportanceSheet
        exercise={importanceFor}
        onPick={(e, i) => mutate(db, (tx) => setImportance(tx, e.id, i))}
        onClose={() => setImportanceFor(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { padding: sizes.gutter, gap: 8 },
  empty: { padding: sizes.gutter, gap: 8 },
});
