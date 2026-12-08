import {
  DEFAULT_ACHIEVEMENTS,
  evaluateAchievementUnlock,
} from '../../../src/constants/achievements';
import {
  calculateNextStreak,
  checkAndUnlockAchievements,
  fetchAchievements,
  fetchRecentSessions,
  fetchUserDisplayName,
  fetchUserProfile,
  saveGameSession,
  saveUserDisplayName,
  saveUserProfile,
  toLocalDateKey,
} from '../../../src/services/firebase/databaseService';

const mockAddDoc = jest.fn();
const mockGetDoc = jest.fn();
const mockGetDocs = jest.fn();
const mockSetDoc = jest.fn();
const mockRunTransaction = jest.fn();
const mockDoc = jest.fn((_db: unknown, col: string, id: string, ...rest: string[]) => ({
  col,
  id,
  rest,
}));
const mockCollection = jest.fn((_db: unknown, col: string, ...rest: string[]) => ({
  col,
  rest,
}));

describe('user display name profile', () => {
  beforeEach(() => {
    mockGetDoc.mockReset();
    mockSetDoc.mockReset();
  });

  it('saves the display name to the user document without replacing other profile data', async () => {
    await saveUserDisplayName('user-1', 'Snap Player');

    expect(mockSetDoc).toHaveBeenCalledWith(
      { col: 'users', id: 'user-1', rest: [] },
      { displayName: 'Snap Player' },
      { merge: true },
    );
  });

  it('fetches and trims the display name from the user document', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ displayName: '  Snap Player  ' }),
    });

    await expect(fetchUserDisplayName('user-1')).resolves.toBe('Snap Player');
    expect(mockGetDoc).toHaveBeenCalledWith({
      col: 'users',
      id: 'user-1',
      rest: [],
    });
  });

  it('fetches the display name and profile picture URL together', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        displayName: 'Snap Player',
        profilePictureUrl: 'https://storage.example/profile.png',
      }),
    });

    await expect(fetchUserProfile('user-1')).resolves.toEqual({
      displayName: 'Snap Player',
      profilePictureUrl: 'https://storage.example/profile.png',
    });
  });

  it('saves profile fields without replacing existing stats', async () => {
    await saveUserProfile('user-1', {
      displayName: 'Snap Player',
      profilePictureUrl: 'https://storage.example/profile.png',
    });

    expect(mockSetDoc).toHaveBeenCalledWith(
      { col: 'users', id: 'user-1', rest: [] },
      {
        displayName: 'Snap Player',
        profilePictureUrl: 'https://storage.example/profile.png',
      },
      { merge: true },
    );
  });
});

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: (db: unknown, col: string, ...rest: string[]) =>
    mockCollection(db, col, ...rest),
  doc: (db: unknown, col: string, id: string, ...rest: string[]) =>
    mockDoc(db, col, id, ...rest),
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  deleteDoc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  serverTimestamp: jest.fn(() => 'SERVER_TIMESTAMP'),
  runTransaction: (...args: unknown[]) => mockRunTransaction(...args),
}));

const localTs = (year: number, month: number, day: number, hour = 10) =>
  new Date(year, month - 1, day, hour, 0, 0).getTime();

describe('calculateNextStreak', () => {
  it('starts streak at 1 on first play', () => {
    const res = calculateNextStreak(undefined, undefined, localTs(2026, 12, 3));
    expect(res).toEqual({
      streakFrom: 0,
      streakTo: 1,
      bestStreak: 1,
      lastStreakDate: '2026-12-03',
    });
  });

  it('keeps currentStreak unchanged when played on the same calendar day', () => {
    const res = calculateNextStreak(
      { currentStreak: 3, bestStreak: 5, lastStreakDate: '2026-12-03' },
      localTs(2026, 12, 3, 8),
      localTs(2026, 12, 3, 21),
    );
    expect(res).toEqual({
      streakFrom: 3,
      streakTo: 3,
      bestStreak: 5,
      lastStreakDate: '2026-12-03',
    });
  });

  it('increments streak by 1 when played on consecutive calendar day', () => {
    const res = calculateNextStreak(
      { currentStreak: 3, bestStreak: 3 },
      localTs(2026, 12, 2, 23),
      localTs(2026, 12, 3, 7),
    );
    expect(res).toEqual({
      streakFrom: 3,
      streakTo: 4,
      bestStreak: 4,
      lastStreakDate: '2026-12-03',
    });
  });

  it('resets streak to 1 when more than 1 day has elapsed', () => {
    const res = calculateNextStreak(
      { currentStreak: 6, bestStreak: 6, lastStreakDate: '2026-12-01' },
      localTs(2026, 12, 1, 18),
      localTs(2026, 12, 3, 18),
    );
    expect(res).toEqual({
      streakFrom: 6,
      streakTo: 1,
      bestStreak: 6,
      lastStreakDate: '2026-12-03',
    });
  });

  it('formats local date keys as YYYY-MM-DD', () => {
    expect(toLocalDateKey(localTs(2026, 1, 5))).toBe('2026-01-05');
  });
});

describe('saveGameSession stats and streak aggregation', () => {
  beforeEach(() => {
    mockAddDoc.mockReset();
    mockRunTransaction.mockReset();
  });

  it('saves session and updates totalGames, totalScore, and consecutive streak in transaction', async () => {
    mockAddDoc.mockResolvedValue({ id: 'session-123' });
    const txSet = jest.fn();
    mockRunTransaction.mockImplementation(async (_db, updater) => {
      const tx = {
        get: jest.fn().mockResolvedValue({
          exists: () => true,
          data: () => ({
            lastPlayedAt: localTs(2026, 12, 2, 12),
            stats: {
              totalGames: 2,
              totalScore: 50,
              totalPoses: 7,
              bestScore: 30,
              averageAccuracy: 70,
              currentStreak: 2,
              bestStreak: 2,
              lastStreakDate: '2026-12-02',
            },
          }),
        }),
        set: txSet,
      };
      return updater(tx);
    });

    const onStatsUpdated = jest.fn();
    const sessionTs = localTs(2026, 12, 3, 18);
    const id = await saveGameSession(
      {
        userId: 'user-1',
        score: 40,
        poseCount: 5,
        duration: 60,
        accuracy: 100,
        timestamp: sessionTs,
      },
      onStatsUpdated,
    );

    await new Promise<void>(resolve => setImmediate(resolve));

    expect(id).toBe('session-123');
    expect(txSet).toHaveBeenCalledWith(
      { col: 'users', id: 'user-1', rest: [] },
      {
        stats: {
          totalGames: 3,
          totalScore: 90,
          totalPoses: 12,
          bestScore: 40,
          averageAccuracy: 80,
          currentStreak: 3,
          bestStreak: 3,
          lastStreakDate: '2026-12-03',
        },
        lastPlayedAt: sessionTs,
      },
      { merge: true },
    );
    expect(onStatsUpdated).toHaveBeenCalledWith({
      streakFrom: 2,
      streakTo: 3,
      stats: expect.objectContaining({
        totalGames: 3,
        totalScore: 90,
        currentStreak: 3,
        bestStreak: 3,
      }),
    });
  });

  it('skips Firestore write for guest-player sessions', async () => {
    const id = await saveGameSession({
      userId: 'guest-player',
      score: 10,
      poseCount: 2,
      duration: 60,
      accuracy: 50,
      timestamp: localTs(2026, 12, 3),
    });

    expect(id.startsWith('guest-local-')).toBe(true);
    expect(mockAddDoc).not.toHaveBeenCalled();
  });
});

describe('achievements evaluation and auto-unlock', () => {
  beforeEach(() => {
    mockGetDocs.mockReset();
    mockSetDoc.mockReset();
  });

  it('evaluates first-game, totalPoses, bestScore, accuracy, and streak criteria', () => {
    const firstGame = DEFAULT_ACHIEVEMENTS.find(a => a.id === 'first-game')!;
    const sharpshooter = DEFAULT_ACHIEVEMENTS.find(a => a.id === 'sharpshooter')!;
    const streak3 = DEFAULT_ACHIEVEMENTS.find(a => a.id === 'streak-3')!;

    expect(
      evaluateAchievementUnlock(
        firstGame,
        {
          totalGames: 1,
          totalScore: 10,
          totalPoses: 1,
          bestScore: 10,
          averageAccuracy: 50,
          currentStreak: 1,
        },
        50,
      ),
    ).toBe(true);

    expect(
      evaluateAchievementUnlock(
        sharpshooter,
        {
          totalGames: 2,
          totalScore: 30,
          totalPoses: 5,
          bestScore: 20,
          averageAccuracy: 60,
          currentStreak: 1,
        },
        85,
      ),
    ).toBe(true);

    expect(
      evaluateAchievementUnlock(streak3, {
        totalGames: 3,
        totalScore: 30,
        totalPoses: 5,
        bestScore: 20,
        averageAccuracy: 60,
        currentStreak: 3,
      }),
    ).toBe(true);
  });

  it('returns default catalog without Firestore reads for guest-player', async () => {
    const list = await fetchAchievements('guest-player');
    expect(list.length).toBe(DEFAULT_ACHIEVEMENTS.length);
    expect(mockGetDocs).not.toHaveBeenCalled();

    const unlocked = await checkAndUnlockAchievements('guest-player', {
      totalGames: 5,
      totalScore: 100,
      totalPoses: 50,
      bestScore: 50,
      averageAccuracy: 90,
      currentStreak: 5,
    });
    expect(unlocked).toEqual([]);
  });

  it('seeds default achievements when master collection is empty and unlocks matching badges', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    // First call: master collection empty; Second call: unlockedAchievements empty;
    // Third & fourth calls from checkAndUnlockAchievements -> fetchAchievements: master empty + user empty
    mockGetDocs.mockResolvedValue({ docs: [] });

    const unlocked = await checkAndUnlockAchievements(
      'user-1',
      {
        totalGames: 1,
        totalScore: 60,
        totalPoses: 12,
        bestScore: 60,
        averageAccuracy: 85,
        currentStreak: 3,
        bestStreak: 3,
      },
      85,
    );

    const unlockedIds = unlocked.map(a => a.id);
    expect(unlockedIds).toEqual(
      expect.arrayContaining([
        'first-game',
        'pose-starter',
        'high-scorer',
        'sharpshooter',
        'streak-3',
      ]),
    );
    expect(unlockedIds).not.toContain('pose-master');
    expect(mockSetDoc).toHaveBeenCalled();
  });

  it('fetches recent sessions and sorts descending by timestamp without composite index', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: 's1', data: () => ({ userId: 'user-1', score: 10, timestamp: 1000 }) },
        { id: 's3', data: () => ({ userId: 'user-1', score: 30, timestamp: 3000 }) },
        { id: 's2', data: () => ({ userId: 'user-1', score: 20, timestamp: 2000 }) },
      ],
    });

    const sessions = await fetchRecentSessions('user-1', 2);
    expect(sessions.map(s => s.id)).toEqual(['s3', 's2']);
  });
});
