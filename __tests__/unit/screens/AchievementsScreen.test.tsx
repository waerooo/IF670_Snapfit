import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AchievementsScreen from '../../../src/screens/AchievementsScreen';
import {
  fetchAchievements,
  fetchUserStats,
} from '../../../src/services/firebase/databaseService';

jest.mock('../../../src/services/firebase/databaseService', () => ({
  fetchAchievements: jest.fn(),
  fetchUserStats: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const loadAchievements = jest.mocked(fetchAchievements);
const loadStats = jest.mocked(fetchUserStats);

const screenText = (renderer: ReactTestRenderer.ReactTestRenderer) =>
  JSON.stringify(renderer.toJSON());

describe('AchievementsScreen', () => {
  beforeEach(() => {
    loadAchievements.mockReset();
    loadStats.mockReset();
  });

  it('loads and displays achievements with progress and unlocked state', async () => {
    loadAchievements.mockResolvedValue([
      {
        id: 'first-game',
        title: 'Langkah Pertama',
        description: 'Selesaikan permainan pertamamu',
        emoji: '👟',
        requiredGames: 1,
        unlockedAt: 1731800000000,
      },
      {
        id: 'pose-starter',
        title: 'Pemanasan',
        description: 'Capai total 10 pose berhasil',
        emoji: '💪',
        requiredPoses: 10,
      },
    ]);
    loadStats.mockResolvedValue({
      totalGames: 1,
      totalScore: 20,
      totalPoses: 4,
      bestScore: 20,
      averageAccuracy: 70,
      currentStreak: 1,
    });

    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <AchievementsScreen userId="user-1" onBack={onBack} />,
      );
    });

    const text = screenText(renderer);
    expect(loadAchievements).toHaveBeenCalledWith('user-1');
    expect(loadStats).toHaveBeenCalledWith('user-1');
    expect(text).toContain('1 of 2 unlocked');
    expect(text).toContain('Langkah Pertama');
    expect(text).toContain('✓ Done');
    expect(text).toContain('4');
    expect(text).toContain('10');

    await act(async () => {
      renderer.root.findByProps({ testID: 'achievements-back' }).props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows guest notice and skips fetchUserStats for guest-player', async () => {
    loadAchievements.mockResolvedValue([
      {
        id: 'first-game',
        title: 'Langkah Pertama',
        description: 'Selesaikan permainan pertamamu',
        emoji: '👟',
        requiredGames: 1,
      },
    ]);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <AchievementsScreen userId="guest-player" onBack={jest.fn()} />,
      );
    });

    expect(loadStats).not.toHaveBeenCalled();
    expect(screenText(renderer)).toContain('Guest Mode');
  });

  it('shows retry state when loading fails', async () => {
    loadAchievements.mockRejectedValueOnce(new Error('offline'));
    loadStats.mockResolvedValue(null);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <AchievementsScreen userId="user-1" onBack={jest.fn()} />,
      );
    });

    expect(screenText(renderer)).toContain('Could not load achievements');

    loadAchievements.mockResolvedValueOnce([]);
    await act(async () => {
      await renderer.root.findByProps({ testID: 'achievements-retry' }).props.onPress();
    });
    expect(loadAchievements).toHaveBeenCalledTimes(2);
  });
});
