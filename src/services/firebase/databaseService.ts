/**
 * Firebase Firestore database service for game sessions, user stats, and achievements.
 */

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  serverTimestamp,
  runTransaction,
  deleteDoc
} from '@react-native-firebase/firestore';
import type { QueryDocumentSnapshot, Transaction } from '@react-native-firebase/firestore';
import {
  DEFAULT_ACHIEVEMENTS,
  evaluateAchievementUnlock,
} from '../../constants/achievements';
import type { GameSession, UserStats, StatsUpdateResult, Achievement } from '../../types';

// ── Collections ──────────────────────────────────────────────

const SESSIONS_COL = 'gameSessions';
const USERS_COL = 'users';
const ACHIEVEMENTS_COL = 'achievements';

const db = getFirestore();

// ── Game Session ─────────────────────────────────────────────

/** Format timestamp into local YYYY-MM-DD date key for streak comparison. */
export function toLocalDateKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKeyUtcMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

/**
 * Compute updated daily streak from previous user stats / lastPlayedAt and current session timestamp.
 * - First play or missed >1 day: reset to 1
 * - Same calendar day: keep current streak (min 1)
 * - Consecutive calendar day: +1
 */
export function calculateNextStreak(
  current: Partial<UserStats> | undefined,
  lastPlayedAt: number | undefined,
  sessionTimestamp: number,
): { streakFrom: number; streakTo: number; bestStreak: number; lastStreakDate: string } {
  const streakFrom = current?.currentStreak ?? 0;
  const todayKey = toLocalDateKey(sessionTimestamp);
  const previousKey =
    current?.lastStreakDate ??
    (typeof lastPlayedAt === 'number' && !Number.isNaN(lastPlayedAt)
      ? toLocalDateKey(lastPlayedAt)
      : undefined);

  let streakTo = 1;
  if (previousKey && streakFrom > 0) {
    const prevUtc = parseDateKeyUtcMs(previousKey);
    const todayUtc = parseDateKeyUtcMs(todayKey);
    if (prevUtc !== null && todayUtc !== null) {
      const diffDays = Math.round((todayUtc - prevUtc) / 86_400_000);
      if (diffDays === 0) {
        streakTo = streakFrom;
      } else if (diffDays === 1) {
        streakTo = streakFrom + 1;
      }
    }
  }

  const bestStreak = Math.max(current?.bestStreak ?? 0, streakTo);
  return { streakFrom, streakTo, bestStreak, lastStreakDate: todayKey };
}

/**
 * Save a completed game session to Firestore.
 * Called by GameScreen after game ends.
 */
export async function saveGameSession(
  session: Omit<GameSession, 'id'>,
  onStatsUpdated?: (result: StatsUpdateResult) => void,
): Promise<string> {
  if (!session.userId || session.userId === 'guest-player') {
    return `guest-local-${Date.now()}`;
  }

  if (__DEV__) {
    console.log('[Firestore] Attempting to save gameSession:', session);
  }
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const colRef = collection(db, SESSIONS_COL);
    const savePromise = addDoc(colRef, {
      ...session,
      createdAt: serverTimestamp(),
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error('Firestore write timeout after 5000ms')),
        5000,
      );
    });

    const docRef = await Promise.race([savePromise, timeoutPromise]);
    clearTimeout(timeoutId);
    if (__DEV__) {
      console.log('[Firestore] SUCCESS! Document created with ID:', docRef.id);
    }

    // Update aggregate stats & daily streak asynchronously (non-blocking)
    _incrementUserStats(session.userId, session)
      .then(result => {
        onStatsUpdated?.(result);
      })
      .catch(e => console.warn('[Firestore] _incrementUserStats async note:', e));

    return docRef.id;
  } catch (err) {
    clearTimeout(timeoutId);
    console.error('[Firestore] FAILED to save gameSession:', err);
    return `local-${Date.now()}`;
  }
}

/**
 * Fetch the last N game sessions for a user (for Stats screen).
 */
export async function fetchRecentSessions(
  userId: string,
  limitCount: number = 10,
): Promise<GameSession[]> {
  if (!userId || userId === 'guest-player') {
    return [];
  }

  try {
    const colRef = collection(db, SESSIONS_COL);
    // Query with single-field equality only (avoids Firestore composite index requirement)
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);

    return snap.docs
      .map((d: QueryDocumentSnapshot) => ({
        id: d.id,
        ...(d.data() as object),
      } as GameSession))
      .sort((a: GameSession, b: GameSession) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
      .slice(0, limitCount);
  } catch (err) {
    console.error('[DB] fetchRecentSessions error:', err);
    return [];
  }
}

// ── User Stats ───────────────────────────────────────────────

/**
 * Fetch aggregate stats for the signed-in user's profile.
 */
export async function fetchUserStats(userId: string): Promise<UserStats | null> {
  if (!userId || userId === 'guest-player') {
    return null;
  }

  try {
    const docRef = doc(db, USERS_COL, userId);
    const d = await getDoc(docRef);
    const exists = typeof d.exists === 'function' ? d.exists() : Boolean(d.exists);
    if (!exists) return null;
    const data = d.data() as { stats?: UserStats } | undefined;
    return data?.stats ?? null;
  } catch (err) {
    console.error('[DB] fetchUserStats error:', err);
    throw err;
  }
}

export interface UserProfileData {
  displayName: string | null;
  profilePictureUrl: string | null;
}

export interface UserProfileUpdate {
  displayName: string;
  profilePictureUrl: string | null;
}

/** Fetch the user's editable profile fields from Firestore. */
export async function fetchUserProfile(
  userId: string,
): Promise<UserProfileData | null> {
  if (!userId || userId === 'guest-player') {
    return null;
  }

  try {
    const userDoc = await getDoc(doc(db, USERS_COL, userId));
    const exists =
      typeof userDoc.exists === 'function'
        ? userDoc.exists()
        : Boolean(userDoc.exists);
    if (!exists) {
      return null;
    }

    const data = userDoc.data();
    const displayName = data?.displayName;
    const profilePictureUrl = data?.profilePictureUrl;
    return {
      displayName:
        typeof displayName === 'string' && displayName.trim()
          ? displayName.trim()
          : null,
      profilePictureUrl:
        typeof profilePictureUrl === 'string' && profilePictureUrl.trim()
          ? profilePictureUrl.trim()
          : null,
    };
  } catch (err) {
    console.error('[DB] fetchUserProfile error:', err);
    throw err;
  }
}

/** Save the user's display name in their Firestore profile document. */
export async function saveUserDisplayName(
  userId: string,
  displayName: string,
): Promise<void> {
  if (!userId || userId === 'guest-player') {
    return;
  }

  try {
    await setDoc(
      doc(db, USERS_COL, userId),
      { displayName },
      { merge: true },
    );
  } catch (err) {
    console.error('[DB] saveUserDisplayName error:', err);
    throw err;
  }
}

/** Fetch the user's display name from their Firestore profile document. */
export async function fetchUserDisplayName(
  userId: string,
): Promise<string | null> {
  const profile = await fetchUserProfile(userId);
  return profile?.displayName ?? null;
}

/** Update the user's display name and profile picture URL in Firestore. */
export async function saveUserProfile(
  userId: string,
  profile: UserProfileUpdate,
): Promise<void> {
  if (!userId || userId === 'guest-player') {
    throw new Error('Cannot save a profile for a guest user.');
  }

  const displayName = profile.displayName.trim();
  if (!displayName) {
    throw new Error('Display name cannot be empty.');
  }

  const profileData: { displayName: string; profilePictureUrl?: string } = {
    displayName,
  };
  if (profile.profilePictureUrl) {
    profileData.profilePictureUrl = profile.profilePictureUrl;
  }

  try {
    await setDoc(
      doc(db, USERS_COL, userId),
      profileData,
      { merge: true },
    );
  } catch (err) {
    console.error('[DB] saveUserProfile error:', err);
    throw err;
  }
}

/** Internal: increment aggregate stats & daily streak atomically after each game. */
async function _incrementUserStats(
  userId: string,
  session: Omit<GameSession, 'id'>,
): Promise<StatsUpdateResult> {
  const userDocRef = doc(db, USERS_COL, userId);

  return runTransaction(db, async (tx: Transaction) => {
    const d = await tx.get(userDocRef);
    const exists = typeof d.exists === 'function' ? d.exists() : Boolean(d.exists);
    const data = exists
      ? (d.data() as { stats?: UserStats; lastPlayedAt?: number })
      : undefined;
    const current: UserStats = data?.stats ?? {
      totalGames: 0,
      totalScore: 0,
      totalPoses: 0,
      bestScore: 0,
      averageAccuracy: 0,
      currentStreak: 0,
      bestStreak: 0,
    };

    const newTotal = current.totalGames + 1;
    const newScore = current.totalScore + session.score;
    const newPoses = current.totalPoses + session.poseCount;
    const newBest = Math.max(current.bestScore, session.score);
    const newAvgAcc = Math.round(
      (current.averageAccuracy * current.totalGames + session.accuracy) / newTotal,
    );

    const { streakFrom, streakTo, bestStreak, lastStreakDate } = calculateNextStreak(
      current,
      data?.lastPlayedAt,
      session.timestamp,
    );

    const updatedStats: UserStats = {
      totalGames: newTotal,
      totalScore: newScore,
      totalPoses: newPoses,
      bestScore: newBest,
      averageAccuracy: newAvgAcc,
      currentStreak: streakTo,
      bestStreak,
      lastStreakDate,
    };

    tx.set(
      userDocRef,
      {
        stats: updatedStats,
        lastPlayedAt: session.timestamp,
      },
      { merge: true },
    );

    return {
      streakFrom,
      streakTo,
      stats: updatedStats,
    };
  });
}

// ── Achievements ─────────────────────────────────────────────

/**
 * Ensure master achievements exist in Firestore `achievements` collection.
 * Falls back cleanly to DEFAULT_ACHIEVEMENTS if writes are restricted by rules.
 */
async function _ensureMasterAchievements(): Promise<Achievement[]> {
  const achColRef = collection(db, ACHIEVEMENTS_COL);
  const masterSnap = await getDocs(achColRef);

  if (masterSnap.docs.length > 0) {
    return masterSnap.docs
      .map((d: QueryDocumentSnapshot) => ({
        id: d.id,
        ...(d.data() as Omit<Achievement, 'id' | 'unlockedAt'>),
      }))
      .sort((a: Achievement, b: Achievement) => (a.order ?? 999) - (b.order ?? 999));
  }

  // Attempt to seed default catalog into Firestore when collection is empty
  await Promise.all(
    DEFAULT_ACHIEVEMENTS.map(ach => {
      const { id, ...payload } = ach;
      return setDoc(doc(db, ACHIEVEMENTS_COL, id), payload, { merge: true }).catch(
        () => undefined,
      );
    }),
  );

  return DEFAULT_ACHIEVEMENTS;
}

/**
 * Fetch all achievements for the Achievement screen.
 * Unlocked achievements have `unlockedAt` set.
 */
export async function fetchAchievements(userId: string): Promise<Achievement[]> {
  if (!userId || userId === 'guest-player') {
    return DEFAULT_ACHIEVEMENTS;
  }

  try {
    const userAchColRef = collection(db, USERS_COL, userId, 'unlockedAchievements');
    const [masterList, userSnap] = await Promise.all([
      _ensureMasterAchievements(),
      getDocs(userAchColRef),
    ]);

    const unlockedMap = new Map<string, number>();
    userSnap.docs.forEach((d: QueryDocumentSnapshot) => {
      const data = d.data() as { unlockedAt?: number };
      if (data?.unlockedAt) {
        unlockedMap.set(d.id, data.unlockedAt);
      }
    });

    return masterList.map(ach => ({
      ...ach,
      unlockedAt: unlockedMap.get(ach.id),
    }));
  } catch (err) {
    console.error('[DB] fetchAchievements error:', err);
    return DEFAULT_ACHIEVEMENTS;
  }
}

/**
 * Check and unlock achievements based on latest stats (and optional session accuracy).
 * Call after saveGameSession resolves / _incrementUserStats updates stats.
 */
export async function checkAndUnlockAchievements(
  userId: string,
  stats: UserStats,
  sessionAccuracy?: number,
): Promise<Achievement[]> {
  if (!userId || userId === 'guest-player') {
    return [];
  }

  try {
    const all = await fetchAchievements(userId);
    const newlyUnlocked: Achievement[] = [];

    for (const ach of all) {
      if (ach.unlockedAt) continue; // already unlocked

      if (evaluateAchievementUnlock(ach, stats, sessionAccuracy)) {
        const unlockedAt = Date.now();
        const achDocRef = doc(db, USERS_COL, userId, 'unlockedAchievements', ach.id);
        await setDoc(achDocRef, { unlockedAt });

        newlyUnlocked.push({ ...ach, unlockedAt });
      }
    }

    return newlyUnlocked;
  } catch (err) {
    console.error('[DB] checkAndUnlockAchievements error:', err);
    return [];
  }
}

//---------------------------------- Data deletion ----------------------------------
//function untuk delete data user (stats, unlocked achievements, dan sesi permainan)
export async function deleteUserData(userId: string): Promise<void> {
  if (!userId || userId === 'guest-player') {
    return;
  }

  await deleteDoc(doc(db, USERS_COL, userId));

  const sessionsQuery = query(collection(db, SESSIONS_COL), where('userId', '==', userId));
  const unlockedCol = collection(db, USERS_COL, userId, 'unlockedAchievements');
  const [sessionsSnap, unlockedSnap] = await Promise.all([
    getDocs(sessionsQuery),
    getDocs(unlockedCol),
  ]);

  await Promise.all([
    ...sessionsSnap.docs.map((sessionDoc: QueryDocumentSnapshot) => deleteDoc(sessionDoc.ref)),
    ...unlockedSnap.docs.map((achDoc: QueryDocumentSnapshot) => deleteDoc(achDoc.ref)),
  ]);
}
