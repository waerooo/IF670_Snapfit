import { PoseLandmarkType } from '../../../src/types';
import type { DetectedPose, PoseLandmark } from '../../../src/types';
import {
  calculateAccuracy,
  calculatePoseScore,
  validatePose,
  validatePoseForTarget,
} from '../../../src/utils/poseDetection/poseHelpers';

function makeLandmark(
  type: PoseLandmarkType,
  x: number,
  y: number,
  likelihood = 0.85,
): PoseLandmark {
  return { type, x, y, z: 0, likelihood };
}

function buildPose(
  overrides: Partial<Record<PoseLandmarkType, [number, number, number?]>>,
): DetectedPose {
  const defaults: Record<number, [number, number, number?]> = {
    [PoseLandmarkType.NOSE]: [0.5, 0.2, 0.9],
    [PoseLandmarkType.LEFT_SHOULDER]: [0.6, 0.35, 0.9],
    [PoseLandmarkType.RIGHT_SHOULDER]: [0.4, 0.35, 0.9],
    [PoseLandmarkType.LEFT_ELBOW]: [0.65, 0.48, 0.9],
    [PoseLandmarkType.RIGHT_ELBOW]: [0.35, 0.48, 0.9],
    [PoseLandmarkType.LEFT_WRIST]: [0.66, 0.62, 0.9],
    [PoseLandmarkType.RIGHT_WRIST]: [0.34, 0.62, 0.9],
    [PoseLandmarkType.LEFT_HIP]: [0.57, 0.63, 0.9],
    [PoseLandmarkType.RIGHT_HIP]: [0.43, 0.63, 0.9],
  };

  const merged = { ...defaults, ...overrides };
  const landmarks: PoseLandmark[] = Object.entries(merged).map(([typeStr, coords]) =>
    makeLandmark(Number(typeStr) as PoseLandmarkType, coords[0], coords[1], coords[2] ?? 0.9),
  );

  return { landmarks, timestamp: 1700000000000 };
}

describe('poseHelpers forgiving upper-body classification', () => {
  it('detects T_POSE even with relaxed arms and 0.42 likelihood', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.74, 0.38, 0.42],
      [PoseLandmarkType.LEFT_WRIST]: [0.87, 0.43, 0.42],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.26, 0.38, 0.42],
      [PoseLandmarkType.RIGHT_WRIST]: [0.13, 0.43, 0.42],
    });
    const res = validatePoseForTarget(pose, 'T_POSE');
    expect(res.isValid).toBe(true);
    expect(res.label).toBe('T_POSE');
  });

  it('detects HANDS_UP (Y-Pose) when both hands are raised apart', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.68, 0.24],
      [PoseLandmarkType.LEFT_WRIST]: [0.74, 0.12],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.32, 0.24],
      [PoseLandmarkType.RIGHT_WRIST]: [0.26, 0.12],
    });
    expect(validatePoseForTarget(pose, 'HANDS_UP').isValid).toBe(true);
  });

  it('detects HAND_RIGHT_UP and HAND_LEFT_UP independently (and mirrors for front camera)', () => {
    const rightUp = buildPose({
      [PoseLandmarkType.RIGHT_ELBOW]: [0.35, 0.22],
      [PoseLandmarkType.RIGHT_WRIST]: [0.35, 0.1],
      [PoseLandmarkType.LEFT_WRIST]: [0.64, 0.6],
    });
    expect(validatePoseForTarget(rightUp, 'HAND_RIGHT_UP').isValid).toBe(true);
    expect(validatePoseForTarget(rightUp, 'HAND_LEFT_UP').isValid).toBe(false);
    expect(validatePoseForTarget(rightUp, 'HAND_LEFT_UP', { isFrontCamera: true }).isValid).toBe(true);
    expect(validatePoseForTarget(rightUp, 'HAND_RIGHT_UP', { isFrontCamera: true }).isValid).toBe(false);

    const leftUp = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.65, 0.22],
      [PoseLandmarkType.LEFT_WRIST]: [0.65, 0.1],
      [PoseLandmarkType.RIGHT_WRIST]: [0.36, 0.6],
    });
    expect(validatePoseForTarget(leftUp, 'HAND_LEFT_UP').isValid).toBe(true);
    expect(validatePoseForTarget(leftUp, 'HAND_RIGHT_UP', { isFrontCamera: true }).isValid).toBe(true);
  });

  it('detects HANDS_ON_HIPS when elbows point out and wrists rest near hips without false SIDE_LEAN', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.75, 0.49],
      [PoseLandmarkType.LEFT_WRIST]: [0.58, 0.61],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.25, 0.49],
      [PoseLandmarkType.RIGHT_WRIST]: [0.42, 0.61],
    });
    expect(validatePoseForTarget(pose, 'HANDS_ON_HIPS').isValid).toBe(true);
    expect(validatePoseForTarget(pose, 'SIDE_LEAN').isValid).toBe(false);
    expect(validatePose(pose).label).toBe('HANDS_ON_HIPS');
  });

  it('detects ARMS_CROSSED when wrists cross over chest', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.62, 0.5],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.38, 0.5],
      [PoseLandmarkType.LEFT_WRIST]: [0.42, 0.44],
      [PoseLandmarkType.RIGHT_WRIST]: [0.58, 0.44],
    });
    expect(validatePoseForTarget(pose, 'ARMS_CROSSED').isValid).toBe(true);
  });

  it('detects BICEP_FLEX when elbows are near shoulder height and wrists up', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.75, 0.36],
      [PoseLandmarkType.LEFT_WRIST]: [0.71, 0.21],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.25, 0.36],
      [PoseLandmarkType.RIGHT_WRIST]: [0.29, 0.21],
    });
    expect(validatePoseForTarget(pose, 'BICEP_FLEX').isValid).toBe(true);
  });

  it('detects PRAYER_POSE when palms/wrists meet at chest center', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.65, 0.5],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.35, 0.5],
      [PoseLandmarkType.LEFT_WRIST]: [0.51, 0.42],
      [PoseLandmarkType.RIGHT_WRIST]: [0.49, 0.42],
    });
    expect(validatePoseForTarget(pose, 'PRAYER_POSE').isValid).toBe(true);
  });

  it('detects OVERHEAD_CLAP when wrists meet above head', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.62, 0.22],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.38, 0.22],
      [PoseLandmarkType.LEFT_WRIST]: [0.52, 0.08],
      [PoseLandmarkType.RIGHT_WRIST]: [0.48, 0.08],
    });
    expect(validatePoseForTarget(pose, 'OVERHEAD_CLAP').isValid).toBe(true);
    expect(validatePose(pose).label).toBe('OVERHEAD_CLAP');
  });

  it('detects SIDE_LEAN when one arm arcs overhead and shoulders tilt', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_SHOULDER]: [0.58, 0.33],
      [PoseLandmarkType.RIGHT_SHOULDER]: [0.38, 0.39],
      [PoseLandmarkType.LEFT_WRIST]: [0.45, 0.14],
      [PoseLandmarkType.RIGHT_WRIST]: [0.36, 0.58],
    });
    expect(validatePoseForTarget(pose, 'SIDE_LEAN').isValid).toBe(true);
  });

  it('detects W_POSE when elbows are tucked below shoulders and wrists spread open', () => {
    const pose = buildPose({
      [PoseLandmarkType.LEFT_ELBOW]: [0.66, 0.49],
      [PoseLandmarkType.RIGHT_ELBOW]: [0.34, 0.49],
      [PoseLandmarkType.LEFT_WRIST]: [0.74, 0.34],
      [PoseLandmarkType.RIGHT_WRIST]: [0.26, 0.34],
    });
    expect(validatePoseForTarget(pose, 'W_POSE').isValid).toBe(true);
  });

  it('computes pose score and accuracy safely', () => {
    expect(calculatePoseScore({ isValid: false, label: 'UNKNOWN', confidence: 0 })).toBe(0);
    expect(calculatePoseScore({ isValid: true, label: 'BICEP_FLEX', confidence: 0.9 })).toBe(9);
    expect(calculateAccuracy(0, 0)).toBe(0);
    expect(calculateAccuracy(6, 10)).toBe(60);
  });
});
