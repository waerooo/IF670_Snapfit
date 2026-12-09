/**
 * @format
 */

import React from 'react';
import { BackHandler } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('../src/screens/GameScreen', () => () => null);

jest.mock('../src/services/localProfilePictureService', () => ({
  fetchLocalProfilePicture: jest.fn().mockResolvedValue(null),
}));

jest.mock('../src/services/firebase/authService', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  deleteData: jest.fn(),
  deleteUser: jest.fn(),
  observeAuthState: (onUserChanged: (user: null) => void) => {
    onUserChanged(null);
    return () => {};
  },
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('../src/services/firebase/databaseService', () => ({
  fetchAchievements: jest.fn().mockResolvedValue([]),
  fetchRecentSessions: jest.fn().mockResolvedValue([]),
  fetchUserProfile: jest.fn().mockResolvedValue(null),
  fetchUserStats: jest.fn().mockResolvedValue(null),
}));

test('renders correctly', async () => {
  await act(() => {
    ReactTestRenderer.create(<App />);
  });
});

describe('Android hardware back navigation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('returns from RegisterScreen to LoginScreen on back press', async () => {
    let backHandler: (() => boolean) | undefined;
    jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, cb) => {
        backHandler = cb as () => boolean;
        return { remove: jest.fn() };
      });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });

    expect(backHandler?.()).toBe(false);

    await act(async () => {
      renderer.root.findByProps({ testID: 'login-register' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'register-submit' }),
    ).toBeTruthy();

    let handled = false;
    await act(async () => {
      handled = Boolean(backHandler?.());
    });
    expect(handled).toBe(true);
    expect(renderer.root.findByProps({ testID: 'login-submit' })).toBeTruthy();
  });

  test('returns from signed-in sub-screen to HomeScreen menu on back press', async () => {
    let backHandler: (() => boolean) | undefined;
    jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, cb) => {
        backHandler = cb as () => boolean;
        return { remove: jest.fn() };
      });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });

    await act(async () => {
      renderer.root.findByProps({ testID: 'login-guest' }).props.onPress();
    });
    expect(backHandler?.()).toBe(false);

    await act(async () => {
      renderer.root.findByProps({ testID: 'menu-statistics' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'statistics-back' }),
    ).toBeTruthy();

    let handled = false;
    await act(async () => {
      handled = Boolean(backHandler?.());
    });
    expect(handled).toBe(true);
    expect(renderer.root.findByProps({ testID: 'menu-play' })).toBeTruthy();
  });
});
