import { PoseLandmarkType } from '../../../src/types';
import { devError, devLog, devWarn } from '../../../src/utils/devLog';

const mockPlatform = { OS: 'android' as 'android' | 'ios' };
const mockNativeModules: { MLKitPoseDetection?: Record<string, jest.Mock> } = {};

jest.mock('react-native', () => ({
  Platform: mockPlatform,
  NativeModules: mockNativeModules,
}));

describe('devLog utilities', () => {
  const globalAny = globalThis as unknown as { __DEV__: boolean };
  const originalDev = globalAny.__DEV__;

  afterEach(() => {
    globalAny.__DEV__ = originalDev;
    jest.restoreAllMocks();
  });

  it('emits console output when __DEV__ is true', () => {
    globalAny.__DEV__ = true;
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    devLog('hello');
    devWarn('heads up');
    devError('oops');

    expect(logSpy).toHaveBeenCalledWith('hello');
    expect(warnSpy).toHaveBeenCalledWith('heads up');
    expect(errorSpy).toHaveBeenCalledWith('oops');
  });

  it('suppresses console output in production builds (__DEV__ === false)', () => {
    globalAny.__DEV__ = false;
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    devLog('secret');
    devWarn('warning');
    devError('error');

    expect(logSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});

describe('poseDetectionService', () => {
  const samplePoseJson = JSON.stringify({
    landmarks: [
      { type: PoseLandmarkType.NOSE, x: 0.5, y: 0.2, z: 0, likelihood: 0.95 },
      {
        type: PoseLandmarkType.LEFT_SHOULDER,
        x: 0.6,
        y: 0.35,
        z: 0,
        likelihood: 0.92,
      },
    ],
    timestamp: 1700000000000,
  });

  function loadService(
    nativeModule: Record<string, jest.Mock> | undefined,
    platformOs: 'android' | 'ios' = 'android',
  ) {
    mockPlatform.OS = platformOs;
    mockNativeModules.MLKitPoseDetection = nativeModule;
    let mod!: typeof import('../../../src/services/mlkit/poseDetectionService');
    jest.isolateModules(() => {
      mod = require('../../../src/services/mlkit/poseDetectionService');
    });
    return mod;
  }

  afterEach(() => {
    mockPlatform.OS = 'android';
    mockNativeModules.MLKitPoseDetection = undefined;
    jest.restoreAllMocks();
  });

  it('throws on non-Android platforms', async () => {
    const service = loadService(undefined, 'ios');
    await expect(service.detectPoseFromPhoto('file://frame.jpg')).rejects.toThrow(
      'MLKit Pose Detection is Android-only in this build.',
    );
  });

  it('parses landmarks returned by the native ML Kit detectPose bridge', async () => {
    const detectPose = jest.fn().mockResolvedValue(samplePoseJson);
    const service = loadService({
      detectPose,
      detectPoseFromBase64: jest.fn(),
      release: jest.fn().mockResolvedValue(undefined),
    });

    const pose = await service.detectPoseFromPhoto('file://frame.jpg');
    expect(detectPose).toHaveBeenCalledWith('file://frame.jpg');
    expect(pose?.landmarks).toHaveLength(2);
    expect(service.getLandmark(pose!, PoseLandmarkType.NOSE)?.likelihood).toBe(0.95);
  });

  it('parses base64 detections and returns null on malformed native payloads', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const detectPoseFromBase64 = jest
      .fn()
      .mockResolvedValueOnce(samplePoseJson)
      .mockResolvedValueOnce('invalid-json');
    const release = jest.fn().mockResolvedValue(undefined);

    const service = loadService({
      detectPose: jest.fn(),
      detectPoseFromBase64,
      release,
    });

    const ok = await service.detectPoseFromBase64('ZmFrZQ==');
    expect(ok?.landmarks[0].type).toBe(PoseLandmarkType.NOSE);

    const bad = await service.detectPoseFromBase64('ZmFrZQ==');
    expect(bad).toBeNull();

    await service.releasePoseDetector();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('falls back to a 33-landmark mock pose when native module is unavailable', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const service = loadService(undefined, 'android');

    const pose = await service.detectPoseFromPhoto('file://frame.jpg');
    expect(pose).not.toBeNull();
    expect(pose?.landmarks).toHaveLength(33);
  });
});
