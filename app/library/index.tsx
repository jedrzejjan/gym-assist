import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Switch, View } from 'react-native';

import {
  type ExerciseListItem,
  listExercises,
  setHidden,
  setImportance,
} from '../../data/exercises';
import { mutate, useDb, useLive } from '../../data/live';
import { libraryRowText, type Pattern, patternName, PATTERNS } from '../../domain/catalogue';
import { AppBar } from '../../ui/AppBar';
import { Button } from '../../ui/Button';
import { Chips } from '../../ui/Chips';
import { ExerciseSheet } from '../../ui/ExerciseSheet';
import { ImportanceSheet } from '../../ui/ImportanceSheet';
import { ListRow } from '../../ui/ListRow';
import { Screen } from '../../ui/Screen';
import { SearchField } from '../../ui/SearchField';
import { Text } from '../../ui/Text';
import { colors, sizes } from '../../ui/theme';

type Filter = Pattern | 'all';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...PATTERNS.map((p) => ({ value: p as Filter, label: patternName(p) })),
];

/**
 * Board `library / list` (GYM-149): All plus the 5 patterns, a search over English and Polish
 * names and aliases, the most common exercises first. About 770 rows, so a virtualized list: only
 * the rows on screen are rendered. "Show hidden" lists the hidden exercises too, greyed out, and
 * each row's ⋮ opens View details · Set importance · Hide/Unhide (boards `library / list - show
 * hidden` and `- row menu - hidden`, GYM-156).
 */
export default function Library() {
  const db = useDb();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [sheetFor, setSheetFor] = useState<ExerciseListItem | null>(null);
  const [importanceFor, setImportanceFor] = useState<ExerciseListItem | null>(null);
  const exercises = useLive(
    (d) =>
      listExercises(d, {
        pattern: filter === 'all' ? undefined : filter,
        search,
        includeHidden: showHidden,
      }),
    [filter, search, showHidden],
  );

  return (
    <Screen
      scroll={false}
      header={
        <AppBar title="Exercise library" back={{ label: '‹ Home', onPress: () => router.back() }} />
      }
      footer={<Button label="+ Add exercise" onPress={() => router.push('/library/add')} />}
    >
      <View style={styles.controls}>
        <SearchField label="Search exercises" value={search} onChangeText={setSearch} />
        <Chips
          options={FILTERS}
          value={filter}
          onChange={(v) => setFilter(v ?? 'all')}
          clearable={false}
          scroll
        />
        <View style={styles.switchRow}>
          <Text>Show hidden</Text>
          <Switch
            accessibilityLabel="Show hidden"
            value={showHidden}
            onValueChange={setShowHidden}
            trackColor={{ false: colors.line, true: colors.accent }}
            thumbColor={colors.white}
          />
        </View>
      </View>
      <FlatList
        data={exercises}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        renderItem={({ item: e }) => (
          <ListRow
            title={e.nameEn}
            subtitle={libraryRowText(e)}
            hidden={e.isHidden}
            onPress={() => router.push(`/library/${e.id}`)}
            onMore={() => setSheetFor(e)}
          />
        )}
        ListEmptyComponent={
          search.trim() !== '' ? (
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
        onDetails={(e) => router.push(`/library/${e.id}`)}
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
  controls: { padding: sizes.gutter, gap: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: sizes.minTap,
  },
  empty: { padding: sizes.gutter, gap: 8 },
});
