/**
 * SnapFit — Real-time Pose Matching Fitness Game Screen
 *
 * Flow:
 *  1. Camera preview with zoom & camera flip controls
 *  2. Countdown → Active game (60 s timer)
 *  3. Every 1.5 s: photo → ML Kit → classify pose → score + skeleton overlay
 *  4. Game ends → instant summary modal + async background save to Firebase
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import type { CameraPosition } from 'react-native-vision-camera';
import { useCameraPermission } from '../../hooks/useCameraPermission';
import {
  detectPoseFromPhoto,
  releasePoseDetector,
} from '../../services/mlkit/poseDetectionService';
import {
  validatePose,
  validatePoseForTarget,
  calculatePoseScore,
  calculateAccuracy,
} from '../../utils/poseDetection/poseHelpers';
import {
  calculateNextStreak,
  checkAndUnlockAchievements,
  fetchUserStats,
  saveGameSession,
} from '../../services/firebase/databaseService';
import { COLORS, GAME_DURATION_SECONDS } from '../../constants';
import { devWarn } from '../../utils/devLog';
import type {
  GameStatus,
  GameChallenge,
  PoseValidationResult,
  PoseLandmark,
  UserStats,
} from '../../types';
import PoseOverlay from '../../components/game/PoseOverlay';
import GetReadyOverlay from '../../components/game/GetReadyOverlay';
import GameHud from '../../components/game/GameHud';
import PauseDialog from '../../components/game/PauseDialog';
import ResultCard, { type ResultAchievement } from '../../components/game/ResultCard';
import { backgroundMusic } from '../../services/audio';

// ── Challenges with Clear Indonesian UX Instructions ─────────

export interface ChallengeWithInstruction extends GameChallenge {
  instruction: string;
}

const HOLD_DURATION_MS = 3000;
const HOLD_GRACE_MS = 2000;
const MAX_CONSECUTIVE_MISSES = 2;

const CHALLENGES: ChallengeWithInstruction[] = [
  {
    id: '1',
    poseLabel: 'T_POSE',
    displayName: 'T-Pose',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Extend both arms out to the sides at shoulder level (forming a T)',
  },
  {
    id: '2',
    poseLabel: 'HANDS_UP',
    displayName: 'Y-Pose / Victory',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 8,
    instruction: 'Raise both arms up and outward to form a Y / V shape',
  },
  {
    id: '3',
    poseLabel: 'HAND_RIGHT_UP',
    displayName: 'Right Hand Up!',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 8,
    instruction: 'Raise your right hand above your head, keep your left hand down',
  },
  {
    id: '4',
    poseLabel: 'HAND_LEFT_UP',
    displayName: 'Left Hand Up!',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 8,
    instruction: 'Raise your left hand above your head, keep your right hand down',
  },
  {
    id: '5',
    poseLabel: 'HANDS_ON_HIPS',
    displayName: 'Hands on Hips',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Place both hands on your hips with elbows bent outward',
  },
  {
    id: '6',
    poseLabel: 'ARMS_CROSSED',
    displayName: 'Crossed Arms',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Cross both arms in front of your chest',
  },
  {
    id: '7',
    poseLabel: 'BICEP_FLEX',
    displayName: 'Bicep Flex!',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Lift arms to shoulder level and bend both elbows upward',
  },
  {
    id: '8',
    poseLabel: 'PRAYER_POSE',
    displayName: 'Prayer / Namaste',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Press both palms together right in front of your chest',
  },
  {
    id: '9',
    poseLabel: 'OVERHEAD_CLAP',
    displayName: 'Overhead Clap',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Raise both hands above your head with palms touching',
  },
  {
    id: '10',
    poseLabel: 'SIDE_LEAN',
    displayName: 'Side Lean',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Raise one arm overhead and the other down while leaning to the side',
  },
  {
    id: '11',
    poseLabel: 'W_POSE',
    displayName: 'W-Pose',
    emoji: '',
    durationMs: HOLD_DURATION_MS,
    pointsReward: 10,
    instruction: 'Tuck both elbows by your sides and raise hands to form a W',
  },
];

function getRandomChallenge(): ChallengeWithInstruction {
  return CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
}

// ── Component ────────────────────────────────────────────────

interface GameScreenProps {
  userId?: string; // passed from navigation / auth context
  displayName?: string;
  onBackToMenu?: () => void;
}

const GameScreen: React.FC<GameScreenProps> = ({
  userId = 'abidzar-tester',
  displayName,
  onBackToMenu,
}) => {
  // Camera permission & device
  const { isGranted, isLoading: permLoading, requestPermission } = useCameraPermission();
  const [cameraPosition, setCameraPosition] = useState<CameraPosition>('front');
  const device = useCameraDevice(cameraPosition);
  const cameraRef = useRef<Camera>(null);
  const [zoom, setZoom] = useState(1);
  const [resizeMode, setResizeMode] = useState<'cover' | 'contain'>('contain');

  // Game state
  const [gameStatus, setGameStatus] = useState<GameStatus>('IDLE');
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SECONDS);
  const [countdown, setCountdown] = useState(3);
  const [score, setScore] = useState(0);
  const [poseCount, setPoseCount] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [currentChallenge, setCurrentChallenge] = useState<ChallengeWithInstruction>(getRandomChallenge());
  const currentChallengeRef = useRef<ChallengeWithInstruction>(currentChallenge);
  const [landmarks, setLandmarks] = useState<PoseLandmark[] | null>(null);
  const [lastResult, setLastResult] = useState<PoseValidationResult | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSuccessHold, setIsSuccessHold] = useState(false);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [finalPoses, setFinalPoses] = useState(0);
  const [finalAccuracy, setFinalAccuracy] = useState(0);
  const [streakFrom, setStreakFrom] = useState(0);
  const [streakTo, setStreakTo] = useState(0);
  const [unlockedAchievement, setUnlockedAchievement] = useState<ResultAchievement | undefined>(
    undefined,
  );

  // Refs (avoid stale closures in intervals)
  const scoreRef = useRef(0);
  const poseCountRef = useRef(0);
  const framesRef = useRef(0);
  const gameStatusRef = useRef<GameStatus>('IDLE');
  const cameraPositionRef = useRef<CameraPosition>(cameraPosition);
  cameraPositionRef.current = cameraPosition;
  const userStatsRef = useRef<UserStats | null>(null);
  const detectionRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdTickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdStartTimeRef = useRef<number | null>(null);
  const lastValidHoldTimeRef = useRef<number>(0);
  const consecutiveMissFramesRef = useRef<number>(0);
  const lastTargetResultRef = useRef<PoseValidationResult | null>(null);
  const isDetectingRef = useRef(false);
  const isSuccessCooldownRef = useRef(false);
  const playerDisplayName =
    displayName?.trim() ||
    (userId === 'guest-player'
      ? 'Guest'
      : userId.length > 16
        ? `${userId.slice(0, 12)}...`
        : userId);

  // Pre-load current user stats so daily streak transition is accurate at game end
  useEffect(() => {
    let isCurrent = true;
    userStatsRef.current = null;
    if (!userId || userId === 'guest-player') {
      return;
    }

    fetchUserStats(userId)
      .then(stats => {
        if (isCurrent) {
          userStatsRef.current = stats;
        }
      })
      .catch(err => devWarn('[GameScreen] fetchUserStats note:', err));

    return () => {
      isCurrent = false;
    };
  }, [userId]);

  // Automatically maximize field-of-view when camera device loads
  useEffect(() => {
    if (device) {
      setZoom(device.minZoom);
    }
  }, [device]);

  // Musik latar: hanya berbunyi saat game aktif dan tidak dijeda
  useEffect(() => {
    if (gameStatus === 'ACTIVE' && !isPaused) {
      backgroundMusic.start();
    } else {
      backgroundMusic.stop();
    }
    return () => {
      backgroundMusic.stop();
    };
  }, [gameStatus, isPaused]);

  // Flip between front and back camera
  const toggleCameraPosition = useCallback(() => {
    setCameraPosition(prev => (prev === 'front' ? 'back' : 'front'));
  }, []);

  // Toggle between Full Body (contain, no cropping) and Full Screen (cover)
  const toggleResizeMode = useCallback(() => {
    setResizeMode(prev => (prev === 'contain' ? 'cover' : 'contain'));
  }, []);

  // Toggle between minZoom (ultra-wide/zoom out) and standard 1.0x
  const toggleZoom = useCallback(() => {
    if (!device) return;
    setZoom(prev => {
      const min = device.minZoom;
      return prev <= min + 0.05 ? Math.min(1.0, device.maxZoom) : min;
    });
  }, [device]);

  const resetHold = useCallback(() => {
    holdStartTimeRef.current = null;
    lastValidHoldTimeRef.current = 0;
    consecutiveMissFramesRef.current = 0;
    lastTargetResultRef.current = null;
    setHoldSecondsLeft(null);
    setHoldProgress(0);
  }, []);

  // Skip / Change to next challenge anytime
  const skipChallenge = useCallback(() => {
    let next = getRandomChallenge();
    while (CHALLENGES.length > 1 && next.id === currentChallengeRef.current.id) {
      next = getRandomChallenge();
    }
    currentChallengeRef.current = next;
    setCurrentChallenge(next);
    setLastResult(null);
    resetHold();
  }, [resetHold]);

  // ── Cleanup on unmount ──────────────────────────────────────

  useEffect(() => {
    return () => {
      clearIntervals();
      releasePoseDetector();
    };
  }, []);

  function clearIntervals() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (detectionRef.current) clearInterval(detectionRef.current);
    if (holdTickRef.current) clearInterval(holdTickRef.current);
    if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
    timerRef.current = null;
    detectionRef.current = null;
    holdTickRef.current = null;
    successTimeoutRef.current = null;
  }

  // ── Detection & Game Engine ─────────────────────────────────

  const captureAndDetect = useCallback(async () => {
    if (!cameraRef.current || isDetectingRef.current) return;
    isDetectingRef.current = true;

    try {
      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
        enableShutterSound: false,
      });

      framesRef.current += 1;
      setTotalFrames(framesRef.current);

      const pose = await detectPoseFromPhoto(`file://${photo.path}`);
      if (!pose) {
        setLandmarks(null);
        if (gameStatusRef.current === 'ACTIVE' && holdStartTimeRef.current !== null) {
          consecutiveMissFramesRef.current += 1;
          if (
            consecutiveMissFramesRef.current >= MAX_CONSECUTIVE_MISSES &&
            Date.now() - lastValidHoldTimeRef.current > HOLD_GRACE_MS
          ) {
            resetHold();
          }
        }
        return;
      }

      setLandmarks(pose.landmarks);
      const target = currentChallengeRef.current;
      const validationOptions = { isFrontCamera: cameraPositionRef.current === 'front' };
      const targetMatch = validatePoseForTarget(pose, target.poseLabel, validationOptions);
      const result = targetMatch.isValid
        ? targetMatch
        : validatePose(pose, validationOptions);
      setLastResult(result);

      if (gameStatusRef.current !== 'ACTIVE' || isSuccessCooldownRef.current) {
        return;
      }

      const now = Date.now();
      if (targetMatch.isValid) {
        consecutiveMissFramesRef.current = 0;
        lastTargetResultRef.current = targetMatch;
        if (holdStartTimeRef.current === null) {
          holdStartTimeRef.current = now;
          lastValidHoldTimeRef.current = now;
          setHoldSecondsLeft(Math.ceil(HOLD_DURATION_MS / 1000));
          setHoldProgress(0);
        } else {
          lastValidHoldTimeRef.current = now;
        }
      } else if (holdStartTimeRef.current !== null) {
        consecutiveMissFramesRef.current += 1;
        if (
          consecutiveMissFramesRef.current >= MAX_CONSECUTIVE_MISSES &&
          now - lastValidHoldTimeRef.current > HOLD_GRACE_MS
        ) {
          resetHold();
        }
      }
    } catch (err) {
      // Camera not ready mid-frame → ignore silently
    } finally {
      isDetectingRef.current = false;
    }
  }, [resetHold]);

  const endGame = useCallback(async () => {
    clearIntervals();
    resetHold();
    gameStatusRef.current = 'ENDED';
    setGameStatus('ENDED');
    setLandmarks(null);

    const now = Date.now();
    const accuracy = calculateAccuracy(poseCountRef.current, framesRef.current);
    setFinalScore(scoreRef.current);
    setFinalPoses(poseCountRef.current);
    setFinalAccuracy(accuracy);

    const optimistic = calculateNextStreak(
      userStatsRef.current ?? undefined,
      undefined,
      now,
    );
    setStreakFrom(optimistic.streakFrom);
    setStreakTo(optimistic.streakTo);

    if (userStatsRef.current) {
      userStatsRef.current = {
        ...userStatsRef.current,
        currentStreak: optimistic.streakTo,
        bestStreak: optimistic.bestStreak,
        lastStreakDate: optimistic.lastStreakDate,
      };
    } else {
      userStatsRef.current = {
        totalGames: 1,
        totalScore: scoreRef.current,
        totalPoses: poseCountRef.current,
        bestScore: scoreRef.current,
        averageAccuracy: accuracy,
        currentStreak: optimistic.streakTo,
        bestStreak: optimistic.bestStreak,
        lastStreakDate: optimistic.lastStreakDate,
      };
    }

    // Show summary modal immediately so user never waits!
    setShowSummary(true);

    if (!userId || userId === 'guest-player') {
      setIsSaving(false);
      return;
    }

    // Save to Firebase in the background (non-blocking)
    setIsSaving(true);
    saveGameSession(
      {
        userId,
        score: scoreRef.current,
        poseCount: poseCountRef.current,
        duration: GAME_DURATION_SECONDS,
        accuracy,
        timestamp: now,
      },
      result => {
        setStreakFrom(result.streakFrom);
        setStreakTo(result.streakTo);
        userStatsRef.current = result.stats;

        checkAndUnlockAchievements(userId, result.stats, accuracy)
          .then(newlyUnlocked => {
            if (newlyUnlocked.length > 0) {
              const first = newlyUnlocked[0];
              setUnlockedAchievement({
                emoji: first.emoji,
                title: first.title,
                description: first.description,
              });
            }
          })
          .catch(err =>
            devWarn('[GameScreen] Achievement check note:', err),
          );
      },
    )
      .catch(err => devWarn('[GameScreen] Session save note:', err))
      .finally(() => setIsSaving(false));
  }, [resetHold, userId]);

  // ── Game Loop ───────────────────────────────────────────────

  const startActiveLoops = useCallback(
    (initialRemaining: number) => {
      let remaining = initialRemaining;
      timerRef.current = setInterval(() => {
        remaining -= 1;
        setTimeLeft(remaining);
        if (remaining <= 0) {
          endGame();
        }
      }, 1000);

      // Fast real-time pose tracking loop (every 250ms)
      detectionRef.current = setInterval(async () => {
        await captureAndDetect();
      }, 250);

      // 3-second pose hold countdown ticker
      holdTickRef.current = setInterval(() => {
        if (holdStartTimeRef.current === null || isSuccessCooldownRef.current) {
          return;
        }
        const now = Date.now();
        // Do not expire hold while camera takePhoto/ML Kit is mid-frame;
        // reset only after multiple confirmed misses or a long stall.
        if (
          !isDetectingRef.current &&
          consecutiveMissFramesRef.current >= MAX_CONSECUTIVE_MISSES &&
          now - lastValidHoldTimeRef.current > HOLD_GRACE_MS
        ) {
          resetHold();
          return;
        }

        const elapsed = now - holdStartTimeRef.current;
        const progress = Math.min(1, elapsed / HOLD_DURATION_MS);
        const secsLeft = Math.max(1, Math.ceil((HOLD_DURATION_MS - elapsed) / 1000));
        setHoldProgress(progress);
        setHoldSecondsLeft(secsLeft);

        if (elapsed >= HOLD_DURATION_MS) {
          holdStartTimeRef.current = null;
          isSuccessCooldownRef.current = true;
          setHoldSecondsLeft(null);
          setHoldProgress(1);
          setIsSuccessHold(true);

          const target = currentChallengeRef.current;
          const matchedResult = lastTargetResultRef.current;
          const pts =
            target.pointsReward ||
            (matchedResult ? calculatePoseScore(matchedResult) : 10);
          scoreRef.current += pts;
          poseCountRef.current += 1;
          setScore(scoreRef.current);
          setPoseCount(poseCountRef.current);

          successTimeoutRef.current = setTimeout(() => {
            let next = getRandomChallenge();
            while (CHALLENGES.length > 1 && next.id === currentChallengeRef.current.id) {
              next = getRandomChallenge();
            }
            currentChallengeRef.current = next;
            setCurrentChallenge(next);
            setIsSuccessHold(false);
            setHoldProgress(0);
            lastTargetResultRef.current = null;
            isSuccessCooldownRef.current = false;
          }, 900);
        }
      }, 100);
    },
    [captureAndDetect, endGame, resetHold],
  );

  const startGame = useCallback(() => {
    // Reset state
    clearIntervals();
    resetHold();
    scoreRef.current = 0;
    poseCountRef.current = 0;
    framesRef.current = 0;
    setScore(0);
    setPoseCount(0);
    setTotalFrames(0);
    setTimeLeft(GAME_DURATION_SECONDS);
    setLastResult(null);
    setLandmarks(null);
    setUnlockedAchievement(undefined);
    gameStatusRef.current = 'ACTIVE';
    setGameStatus('ACTIVE');
    isSuccessCooldownRef.current = false;
    setIsSuccessHold(false);
    const firstChallenge = getRandomChallenge();
    currentChallengeRef.current = firstChallenge;
    setCurrentChallenge(firstChallenge);

    startActiveLoops(GAME_DURATION_SECONDS);
  }, [resetHold, startActiveLoops]);

  // ── Countdown → Start ───────────────────────────────────────

  const startCountdown = useCallback(() => {
    clearIntervals();
    resetHold();
    gameStatusRef.current = 'COUNTDOWN';
    setGameStatus('COUNTDOWN');
    setCountdown(3);
    setLandmarks(null);

    // Run pose detection during countdown so GetReadyOverlay reflects body status
    detectionRef.current = setInterval(async () => {
      await captureAndDetect();
    }, 300);

    let count = 3;
    const id = setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count === 0) {
        clearInterval(id);
        if (detectionRef.current) {
          clearInterval(detectionRef.current);
          detectionRef.current = null;
        }
        startGame();
      }
    }, 1000);
  }, [captureAndDetect, resetHold, startGame]);

  const restartGame = useCallback(() => {
    setShowSummary(false);
    setIsPaused(false);
    clearIntervals();
    resetHold();
    gameStatusRef.current = 'IDLE';
    setGameStatus('IDLE');
    setTimeLeft(GAME_DURATION_SECONDS);
    setScore(0);
    setPoseCount(0);
    setLandmarks(null);
    setLastResult(null);
    setIsSuccessHold(false);
    isSuccessCooldownRef.current = false;
    startCountdown();
  }, [resetHold, startCountdown]);

  // ── Pause Handlers (Oki PauseDialog integration) ───────────

  const handlePause = useCallback(() => {
    clearIntervals();
    resetHold();
    gameStatusRef.current = 'PAUSED';
    setIsPaused(true);
  }, [resetHold]);

  const handleResume = useCallback(() => {
    setIsPaused(false);
    gameStatusRef.current = 'ACTIVE';
    startActiveLoops(timeLeft);
  }, [timeLeft, startActiveLoops]);

  const handleRestartFromPause = useCallback(() => {
    setIsPaused(false);
    clearIntervals();
    resetHold();
    startCountdown();
  }, [resetHold, startCountdown]);

  const handleQuitFromPause = useCallback(() => {
    setIsPaused(false);
    clearIntervals();
    resetHold();
    gameStatusRef.current = 'IDLE';
    setGameStatus('IDLE');
    setLandmarks(null);
    if (onBackToMenu) {
      onBackToMenu();
    }
  }, [onBackToMenu, resetHold]);

  // ── Permission Screen ───────────────────────────────────────

  if (permLoading) {
    return (
      <View style={styles.centeredContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.infoText}>Checking camera permission...</Text>
        {onBackToMenu && (
          <TouchableOpacity style={styles.primaryButton} onPress={onBackToMenu}>
            <Text style={styles.primaryButtonText}>Back to Menu</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  if (!isGranted) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.icon}>📷</Text>
        <Text style={styles.titleText}>Camera Permission Required</Text>
        <Text style={styles.infoText}>
          SnapFit needs camera access to detect your poses.
        </Text>
        <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
          <Text style={styles.primaryButtonText}>Allow Camera</Text>
        </TouchableOpacity>
        {onBackToMenu && (
          <TouchableOpacity style={styles.secondaryButton} onPress={onBackToMenu}>
            <Text style={styles.secondaryButtonText}>Back to Menu</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.icon}>❌</Text>
        <Text style={styles.infoText}>Camera is unavailable on this device.</Text>
        {onBackToMenu && (
          <TouchableOpacity style={styles.primaryButton} onPress={onBackToMenu}>
            <Text style={styles.primaryButtonText}>Back to Menu</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // ── Main Render ─────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* ── Camera Feed with Zoom and Pinch Gesture ── */}
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={gameStatus !== 'ENDED'}
        photo={true}
        zoom={zoom}
        enableZoomGesture={true}
        resizeMode={resizeMode}
      />

      {/* ── Skeletal Pose Tracker Overlay (Real-time Skeleton) ── */}
      {gameStatus === 'ACTIVE' && (
        <PoseOverlay
          landmarks={landmarks}
          isMatched={Boolean(
            isSuccessHold ||
              holdSecondsLeft !== null ||
              (lastResult?.isValid && lastResult.label === currentChallenge.poseLabel),
          )}
          resizeMode={resizeMode}
        />
      )}

      {/* ── Top HUD (Oki's GameHud) & Camera Controls ── */}
      {gameStatus === 'ACTIVE' && (
        <SafeAreaView edges={['top']} style={styles.hudSafeArea}>
          <GameHud
            poseCount={poseCount}
            secondsLeft={timeLeft}
            onPause={handlePause}
          />
          <View style={styles.cameraControlsBar}>
            <View style={styles.scorePill}>
              <Text style={styles.scorePillText}>⭐ {score} pts</Text>
            </View>
            <TouchableOpacity style={styles.controlPill} onPress={toggleResizeMode}>
              <Text style={styles.controlPillText}>
                {resizeMode === 'contain' ? '📐 Full Body' : '📐 Full Screen'}
              </Text>
            </TouchableOpacity>
            {device.minZoom < 1 && (
              <TouchableOpacity style={styles.controlPill} onPress={toggleZoom}>
                <Text style={styles.controlPillText}>
                  🔍 Zoom: {zoom.toFixed(1)}x {zoom <= device.minZoom + 0.05 ? '(Wide)' : ''}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.controlPill} onPress={toggleCameraPosition}>
              <Text style={styles.controlPillText}>
                🔄 {cameraPosition === 'front' ? 'Back Camera' : 'Front Camera'}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}

      {/* ── Pause Dialog (Oki's PauseDialog) ── */}
      <PauseDialog
        visible={isPaused}
        poseCount={poseCount}
        secondsLeft={timeLeft}
        onResume={handleResume}
        onRestart={handleRestartFromPause}
        onQuit={handleQuitFromPause}
      />

      {/* ── Challenge Card & Live Pose Guidance ── */}
      {gameStatus === 'ACTIVE' && (
        <View style={styles.challengeCard}>
          <View style={styles.challengeHeader}>
            <View style={styles.challengeTitleBlock}>
              <Text style={styles.challengeLabel}>CURRENT CHALLENGE:</Text>
              <Text style={styles.challengeText}>{currentChallenge.displayName}</Text>
            </View>
            <TouchableOpacity style={styles.skipButton} onPress={skipChallenge}>
              <Text style={styles.skipButtonText}>Skip</Text>
            </TouchableOpacity>
          </View>

          {/* Clear English Instruction */}
          <View style={styles.instructionBox}>
            <Text style={styles.challengeInstruction}>{currentChallenge.instruction}</Text>
          </View>

          {/* Live Pose Detection & Compact 3s Hold Countdown */}
          {isSuccessHold ? (
            <Text style={[styles.feedbackText, styles.feedbackSuccess]}>
              {`🎉 Pose Matched! +${currentChallenge.pointsReward} pts`}
            </Text>
          ) : holdSecondsLeft !== null ? (
            <View style={styles.holdContainer}>
              <View style={styles.holdRow}>
                <View style={styles.holdBadge}>
                  <Text style={styles.holdBadgeText}>
                    {`⏱️ Hold ${holdSecondsLeft}s`}
                  </Text>
                </View>
                <Text style={styles.holdHintText}>Keep holding...</Text>
              </View>
              <View style={styles.holdTrack}>
                <View
                  style={[
                    styles.holdFill,
                    { width: `${Math.round(holdProgress * 100)}%` },
                  ]}
                />
              </View>
            </View>
          ) : lastResult ? (
            <Text
              style={[
                styles.feedbackText,
                lastResult.isValid && lastResult.label === currentChallenge.poseLabel
                  ? styles.feedbackSuccess
                  : styles.feedbackFail,
              ]}>
              {lastResult.isValid && lastResult.label === currentChallenge.poseLabel
                ? '✅ Pose Matched! Hold for 3 seconds...'
                : lastResult.isValid
                ? `⚠️ Detected ${lastResult.label.replace(/_/g, ' ')}`
                : '❌ Match the pose shown above'}
            </Text>
          ) : (
            <Text style={styles.feedbackIdle}>
              👤 Position your upper body facing the camera
            </Text>
          )}
        </View>
      )}

      {/* ── Countdown Overlay (Oki's GetReadyOverlay) ── */}
      {gameStatus === 'COUNTDOWN' && (
        <GetReadyOverlay
          count={countdown}
          bodyDetected={Boolean(landmarks && landmarks.length >= 10)}
          durationSeconds={GAME_DURATION_SECONDS}
        />
      )}

      {/* ── Idle Start Screen ── */}
      {gameStatus === 'IDLE' && (
        <View style={styles.idleOverlay}>
          <Text style={styles.appTitle}>SnapFit 💪</Text>
          <View style={styles.userBadge}>
            <Text style={styles.userBadgeText}>
              👤 Player: {playerDisplayName}
            </Text>
          </View>
          <Text style={styles.infoText}>
            Position your camera so your upper body down to your hips is clearly visible.
          </Text>
          <Text style={styles.subInfoText}>
            Pinch the screen or tap Wide to zoom out.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={startCountdown}>
            <Text style={styles.primaryButtonText}>Start Game (60s)</Text>
          </TouchableOpacity>
          {onBackToMenu && (
            <TouchableOpacity style={styles.secondaryButton} onPress={onBackToMenu}>
              <Text style={styles.secondaryButtonText}>Back to Menu</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ── Game Summary Modal (Oki's ResultCard) ── */}
      <Modal visible={showSummary} animationType="slide">
        <ResultCard
          poseCount={finalPoses}
          posePerMinute={finalPoses / (GAME_DURATION_SECONDS / 60)}
          streakFrom={streakFrom}
          streakTo={streakTo}
          newAchievement={unlockedAchievement}
          saved={!isSaving && userId !== 'guest-player'}
          onPlayAgain={restartGame}
          onContinue={() => {
            setShowSummary(false);
            setGameStatus('IDLE');
            if (onBackToMenu) {
              onBackToMenu();
            }
          }}
        />
      </Modal>
    </View>
  );
};

// ── Styles ───────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centeredContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  icon: { fontSize: 56 },
  titleText: { color: COLORS.text, fontSize: 22, fontWeight: 'bold', textAlign: 'center' },
  appTitle: { color: COLORS.primary, fontSize: 36, fontWeight: 'bold', textAlign: 'center' },
  userBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  userBadgeText: {
    color: '#00E5FF',
    fontSize: 13,
    fontWeight: '600',
  },
  infoText: { color: COLORS.textSecondary, fontSize: 15, textAlign: 'center', paddingHorizontal: 16 },
  subInfoText: { color: '#AAA', fontSize: 13, textAlign: 'center', marginTop: -6 },

  // Top HUD & Camera Controls
  hudSafeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingBottom: 6,
  },
  cameraControlsBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    flexWrap: 'wrap',
  },
  scorePill: {
    backgroundColor: 'rgba(255, 215, 0, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  scorePillText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: 'bold',
  },
  controlPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  controlPillText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // Challenge Card
  challengeCard: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(15, 15, 25, 0.88)',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.4)',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  challengeTitleBlock: { flex: 1 },
  challengeLabel: { color: COLORS.primary, fontSize: 11, fontWeight: 'bold', letterSpacing: 0.5 },
  challengeText: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
  skipButton: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },

  instructionBox: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  challengeInstruction: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },

  feedbackText: { fontSize: 14, fontWeight: '700', textAlign: 'center', marginTop: 2 },
  feedbackSuccess: { color: '#00FF66' },
  feedbackFail: { color: '#FF7043' },
  feedbackIdle: { color: '#AAA', fontSize: 12, textAlign: 'center', fontStyle: 'italic' },
  holdContainer: {
    marginTop: 4,
    gap: 6,
  },
  holdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  holdBadge: {
    backgroundColor: 'rgba(0, 255, 102, 0.2)',
    borderWidth: 1,
    borderColor: '#00FF66',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  holdBadgeText: {
    color: '#00FF66',
    fontSize: 12,
    fontWeight: '700',
  },
  holdHintText: {
    color: '#D5FFE6',
    fontSize: 12,
    fontWeight: '500',
  },
  holdTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  holdFill: {
    height: '100%',
    backgroundColor: '#00FF66',
    borderRadius: 2,
  },

  // Idle Overlay
  idleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 32,
  },

  // Buttons
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 30,
    marginTop: 8,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#FFF', fontSize: 17, fontWeight: 'bold' },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 30,
    marginTop: 4,
    alignItems: 'center',
  },
  secondaryButtonText: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
});

export default GameScreen;
