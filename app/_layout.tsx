import { Poppins_400Regular, Poppins_600SemiBold, useFonts } from '@expo-google-fonts/poppins';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { startAutoExport } from '../data/autoExport';
import { openAppDatabase } from '../data/db/open';
import { openFolder } from '../data/files';
import { DbProvider } from '../data/live';
import { BACKUP_FOLDER_URI, getSetting } from '../data/settings';
import type { Db } from '../data/types';
import { AppError } from '../ui/AppError';
import {
  clearFatalError,
  installFatalErrorHandler,
  toError,
  useFatalError,
} from '../ui/fatalError';
import { MigrationError } from '../ui/MigrationError';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** An error while drawing a screen shows the error screen instead of closing the app (GYM-158). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // A thrown value isn't always an Error.
  return <AppError error={toError(error)} onRetry={() => void retry()} />;
}

type Started = { db: Db; ok: true } | { ok: false; error: string };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Poppins_400Regular, Poppins_600SemiBold });
  const [started, setStarted] = useState<Started | null>(null);
  const fatal = useFatalError();

  // Any other fatal error (in a button or a timer) shows the same screen (GYM-158).
  useEffect(() => installFatalErrorHandler(), []);

  useEffect(() => {
    openAppDatabase()
      .then(({ db, result }) => setStarted(result.ok ? { db, ok: true } : result))
      .catch((e: unknown) =>
        setStarted({ ok: false, error: e instanceof Error ? e.message : String(e) }),
      );
  }, []);

  // The automatic export after every change to finished data (GYM-26). The folder is read at
  // each export, so choosing one in Settings takes effect at once.
  useEffect(() => {
    if (!started?.ok) return;
    const db = started.db;
    return startAutoExport(db, () => {
      const uri = getSetting(db, BACKUP_FOLDER_URI);
      return uri ? openFolder(uri) : null;
    });
  }, [started]);

  // If the fonts fail to load, carry on with the system font rather than a stuck splash screen.
  const ready = (fontsLoaded || fontError !== null) && started !== null;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (fatal) return <AppError error={fatal} onRetry={clearFatalError} />;
  if (!ready) return null; // the splash screen stays up
  if (!started.ok) return <MigrationError error={started.error} />;
  return (
    <DbProvider db={started.db}>
      <Stack screenOptions={{ headerShown: false }} />
    </DbProvider>
  );
}
