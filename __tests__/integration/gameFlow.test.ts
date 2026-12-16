import { PoseLandmarkType } from '../../src/types';
import type { DetectedPose } from '../../src/types';
import {
  calculateAccuracy,
  calculatePoseScore,
  validatePoseForTarget,
} from '../../src/utils/poseDetection/poseHelpers';
import { saveGameSession } from '../../src/services/firebase/databaseService';

const mockAddDoc = jest.fn();
const mockRunTransaction = jest.fn();

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn((_db: unknown, col: string) => ({ col })),
  doc: jest.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  setDoc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  serverTimestamp: jest.fn(() => 'SERVER_TIMESTAMP'),
  runTransaction: (...args: unknown[]) => mockRunTransaction(...args),
  deleteDoc: jest.fn(),
}));

const tPoseDetected: DetectedPose = {
  timestamp: 1700000000000,
  landmarks: [
    { type: PoseLandmarkType.NOSE, x: 0.5, y: 0.2, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.LEFT_SHOULDER, x: 0.6, y: 0.35, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.RIGHT_SHOULDER, x: 0.4, y: 0.35, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.LEFT_ELBOW, x: 0.74, y: 0.36, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.RIGHT_ELBOW, x: 0.26, y: 0.36, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.LEFT_WRIST, x: 0.88, y: 0.38, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.RIGHT_WRIST, x: 0.12, y: 0.38, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.LEFT_HIP, x: 0.57, y: 0.63, z: 0, likelihood: 0.9 },
    { type: PoseLandmarkType.RIGHT_HIP, x: 0.43, y: 0.63, z: 0, likelihood: 0.9 },
  ],
};

describe('gameplay scoring to Firestore session flow', () => {
  beforeEach(() => {
    mockAddDoc.mockReset();
    mockRunTransaction.mockReset();
  });

  it('validates a target pose, computes score & accuracy, and saves session for signed-in users', async () => {
    const validation = validatePoseForTarget(tPoseDetected, 'T_POSE');
    expect(validation.isValid).toBe(true);

    const points = calculatePoseScore(validation);
    expect(points).toBeGreaterThan(0);

    const accuracy = calculateAccuracy(2, 2);
    expect(accuracy).toBe(100);

    mockAddDoc.mockResolvedValue({ id: 'session-flow-1' });
    mockRunTransaction.mockResolvedValue({
      currentStreak: 1,
      bestStreak: 1,
      streakIncremented: true,
    });

    const sessionId = await saveGameSession({
      userId: 'user-123',
      score: points,
      poseCount: 2,
      duration: 60,
      accuracy,
      timestamp: 1700000000000,
    });

    expect(sessionId).toBe('session-flow-1');
    expect(mockAddDoc).toHaveBeenCalledTimes(1);
  });

  it('keeps guest sessions local without writing to Firestore', async () => {
    const sessionId = await saveGameSession({
      userId: 'guest-player',
      score: 30,
      poseCount: 2,
      duration: 60,
      accuracy: 100,
      timestamp: 1700000000000,
    });

    expect(sessionId).toMatch(/^guest-local-/);
    expect(mockAddDoc).not.toHaveBeenCalled();
  });
});
