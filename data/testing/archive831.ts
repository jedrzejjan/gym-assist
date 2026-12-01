// Test helper: the 831-exercise library as it was before GYM-156 (library v2), from the archive
// copy kept in the repo. Only tests import it, so the app doesn't ship a second library.
import archive from '../seed/archive/exercises-831.json';
import type { SeedExercise } from '../seed/exercises';

export const ARCHIVE_831 = archive as SeedExercise[];
