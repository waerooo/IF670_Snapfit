import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import HomeScreen from '../../../src/screens/HomeScreen';
import { fetchUserStats } from '../../../src/services/firebase/databaseService';

jest.mock('../../../src/services/firebase/databaseService', () => ({
  fetchUserStats: jest.fn(),
}));

const loadStats = jest.mocked(fetchUserStats);

describe('HomeScreen', () => {
  beforeEach(() => {
    loadStats.mockReset();
  });

  it('provides actions to open profile, statistics, achievements, settings, and start gameplay', async () => {
    const onOpenProfile = jest.fn();
    const onStartGame = jest.fn();
    const onOpenSetting = jest.fn();
    const onOpenStatistics = jest.fn();
    const onOpenAchievements = jest.fn();
    loadStats.mockResolvedValue({
      totalGames: 3,
      totalScore: 90,
      totalPoses: 12,
      bestScore: 40,
      averageAccuracy: 80,
      currentStreak: 4,
      bestStreak: 4,
    });
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          userId="user-1"
          email="player@example.com"
          displayName="Snap Player"
          onOpenProfile={onOpenProfile}
          onStartGame={onStartGame}
          onOpenSetting={onOpenSetting}
          onOpenStatistics={onOpenStatistics}
          onOpenAchievements={onOpenAchievements}
        />,
      );
    });

    act(() => renderer.root.findByProps({ testID: 'menu-profile' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-play' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-settings' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-statistics' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-achievements' }).props.onPress());

    const header = renderer.root.findByProps({ testID: 'home-header' });
    const exploreMenuOrder = renderer.root
      .findAll(
        element =>
          element.props.testID === 'menu-achievements' ||
          element.props.testID === 'menu-settings',
      )
      .map(element => element.props.testID);

    expect(header.findByProps({ testID: 'menu-profile' })).toBeTruthy();
    expect(exploreMenuOrder.indexOf('menu-settings')).toBeGreaterThan(
      exploreMenuOrder.indexOf('menu-achievements'),
    );
    expect(loadStats).toHaveBeenCalledWith('user-1');
    expect(
      renderer.root.findByProps({ accessibilityLabel: '4-day streak' }),
    ).toBeTruthy();
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
    expect(onStartGame).toHaveBeenCalledTimes(1);
    expect(onOpenSetting).toHaveBeenCalledTimes(1);
    expect(onOpenStatistics).toHaveBeenCalledTimes(1);
    expect(onOpenAchievements).toHaveBeenCalledTimes(1);
  });

  it('renders profilePictureUri in header when provided and falls back to initial otherwise', async () => {
    loadStats.mockResolvedValue(null);
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          userId="user-1"
          email="player@example.com"
          displayName="Abidzar"
          profilePictureUri="data:image/jpeg;base64,abc123"
          onOpenProfile={jest.fn()}
          onStartGame={jest.fn()}
        />,
      );
    });

    const image = renderer.root.findByProps({ testID: 'menu-profile-image' });
    expect(image.props.source).toEqual({
      uri: 'data:image/jpeg;base64,abc123',
    });

    await act(async () => {
      renderer.update(
        <HomeScreen
          userId="user-1"
          email="player@example.com"
          displayName="Abidzar"
          profilePictureUri={null}
          onOpenProfile={jest.fn()}
          onStartGame={jest.fn()}
        />,
      );
    });

    expect(
      renderer.root.findAllByProps({ testID: 'menu-profile-image' }),
    ).toHaveLength(0);
    expect(renderer.root.findByProps({ testID: 'menu-profile' }).findByProps({ children: 'A' })).toBeTruthy();
  });
});
