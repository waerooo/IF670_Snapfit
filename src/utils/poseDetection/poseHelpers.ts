/**
 * Pure functions for pose classification and scoring.
 * Tuned for indoor front/back camera play with forgiving thresholds
 * normalized by shoulder width so players of varying distances score reliably.
 */

import { PoseLandmarkType } from '../../types';
import type { DetectedPose, PoseLabel, PoseValidationResult } from '../../types';

// ── Constants ────────────────────────────────────────────────

/** Forgiving minimum in-frame likelihood for indoor / moving joints. */
const MIN_LIKELIHOOD = 0.35;

/** Minimum shoulder width fallback to avoid division by tiny values. */
const MIN_SHOULDER_WIDTH = 0.08;

// ── Geometry Helpers ─────────────────────────────────────────

interface Point2D {
  x: number;
  y: number;
}

/**
 * Calculate the angle (degrees) at vertex B formed by A–B–C.
 */
export function angleBetweenPoints(a: Point2D, b: Point2D, c: Point2D): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };

  const dot = ab.x * cb.x + ab.y * cb.y;
  const magAB = Math.sqrt(ab.x ** 2 + ab.y ** 2);
  const magCB = Math.sqrt(cb.x ** 2 + cb.y ** 2);

  if (magAB === 0 || magCB === 0) return 0;

  const cosine = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cosine) * 180) / Math.PI;
}

/**
 * Euclidean distance between two normalised landmarks.
 */
export function distanceBetween(a: Point2D, b: Point2D): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

// ── Landmark Extraction ──────────────────────────────────────

function lm(pose: DetectedPose, type: PoseLandmarkType) {
  const landmark = pose.landmarks.find(l => l.type === type);
  if (!landmark || landmark.likelihood < MIN_LIKELIHOOD) return null;
  return landmark;
}

function getBodyScale(pose: DetectedPose): number | null {
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  if (!lShoulder || !rShoulder) return null;
  return Math.max(distanceBetween(lShoulder, rShoulder), MIN_SHOULDER_WIDTH);
}

function averageConfidence(points: Array<{ likelihood: number }>): number {
  return points.reduce((sum, p) => sum + p.likelihood, 0) / points.length;
}

// ── Target & General Pose Classification ─────────────────────

export interface PoseValidationOptions {
  isFrontCamera?: boolean;
}

const CLASSIFIERS_BY_LABEL: Partial<
  Record<
    PoseLabel,
    (pose: DetectedPose, options?: PoseValidationOptions) => PoseValidationResult | null
  >
> = {
  T_POSE: classifyTPose,
  OVERHEAD_CLAP: classifyOverheadClap,
  HANDS_UP: classifyHandsUp,
  SIDE_LEAN: classifySideLean,
  HAND_RIGHT_UP: (pose, options) => classifySpecificHandUp(pose, 'HAND_RIGHT_UP', options),
  HAND_LEFT_UP: (pose, options) => classifySpecificHandUp(pose, 'HAND_LEFT_UP', options),
  HANDS_ON_HIPS: classifyHandsOnHips,
  ARMS_CROSSED: classifyArmsCrossed,
  PRAYER_POSE: classifyPrayerPose,
  BICEP_FLEX: classifyBicepFlex,
  W_POSE: classifyWPose,
  SQUAT: classifySquat,
  LUNGE_LEFT: pose => classifySpecificLunge(pose, 'LUNGE_LEFT'),
  LUNGE_RIGHT: pose => classifySpecificLunge(pose, 'LUNGE_RIGHT'),
  JUMPING_JACK_OPEN: pose => classifySpecificJumpingJack(pose, 'JUMPING_JACK_OPEN'),
  JUMPING_JACK_CLOSED: pose => classifySpecificJumpingJack(pose, 'JUMPING_JACK_CLOSED'),
};

/**
 * Evaluate directly whether the player's pose matches the active target challenge.
 * Prevents similar poses from shadowing the requested target.
 */
export function validatePoseForTarget(
  pose: DetectedPose,
  targetLabel: PoseLabel,
  options?: PoseValidationOptions,
): PoseValidationResult {
  const classifier = CLASSIFIERS_BY_LABEL[targetLabel];
  if (classifier) {
    const match = classifier(pose, options);
    if (match) return match;
  }
  return { isValid: false, label: 'UNKNOWN', confidence: 0 };
}

/**
 * Classify the pose and return the best matching validation result.
 * Used for general/fallback detection feedback.
 */
export function validatePose(
  pose: DetectedPose,
  options?: PoseValidationOptions,
): PoseValidationResult {
  const priorityOrder: PoseLabel[] = [
    'OVERHEAD_CLAP',
    'HANDS_UP',
    'HANDS_ON_HIPS',
    'SIDE_LEAN',
    'HAND_RIGHT_UP',
    'HAND_LEFT_UP',
    'T_POSE',
    'PRAYER_POSE',
    'ARMS_CROSSED',
    'BICEP_FLEX',
    'W_POSE',
    'SQUAT',
    'LUNGE_LEFT',
    'LUNGE_RIGHT',
    'JUMPING_JACK_OPEN',
    'JUMPING_JACK_CLOSED',
  ];

  for (const label of priorityOrder) {
    const result = CLASSIFIERS_BY_LABEL[label]?.(pose, options);
    if (result) return result;
  }

  return { isValid: false, label: 'UNKNOWN', confidence: 0 };
}

// ── 1. T-Pose ─────────────────────────────────────────────────

function classifyTPose(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const lElbow = lm(pose, PoseLandmarkType.LEFT_ELBOW);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const rElbow = lm(pose, PoseLandmarkType.RIGHT_ELBOW);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);

  if (!scale || !lShoulder || !lElbow || !lWrist || !rShoulder || !rElbow || !rWrist) {
    return null;
  }

  const leftAngle = angleBetweenPoints(lShoulder, lElbow, lWrist);
  const rightAngle = angleBetweenPoints(rShoulder, rElbow, rWrist);

  // Forgiving straightness (>= 125°) and shoulder-level vertical window
  const leftStraight = leftAngle >= 125;
  const rightStraight = rightAngle >= 125;
  const leftHorizontal = Math.abs(lWrist.y - lShoulder.y) <= scale * 0.85;
  const rightHorizontal = Math.abs(rWrist.y - rShoulder.y) <= scale * 0.85;
  const armsWide = distanceBetween(lWrist, rWrist) >= scale * 1.6;

  if (leftStraight && rightStraight && leftHorizontal && rightHorizontal && armsWide) {
    return {
      isValid: true,
      label: 'T_POSE',
      confidence: averageConfidence([lShoulder, lElbow, lWrist, rShoulder, rElbow, rWrist]),
    };
  }
  return null;
}

// ── 2. Y-Pose / Victory (Hands Up) ───────────────────────────

function classifyHandsUp(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);
  const nose = lm(pose, PoseLandmarkType.NOSE);

  if (!scale || !lShoulder || !rShoulder || !lWrist || !rWrist) return null;

  const topRefY = nose ? Math.min(nose.y + scale * 0.15, lShoulder.y) : lShoulder.y;
  const lRaised = lWrist.y < topRefY && lWrist.y < lShoulder.y - scale * 0.15;
  const rRaised = rWrist.y < topRefY && rWrist.y < rShoulder.y - scale * 0.15;
  const apart = distanceBetween(lWrist, rWrist) >= scale * 0.55;

  if (lRaised && rRaised && apart) {
    return {
      isValid: true,
      label: 'HANDS_UP',
      confidence: averageConfidence([lWrist, rWrist]),
    };
  }
  return null;
}

// ── 3 & 4. One Hand Up (Right / Left) ────────────────────────

function classifySpecificHandUp(
  pose: DetectedPose,
  target: 'HAND_RIGHT_UP' | 'HAND_LEFT_UP',
  options?: PoseValidationOptions,
): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const nose = lm(pose, PoseLandmarkType.NOSE);

  if (!scale || !lWrist || !rWrist || !lShoulder || !rShoulder) return null;

  const refHeadY = nose ? nose.y + scale * 0.2 : Math.min(lShoulder.y, rShoulder.y) - scale * 0.1;

  const leftWristUp = lWrist.y < refHeadY && lWrist.y < lShoulder.y - scale * 0.15;
  const rightWristDown = rWrist.y > rShoulder.y - scale * 0.15;

  const rightWristUp = rWrist.y < refHeadY && rWrist.y < rShoulder.y - scale * 0.15;
  const leftWristDown = lWrist.y > lShoulder.y - scale * 0.15;

  // Front camera mirrors the user's perception of left vs right
  const effectiveRightUp = options?.isFrontCamera
    ? leftWristUp && rightWristDown
    : rightWristUp && leftWristDown;
  const effectiveLeftUp = options?.isFrontCamera
    ? rightWristUp && leftWristDown
    : leftWristUp && rightWristDown;

  if (target === 'HAND_RIGHT_UP' && effectiveRightUp) {
    return {
      isValid: true,
      label: 'HAND_RIGHT_UP',
      confidence: options?.isFrontCamera ? lWrist.likelihood : rWrist.likelihood,
    };
  }
  if (target === 'HAND_LEFT_UP' && effectiveLeftUp) {
    return {
      isValid: true,
      label: 'HAND_LEFT_UP',
      confidence: options?.isFrontCamera ? rWrist.likelihood : lWrist.likelihood,
    };
  }
  return null;
}

// ── 5. Hands on Hips (Berkacak Pinggang) ─────────────────────

function classifyHandsOnHips(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const lElbow = lm(pose, PoseLandmarkType.LEFT_ELBOW);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const rElbow = lm(pose, PoseLandmarkType.RIGHT_ELBOW);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);

  if (!scale || !lShoulder || !lElbow || !lWrist || !rShoulder || !rElbow || !rWrist) {
    return null;
  }

  const lHip = lm(pose, PoseLandmarkType.LEFT_HIP);
  const rHip = lm(pose, PoseLandmarkType.RIGHT_HIP);

  const lAngle = angleBetweenPoints(lShoulder, lElbow, lWrist);
  const rAngle = angleBetweenPoints(rShoulder, rElbow, rWrist);

  const elbowsBent = lAngle >= 35 && lAngle <= 155 && rAngle >= 35 && rAngle <= 155;
  const elbowsWide = distanceBetween(lElbow, rElbow) >= scale * 0.95;
  const wristsBelowShoulders =
    lWrist.y > lShoulder.y + scale * 0.25 && rWrist.y > rShoulder.y + scale * 0.25;

  const nearHips =
    lHip && rHip
      ? distanceBetween(lWrist, lHip) <= scale * 1.35 &&
        distanceBetween(rWrist, rHip) <= scale * 1.35
      : distanceBetween(lWrist, rWrist) >= scale * 0.35 &&
        lWrist.y > lElbow.y &&
        rWrist.y > rElbow.y;

  if (elbowsBent && elbowsWide && wristsBelowShoulders && nearHips) {
    return {
      isValid: true,
      label: 'HANDS_ON_HIPS',
      confidence: averageConfidence([lShoulder, lElbow, lWrist, rShoulder, rElbow, rWrist]),
    };
  }
  return null;
}

// ── 6. Arms Crossed (Silang Tangan di Dada) ──────────────────

function classifyArmsCrossed(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lElbow = lm(pose, PoseLandmarkType.LEFT_ELBOW);
  const rElbow = lm(pose, PoseLandmarkType.RIGHT_ELBOW);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);

  if (!scale || !lShoulder || !rShoulder || !lElbow || !rElbow || !lWrist || !rWrist) {
    return null;
  }

  const chestMinY = Math.min(lShoulder.y, rShoulder.y) - scale * 0.15;
  const chestMaxY = Math.max(lShoulder.y, rShoulder.y) + scale * 1.35;
  const inChestBand =
    lWrist.y >= chestMinY &&
    lWrist.y <= chestMaxY &&
    rWrist.y >= chestMinY &&
    rWrist.y <= chestMaxY;

  const sameSideDist = distanceBetween(lWrist, lShoulder) + distanceBetween(rWrist, rShoulder);
  const crossedDist = distanceBetween(lWrist, rShoulder) + distanceBetween(rWrist, lShoulder);
  const crossedOver = crossedDist < sameSideDist * 0.96;

  if (inChestBand && crossedOver) {
    return {
      isValid: true,
      label: 'ARMS_CROSSED',
      confidence: averageConfidence([lShoulder, rShoulder, lElbow, rElbow, lWrist, rWrist]),
    };
  }
  return null;
}

// ── 7. Bicep Flex / Strong Pose ──────────────────────────────

function classifyBicepFlex(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lElbow = lm(pose, PoseLandmarkType.LEFT_ELBOW);
  const rElbow = lm(pose, PoseLandmarkType.RIGHT_ELBOW);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);

  if (!scale || !lShoulder || !rShoulder || !lElbow || !rElbow || !lWrist || !rWrist) {
    return null;
  }

  const lAngle = angleBetweenPoints(lShoulder, lElbow, lWrist);
  const rAngle = angleBetweenPoints(rShoulder, rElbow, rWrist);

  const elbowsBent = lAngle >= 30 && lAngle <= 135 && rAngle >= 30 && rAngle <= 135;
  const elbowsNearShoulderHeight =
    Math.abs(lElbow.y - lShoulder.y) <= scale * 0.7 &&
    Math.abs(rElbow.y - rShoulder.y) <= scale * 0.7;
  const wristsAboveElbows =
    lWrist.y < lElbow.y - scale * 0.1 && rWrist.y < rElbow.y - scale * 0.1;
  const elbowsWide = distanceBetween(lElbow, rElbow) >= scale * 1.15;

  if (elbowsBent && elbowsNearShoulderHeight && wristsAboveElbows && elbowsWide) {
    return {
      isValid: true,
      label: 'BICEP_FLEX',
      confidence: averageConfidence([lShoulder, rShoulder, lElbow, rElbow, lWrist, rWrist]),
    };
  }
  return null;
}

// ── 8. Prayer Pose / Namaste ─────────────────────────────────

function classifyPrayerPose(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lElbow = lm(pose, PoseLandmarkType.LEFT_ELBOW);
  const rElbow = lm(pose, PoseLandmarkType.RIGHT_ELBOW);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);
  const nose = lm(pose, PoseLandmarkType.NOSE);

  if (!scale || !lShoulder || !rShoulder || !lWrist || !rWrist) return null;

  const wristsTogether = distanceBetween(lWrist, rWrist) <= scale * 0.65;
  const minY = nose ? nose.y - scale * 0.1 : Math.min(lShoulder.y, rShoulder.y) - scale * 0.3;
  const maxY = Math.max(lShoulder.y, rShoulder.y) + scale * 1.15;
  const atChestLevel =
    lWrist.y >= minY && lWrist.y <= maxY && rWrist.y >= minY && rWrist.y <= maxY;

  const elbowsOutward =
    lElbow && rElbow
      ? distanceBetween(lElbow, rElbow) > distanceBetween(lWrist, rWrist) + scale * 0.1
      : true;

  if (wristsTogether && atChestLevel && elbowsOutward) {
    return {
      isValid: true,
      label: 'PRAYER_POSE',
      confidence: averageConfidence([lShoulder, rShoulder, lWrist, rWrist]),
    };
  }
  return null;
}

// ── 9. Overhead Clap / Diamond ───────────────────────────────

function classifyOverheadClap(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);
  const nose = lm(pose, PoseLandmarkType.NOSE);

  if (!scale || !lShoulder || !rShoulder || !lWrist || !rWrist) return null;

  const topLimit = nose ? nose.y + scale * 0.1 : Math.min(lShoulder.y, rShoulder.y) - scale * 0.25;
  const bothOverhead =
    lWrist.y < topLimit &&
    rWrist.y < topLimit &&
    lWrist.y < lShoulder.y - scale * 0.2 &&
    rWrist.y < rShoulder.y - scale * 0.2;
  const handsClose = distanceBetween(lWrist, rWrist) <= scale * 0.75;

  if (bothOverhead && handsClose) {
    return {
      isValid: true,
      label: 'OVERHEAD_CLAP',
      confidence: averageConfidence([lWrist, rWrist]),
    };
  }
  return null;
}

// ── 10. Side Lean / Tree Lean ────────────────────────────────

function classifySideLean(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);
  const nose = lm(pose, PoseLandmarkType.NOSE);

  if (!scale || !lShoulder || !rShoulder || !lWrist || !rWrist) return null;

  const headRefY = nose ? nose.y + scale * 0.05 : Math.min(lShoulder.y, rShoulder.y) - scale * 0.25;
  const leftHigh =
    lWrist.y < headRefY &&
    lWrist.y < lShoulder.y - scale * 0.35 &&
    rWrist.y > rShoulder.y + scale * 0.25;
  const rightHigh =
    rWrist.y < headRefY &&
    rWrist.y < rShoulder.y - scale * 0.35 &&
    lWrist.y > lShoulder.y + scale * 0.25;

  const torsoTilted = Math.abs(lShoulder.y - rShoulder.y) >= scale * 0.1;
  const centerX = (lShoulder.x + rShoulder.x) / 2;
  const armArcedOver =
    (leftHigh && Math.abs(lWrist.x - centerX) <= scale * 0.75) ||
    (rightHigh && Math.abs(rWrist.x - centerX) <= scale * 0.75);

  if ((leftHigh || rightHigh) && (torsoTilted || armArcedOver)) {
    return {
      isValid: true,
      label: 'SIDE_LEAN',
      confidence: averageConfidence([lShoulder, rShoulder, lWrist, rWrist]),
    };
  }
  return null;
}

// ── 11. W-Pose ───────────────────────────────────────────────

function classifyWPose(pose: DetectedPose): PoseValidationResult | null {
  const scale = getBodyScale(pose);
  const lShoulder = lm(pose, PoseLandmarkType.LEFT_SHOULDER);
  const rShoulder = lm(pose, PoseLandmarkType.RIGHT_SHOULDER);
  const lElbow = lm(pose, PoseLandmarkType.LEFT_ELBOW);
  const rElbow = lm(pose, PoseLandmarkType.RIGHT_ELBOW);
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);

  if (!scale || !lShoulder || !rShoulder || !lElbow || !rElbow || !lWrist || !rWrist) {
    return null;
  }

  const lAngle = angleBetweenPoints(lShoulder, lElbow, lWrist);
  const rAngle = angleBetweenPoints(rShoulder, rElbow, rWrist);

  const elbowsBent = lAngle >= 30 && lAngle <= 145 && rAngle >= 30 && rAngle <= 145;
  const elbowsLowerThanShoulders =
    lElbow.y > lShoulder.y + scale * 0.12 && rElbow.y > rShoulder.y + scale * 0.12;
  const wristsUpFromElbows =
    lWrist.y < lElbow.y - scale * 0.1 && rWrist.y < rElbow.y - scale * 0.1;
  const wristsOpen = distanceBetween(lWrist, rWrist) >= scale * 0.95;

  if (elbowsBent && elbowsLowerThanShoulders && wristsUpFromElbows && wristsOpen) {
    return {
      isValid: true,
      label: 'W_POSE',
      confidence: averageConfidence([lShoulder, rShoulder, lElbow, rElbow, lWrist, rWrist]),
    };
  }
  return null;
}

// ── Legacy Full-Body Classifiers (Kept for completeness/tests) ──

function classifySquat(pose: DetectedPose): PoseValidationResult | null {
  const lHip = lm(pose, PoseLandmarkType.LEFT_HIP);
  const lKnee = lm(pose, PoseLandmarkType.LEFT_KNEE);
  const lAnkle = lm(pose, PoseLandmarkType.LEFT_ANKLE);
  const rHip = lm(pose, PoseLandmarkType.RIGHT_HIP);
  const rKnee = lm(pose, PoseLandmarkType.RIGHT_KNEE);
  const rAnkle = lm(pose, PoseLandmarkType.RIGHT_ANKLE);

  if (!lHip || !lKnee || !lAnkle || !rHip || !rKnee || !rAnkle) return null;

  const leftKneeAngle = angleBetweenPoints(lHip, lKnee, lAnkle);
  const rightKneeAngle = angleBetweenPoints(rHip, rKnee, rAnkle);

  if (leftKneeAngle > 60 && leftKneeAngle < 130 && rightKneeAngle > 60 && rightKneeAngle < 130) {
    return {
      isValid: true,
      label: 'SQUAT',
      confidence: averageConfidence([lHip, lKnee, lAnkle, rHip, rKnee, rAnkle]),
    };
  }
  return null;
}

function classifySpecificLunge(
  pose: DetectedPose,
  target: 'LUNGE_LEFT' | 'LUNGE_RIGHT',
): PoseValidationResult | null {
  const lHip = lm(pose, PoseLandmarkType.LEFT_HIP);
  const lKnee = lm(pose, PoseLandmarkType.LEFT_KNEE);
  const lAnkle = lm(pose, PoseLandmarkType.LEFT_ANKLE);
  const rHip = lm(pose, PoseLandmarkType.RIGHT_HIP);
  const rKnee = lm(pose, PoseLandmarkType.RIGHT_KNEE);
  const rAnkle = lm(pose, PoseLandmarkType.RIGHT_ANKLE);

  if (!lHip || !lKnee || !lAnkle || !rHip || !rKnee || !rAnkle) return null;

  const leftAngle = angleBetweenPoints(lHip, lKnee, lAnkle);
  const rightAngle = angleBetweenPoints(rHip, rKnee, rAnkle);

  if (target === 'LUNGE_LEFT' && leftAngle > 65 && leftAngle < 120 && rightAngle > 145) {
    return { isValid: true, label: 'LUNGE_LEFT', confidence: 0.8 };
  }
  if (target === 'LUNGE_RIGHT' && rightAngle > 65 && rightAngle < 120 && leftAngle > 145) {
    return { isValid: true, label: 'LUNGE_RIGHT', confidence: 0.8 };
  }
  return null;
}

function classifySpecificJumpingJack(
  pose: DetectedPose,
  target: 'JUMPING_JACK_OPEN' | 'JUMPING_JACK_CLOSED',
): PoseValidationResult | null {
  const lWrist = lm(pose, PoseLandmarkType.LEFT_WRIST);
  const rWrist = lm(pose, PoseLandmarkType.RIGHT_WRIST);
  const lAnkle = lm(pose, PoseLandmarkType.LEFT_ANKLE);
  const rAnkle = lm(pose, PoseLandmarkType.RIGHT_ANKLE);
  const nose = lm(pose, PoseLandmarkType.NOSE);

  if (!lWrist || !rWrist || !lAnkle || !rAnkle || !nose) return null;

  const handsUp = lWrist.y < nose.y && rWrist.y < nose.y;
  const feetWide = Math.abs(lAnkle.x - rAnkle.x) > 0.2;
  const handsDown = lWrist.y > nose.y && rWrist.y > nose.y;
  const feetClose = Math.abs(lAnkle.x - rAnkle.x) < 0.1;

  if (target === 'JUMPING_JACK_OPEN' && handsUp && feetWide) {
    return { isValid: true, label: 'JUMPING_JACK_OPEN', confidence: 0.82 };
  }
  if (target === 'JUMPING_JACK_CLOSED' && handsDown && feetClose) {
    return { isValid: true, label: 'JUMPING_JACK_CLOSED', confidence: 0.82 };
  }
  return null;
}

// ── Score Calculator ─────────────────────────────────────────

/**
 * Calculate points earned for a valid pose.
 * Higher confidence = more points.
 */
export function calculatePoseScore(result: PoseValidationResult): number {
  if (!result.isValid) return 0;

  const basePoints: Record<PoseLabel, number> = {
    T_POSE: 10,
    HANDS_UP: 8,
    HAND_RIGHT_UP: 8,
    HAND_LEFT_UP: 8,
    HANDS_ON_HIPS: 10,
    ARMS_CROSSED: 10,
    BICEP_FLEX: 10,
    PRAYER_POSE: 10,
    OVERHEAD_CLAP: 10,
    SIDE_LEAN: 10,
    W_POSE: 10,
    SQUAT: 12,
    LUNGE_LEFT: 10,
    LUNGE_RIGHT: 10,
    JUMPING_JACK_OPEN: 8,
    JUMPING_JACK_CLOSED: 8,
    UNKNOWN: 0,
  };

  const base = basePoints[result.label] ?? 0;
  return Math.round(base * Math.max(result.confidence, 0.6));
}

/**
 * Calculate overall accuracy percentage for a game session.
 *
 * @param validPoses   number of poses correctly detected
 * @param totalFrames  total frames where a person was detected
 */
export function calculateAccuracy(validPoses: number, totalFrames: number): number {
  if (totalFrames === 0) return 0;
  return Math.min(100, Math.round((validPoses / totalFrames) * 100));
}
