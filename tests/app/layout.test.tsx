import { render, screen, waitFor } from '@testing-library/react-native';

import RootLayout from '../../app/_layout';

jest.mock('expo-router', () => require('../routerMock').routerMock);
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@expo-google-fonts/poppins', () => ({
  useFonts: () => [true],
  Poppins_400Regular: 1,
  Poppins_600SemiBold: 2,
}));
jest.mock('../../data/db/open', () => ({
  openAppDatabase: jest.fn(() =>
    Promise.resolve({ db: null, result: { ok: false, error: 'migration v4 failed' } }),
  ),
}));

test('a failed migration shows the error screen instead of the app', async () => {
  await render(<RootLayout />);
  await waitFor(() => expect(screen.getByText('The update could not finish')).toBeTruthy());
  expect(screen.getByText('Error: migration v4 failed')).toBeTruthy();
  expect(screen.getByText('Close app')).toBeTruthy();
});

describe('errors show the error screen instead of closing the app (GYM-158)', () => {
  const { ErrorBoundary } = require('../../app/_layout');
  const { reportFatalError, clearFatalError } = require('../../ui/fatalError');
  const { act, fireEvent } = require('@testing-library/react-native');

  afterEach(() => clearFatalError());

  test('an error while drawing a screen shows the message; Try again retries', async () => {
    const retry = jest.fn(() => Promise.resolve());
    await render(<ErrorBoundary error={new TypeError('x is undefined')} retry={retry} />);
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText(/TypeError: x is undefined/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
  });

  test('a thrown value that is not an Error still shows as text', async () => {
    await render(<ErrorBoundary error={'plain string' as unknown as Error} retry={jest.fn()} />);
    expect(screen.getByText(/Error: plain string/)).toBeTruthy();
  });

  test('a fatal error anywhere else shows the same screen; Try again goes back to the app', async () => {
    await render(<RootLayout />);
    await waitFor(() => expect(screen.getByText('The update could not finish')).toBeTruthy());
    await act(() => reportFatalError(new Error('boom in a button')));
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText(/Error: boom in a button/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.queryByText('Something went wrong')).toBeNull();
    expect(screen.getByText('The update could not finish')).toBeTruthy();
  });
});
