// The global handler that keeps a fatal JavaScript error from closing the app (GYM-158).
import { clearFatalError, getFatalError, installFatalErrorHandler } from '../fatalError';

function fakeErrorUtils() {
  const previous = jest.fn();
  let handler: (e: unknown, isFatal?: boolean) => void = previous;
  return {
    previous,
    getGlobalHandler: () => handler,
    setGlobalHandler: (h: typeof handler) => {
      handler = h;
    },
    fire: (e: unknown, isFatal?: boolean) => handler(e, isFatal),
  };
}

afterEach(() => clearFatalError());

test('a fatal error is kept for the error screen instead of reaching the default handler', () => {
  const eu = fakeErrorUtils();
  installFatalErrorHandler(eu);
  eu.fire(new Error('boom'), true);
  expect(getFatalError()?.message).toBe('boom');
  expect(eu.previous).not.toHaveBeenCalled();
});

test('a non-fatal error still goes to the default handler', () => {
  const eu = fakeErrorUtils();
  installFatalErrorHandler(eu);
  const e = new Error('warning');
  eu.fire(e, false);
  expect(getFatalError()).toBeNull();
  expect(eu.previous).toHaveBeenCalledWith(e, false);
});

test('a thrown value that is not an Error is still shown as text', () => {
  const eu = fakeErrorUtils();
  installFatalErrorHandler(eu);
  eu.fire('plain string', true);
  expect(getFatalError()?.message).toBe('plain string');
});

test('uninstalling restores the default handler', () => {
  const eu = fakeErrorUtils();
  const uninstall = installFatalErrorHandler(eu);
  uninstall();
  eu.fire(new Error('boom'), true);
  expect(eu.previous).toHaveBeenCalled();
});
