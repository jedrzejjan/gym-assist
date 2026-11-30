// Keeps a fatal JavaScript error from closing the app (GYM-158). In a release build React
// Native's default handler closes the app on a fatal error and leaves no trace; this handler
// keeps the error so the root layout can show it (ui/AppError.tsx) and the trainer can report
// it. Unhandled promise rejections aren't fatal in React Native, so they don't reach it.
import { useSyncExternalStore } from 'react';

type Handler = (error: unknown, isFatal?: boolean) => void;

/** The part of React Native's global ErrorUtils this module uses. */
export type ErrorUtilsLike = {
  getGlobalHandler: () => Handler;
  setGlobalHandler: (handler: Handler) => void;
};

let current: Error | null = null;
const listeners = new Set<() => void>();

const notify = () => {
  for (const listener of listeners) listener();
};

export const toError = (e: unknown): Error => (e instanceof Error ? e : new Error(String(e)));

export function reportFatalError(error: unknown): void {
  current = toError(error);
  notify();
}

export function clearFatalError(): void {
  current = null;
  notify();
}

export function getFatalError(): Error | null {
  return current;
}

/** The fatal error to show, or null; re-renders when one is reported or cleared. */
export function useFatalError(): Error | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getFatalError,
    getFatalError,
  );
}

/**
 * Sends fatal errors to the error screen; non-fatal ones still go to the previous handler.
 * Returns a function that puts the previous handler back.
 */
export function installFatalErrorHandler(
  errorUtils: ErrorUtilsLike | undefined = (globalThis as { ErrorUtils?: ErrorUtilsLike })
    .ErrorUtils,
): () => void {
  if (!errorUtils) return () => {};
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    if (isFatal) {
      console.error(error);
      reportFatalError(error);
    } else {
      previous(error, isFatal);
    }
  });
  return () => errorUtils.setGlobalHandler(previous);
}
