import type {
  Achievement,
  AchievementWithProgress,
  UserStats,
} from '../types';

export const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-game',
    title: 'First Steps',
    description: 'Complete your first game',
    emoji: '👟',
    requiredGames: 1,
    order: 1,
  },
  {
    id: 'pose-starter',
    title: 'Warm Up',
    description: 'Complete 10 poses in total',
    emoji: '💪',
    requiredPoses: 10,
    order: 2,
  },
  {
    id: 'pose-master',
    title: 'Pose Athlete',
    description: 'Complete 50 poses in total',
    emoji: '🏅',
    requiredPoses: 50,
    order: 3,
  },
  {
    id: 'high-scorer',
    title: 'High Scorer',
    description: 'Reach a best score of at least 50',
    emoji: '⭐',
    requiredScore: 50,
    order: 4,
  },
  {
    id: 'sharpshooter',
    title: 'Sharpshooter',
    description: 'Achieve at least 80% accuracy',
    emoji: '🎯',
    requiredAccuracy: 80,
    order: 5,
  },
  {
    id: 'streak-3',
    title: '3-Day Streak',
    description: 'Maintain a 3-day consecutive daily streak',
    emoji: '🔥',
    requiredStreak: 3,
    order: 6,
  },
  {
    id: 'streak-7',
    title: 'Week Warrior',
    description: 'Maintain a 7-day consecutive daily streak',
    emoji: '⚡',
    requiredStreak: 7,
    order: 7,
  },
];

export function evaluateAchievementUnlock(
  achievement: Achievement,
  stats: UserStats,
  sessionAccuracy?: number,
): boolean {
  const hasCriteria = Boolean(
    achievement.requiredGames ||
      achievement.requiredScore ||
      achievement.requiredPoses ||
      achievement.requiredAccuracy ||
      achievement.requiredStreak,
  );
  if (!hasCriteria) {
    return false;
  }

  const gamesOk = achievement.requiredGames
    ? stats.totalGames >= achievement.requiredGames
    : true;
  const scoreOk = achievement.requiredScore
    ? stats.bestScore >= achievement.requiredScore
    : true;
  const posesOk = achievement.requiredPoses
    ? stats.totalPoses >= achievement.requiredPoses
    : true;
  const accuracyValue = Math.max(stats.averageAccuracy, sessionAccuracy ?? 0);
  const accuracyOk = achievement.requiredAccuracy
    ? accuracyValue >= achievement.requiredAccuracy
    : true;
  const streakValue = Math.max(
    stats.currentStreak ?? 0,
    stats.bestStreak ?? 0,
  );
  const streakOk = achievement.requiredStreak
    ? streakValue >= achievement.requiredStreak
    : true;

  return gamesOk && scoreOk && posesOk && accuracyOk && streakOk;
}

export function withAchievementProgress(
  achievement: Achievement,
  stats: UserStats | null,
): AchievementWithProgress {
  let target = 1;
  let rawProgress = achievement.unlockedAt ? 1 : 0;

  if (achievement.requiredPoses) {
    target = achievement.requiredPoses;
    rawProgress = stats?.totalPoses ?? 0;
  } else if (achievement.requiredScore) {
    target = achievement.requiredScore;
    rawProgress = stats?.bestScore ?? 0;
  } else if (achievement.requiredAccuracy) {
    target = achievement.requiredAccuracy;
    rawProgress = Math.round(stats?.averageAccuracy ?? 0);
  } else if (achievement.requiredStreak) {
    target = achievement.requiredStreak;
    rawProgress = Math.max(stats?.currentStreak ?? 0, stats?.bestStreak ?? 0);
  } else if (achievement.requiredGames) {
    target = achievement.requiredGames;
    rawProgress = stats?.totalGames ?? 0;
  }

  const progress = achievement.unlockedAt
    ? target
    : Math.min(Math.max(rawProgress, 0), target);

  return {
    ...achievement,
    progress,
    target,
  };
}
