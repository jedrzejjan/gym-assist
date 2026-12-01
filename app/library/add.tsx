import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addCustomExercise, DuplicateNameError, foldName, getExercise } from '../../data/exercises';
import { mutate, useDb } from '../../data/live';
import { addExerciseToSession } from '../../data/sessions';
import {
  EQUIPMENT,
  type Equipment,
  equipmentName,
  type Level,
  levelName,
  LEVELS,
  type Muscle,
  muscleName,
  MUSCLES,
  type Pattern,
  patternName,
  PATTERNS,
  SUBCATEGORIES,
  type Subcategory,
  subcategoryName,
  TRAINING_TYPES,
  type TrainingType,
} from '../../domain/catalogue';
import { AppBar } from '../../ui/AppBar';
import { Button } from '../../ui/Button';
import { Chips } from '../../ui/Chips';
import { MultiSelect } from '../../ui/MultiSelect';
import { Screen } from '../../ui/Screen';
import { Select } from '../../ui/Select';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { colors, sizes } from '../../ui/theme';

const yesNo = (label: string) => [
  { value: 'no' as const, label: 'No', a11yLabel: `${label}: No` },
  { value: 'yes' as const, label: 'Yes', a11yLabel: `${label}: Yes` },
];

const TYPE_OPTIONS = TRAINING_TYPES.map((t) => ({ value: t, label: t }));
const PATTERN_OPTIONS = PATTERNS.map((p) => ({ value: p, label: patternName(p) }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((e) => ({ value: e, label: equipmentName(e) }));
const MUSCLE_OPTIONS = MUSCLES.map((m) => ({ value: m, label: muscleName(m).en }));
const LEVEL_OPTIONS = LEVELS.map((l) => ({ value: l, label: levelName(l) }));

/**
 * Boards `library / add exercise` and `- muscles open` (GYM-149). Required: English name,
 * training type, pattern (not for Cardio), equipment and at least one primary muscle. Subcategory
 * only for Push, Pull and Core. The trainer's own exercise gets importance 1, so it lists first.
 * Opened from a session as "New exercise" (`?returnTo=session&sessionId=…`), saving also adds the
 * exercise to that session and opens it.
 *
 * Modify exercise (GYM-157, boards `library / add exercise - modify` and `- name changed`):
 * `?basedOn=<id>` pre-fills the form from that exercise (the Polish name stays empty) and adds
 * Secondary muscles and Level. "Save as new exercise" needs a different English name; the copy
 * also keeps the original's mechanic. The original never changes.
 */
export default function AddExercise() {
  const db = useDb();
  const { returnTo, sessionId, basedOn } = useLocalSearchParams<{
    returnTo?: string;
    sessionId?: string;
    basedOn?: string;
  }>();
  // Read once: the form is a snapshot of the original, not a live view of it.
  const [original] = useState(() => (basedOn ? getExercise(db, basedOn) : null));
  const toSession = returnTo === 'session' && sessionId ? sessionId : null;
  // Modify goes back to the list the trainer came from, so it says "Back" (owner decision, GYM-167).
  const backLabel = original ? '‹ Back' : toSession ? '‹ Session' : '‹ Library';
  const yes = (b: boolean | undefined) => (b ? 'yes' : 'no') as 'no' | 'yes';
  const [nameEn, setNameEn] = useState(original?.nameEn ?? '');
  const [namePl, setNamePl] = useState('');
  const [trainingType, setTrainingType] = useState<TrainingType | null>(
    original?.trainingType ?? null,
  );
  const [pattern, setPattern] = useState<Pattern | null>(original?.pattern ?? null);
  const [subcategory, setSubcategory] = useState<Subcategory | null>(original?.subcategory ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(original?.equipment ?? null);
  const [muscles, setMuscles] = useState<Muscle[]>(original?.primaryMuscles ?? []);
  const [secondary, setSecondary] = useState<Muscle[]>(original?.secondaryMuscles ?? []);
  const [level, setLevel] = useState<Level | null>(original?.level ?? null);
  const [unilateral, setUnilateral] = useState(yes(original?.unilateral));
  const [bodyweight, setBodyweight] = useState(yes(original?.usesBodyweight));
  const [duplicate, setDuplicate] = useState(false);
  const saving = useRef(false); // a double tap must not save twice

  const cardio = trainingType === 'Cardio';
  const subcategories = !cardio && pattern ? SUBCATEGORIES[pattern] : [];
  const valid =
    nameEn.trim() !== '' &&
    trainingType !== null &&
    (cardio || pattern !== null) &&
    equipment !== null &&
    muscles.length > 0 &&
    // A copy needs its own name (the duplicate check would refuse it anyway).
    (original === null || foldName(nameEn) !== foldName(original.nameEn));
  // A muscle is primary or secondary, not both. Adding it to Primary takes it out of Secondary for
  // good (GYM-167); the filter keeps an original's overlap out too.
  const secondaryShown = secondary.filter((m) => !muscles.includes(m));
  const changePrimary = (next: Muscle[]) => {
    setMuscles(next);
    setSecondary((s) => s.filter((m) => !next.includes(m)));
  };

  const choosePattern = (p: Pattern) => {
    setPattern(p);
    // A subcategory belongs to one pattern: changing the pattern drops it.
    if (p !== pattern) setSubcategory(null);
  };

  const save = () => {
    if (!valid || saving.current) return;
    saving.current = true;
    let sessionExerciseId: string | null = null;
    try {
      mutate(db, (tx) => {
        const exerciseId = addCustomExercise(tx, {
          nameEn,
          namePl,
          trainingType,
          pattern: cardio ? null : pattern,
          subcategory: cardio ? null : subcategory,
          equipment,
          primaryMuscles: muscles,
          unilateral: unilateral === 'yes',
          usesBodyweight: bodyweight === 'yes',
          ...(original
            ? { secondaryMuscles: secondaryShown, level, mechanic: original.mechanic }
            : {}),
        });
        // One user action, one transaction: the new exercise joins the session or nothing is saved.
        if (toSession) sessionExerciseId = addExerciseToSession(tx, toSession, exerciseId);
      });
    } catch (e) {
      saving.current = false;
      if (e instanceof DuplicateNameError) {
        setDuplicate(true);
        return;
      }
      throw e;
    }
    if (toSession && sessionExerciseId) {
      // Opened from the session page or from a choose screen: back from the exercise returns to
      // the session page either way.
      router.dismissTo(`/session/${toSession}`);
      router.push(`/session/${toSession}/exercise/${sessionExerciseId}`);
    } else {
      router.back();
    }
  };

  return (
    <Screen
      header={
        <AppBar
          title="New exercise"
          back={{ label: backLabel, onPress: () => router.back() }}
        />
      }
      footer={
        <Button
          label={original ? 'Save as new exercise' : 'Save exercise'}
          onPress={save}
          disabled={!valid}
        />
      }
    >
      <View style={styles.form}>
        {original ? <Text variant="small">{`Based on ${original.nameEn}`}</Text> : null}
        <TextField
          label="English name *"
          value={nameEn}
          onChangeText={(t) => {
            setNameEn(t);
            setDuplicate(false);
          }}
        />
        {duplicate ? (
          <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            An exercise with this name already exists
          </Text>
        ) : null}
        <TextField label="Polish name" value={namePl} onChangeText={setNamePl} />
        <Select
          label="Training type *"
          options={TYPE_OPTIONS}
          value={trainingType}
          onChange={setTrainingType}
        />
        {cardio ? null : (
          <Select
            label="Pattern *"
            options={PATTERN_OPTIONS}
            value={pattern}
            onChange={choosePattern}
          />
        )}
        {subcategories.length > 0 ? (
          <Select
            label="Subcategory"
            options={subcategories.map((s) => ({ value: s, label: subcategoryName(s) }))}
            value={subcategory}
            onChange={setSubcategory}
          />
        ) : null}
        <Select
          label="Equipment *"
          options={EQUIPMENT_OPTIONS}
          value={equipment}
          onChange={setEquipment}
        />
        <MultiSelect
          label="Primary muscles *"
          options={MUSCLE_OPTIONS}
          value={muscles}
          onChange={changePrimary}
        />
        {original ? (
          <>
            <MultiSelect
              label="Secondary muscles"
              options={MUSCLE_OPTIONS.filter((o) => !muscles.includes(o.value))}
              value={secondaryShown}
              onChange={setSecondary}
              emptyText="None"
            />
            <Select label="Level" options={LEVEL_OPTIONS} value={level} onChange={setLevel} />
          </>
        ) : null}
        <View style={styles.toggle}>
          <Text variant="label">Unilateral</Text>
          <Chips
            options={yesNo('Unilateral')}
            value={unilateral}
            onChange={(v) => setUnilateral(v ?? 'no')}
            clearable={false}
          />
        </View>
        <View style={styles.toggle}>
          <Text variant="label">Uses body weight</Text>
          <Chips
            options={yesNo('Uses body weight')}
            value={bodyweight}
            onChange={(v) => setBodyweight(v ?? 'no')}
            clearable={false}
          />
        </View>
        <Text variant="small">
          {original
            ? '* required · the English name must differ from the original · Primary muscles: pick one or more · Subcategory only for Push, Pull and Core · no pattern for Cardio'
            : '* required · Primary muscles: pick one or more · Subcategory only for Push, Pull and Core · no pattern for Cardio'}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { padding: sizes.gutter, gap: sizes.gutter },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  error: { color: colors.accent, fontSize: sizes.small },
});
