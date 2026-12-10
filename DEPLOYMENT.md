# SnapFit — Deployment & Architecture Documentation

This document describes the production architecture, environment requirements, local run steps, Android release APK build procedure, and known limitations for **SnapFit** (Kelompok 8 — IF670L).

---

## 1. Production Architecture

```text
[Physical Android Device — React Native 0.88.1 / newArchEnabled=false]
  ├── UI & State Router (App.tsx): Welcome, Login, Register, Home, Profile, EditProfile, Stats, Achievements, Settings
  ├── Local Device Modules:
  │     ├── VisionCamera v4 (live preview + 250 ms takePhoto() capture -> temporary local file)
  │     ├── React Native NativeModule Bridge -> MLKitPoseDetectionModule.kt (STREAM_MODE, bundled .tflite models, 33 landmarks)
  │     ├── MusicPlayer.ts (shuffled BGM: bgm_1.mp3–bgm_3.mp3 via react-native-sound-player)
  │     └── AsyncStorage (persisted audio settings + local profile picture URI per uid)
  │
  ▼ (@react-native-firebase/auth & @react-native-firebase/firestore — 5s non-blocking timeout)
[Firebase Cloud Backend — Enforced by firestore.rules (request.auth.uid == userId)]
  ├── Firebase Authentication (Email/Password & session tokens)
  └── Cloud Firestore
        ├── users/{uid} (displayName, stats, currentStreak, bestStreak, lastPlayedAt)
        ├── users/{uid}/unlockedAchievements/{achievementId}
        ├── gameSessions/{sessionId}
        └── achievements/{achievementId}
```

> **Architecture Note:** Client-cloud communication uses the official `@react-native-firebase/auth` and `@react-native-firebase/firestore` native SDKs directly, secured server-side by [`firestore.rules`](./firestore.rules) (`request.auth.uid == userId`) and atomic `runTransaction` updates for stats and daily streaks. Camera frames are processed 100% on-device via Google ML Kit and are never uploaded externally.

---

## 2. Environment Requirements

* **Development & Build OS:** Windows 11 (verified; `android/app/build.gradle` configures `buildStagingDirectory "C:/cxx"` to prevent Windows CMake Ninja path-length errors) or macOS/Linux with Android SDK.
* **Target Device OS:** Android 7.0 (`minSdkVersion 24`) through Android 16 (`compileSdkVersion 37`, `targetSdkVersion 36`); tested on Xiaomi HyperOS (Android 16, ARM64-v8a).
* **Runtime & Build Tool Versions:**
  * **Node.js:** `v22.22.0` (`package.json` `engines.node >= 22.11.0`)
  * **npm:** `10.9.4`
  * **React / React Native:** `React 19.3.0` / `React Native 0.88.1`
  * **TypeScript:** `^6.0.3`
  * **Gradle Wrapper:** `9.4.1`
  * **Kotlin:** `2.1.0`
  * **Android SDK & NDK:** `buildToolsVersion 37.0.0`, `ndkVersion 30.0.16248370`
* **External Services & Core Dependencies:**
  * Firebase Authentication (Email/Password) & Cloud Firestore
  * Google ML Kit Pose Detection (`com.google.mlkit:pose-detection:18.0.0-beta5`, `com.google.mlkit:pose-detection-accurate:18.0.0-beta5`, with bundled `.tflite` models)
  * `react-native-vision-camera` (`^4.7.3`), `react-native-sound-player` (`0.14.5`), `react-native-image-picker` (`^8.3.0`), `react-native-permissions` (`^5.6.3`), `@react-native-async-storage/async-storage` (`^2.2.0`)

---

## 3. Running Locally (Step-by-Step)

1. **Clone & Install**
   ```bash
   git clone https://github.com/waerooo/IF670_Snapfit.git
   cd IF670_Snapfit
   npm install
   ```

2. **Configure Git-Ignored Environment & Firebase Files**
   * Copy `src/config/env.example.ts` to `src/config/env.ts` and populate Firebase keys if required (`src/config/firebase.config.ts` imports `./env`).
   * Download `google-services.json` from **Firebase Console -> Project Settings -> Your Apps -> Android (`com.posedetectiongame`)** (or obtain restricted private access from the team maintainer; never upload secrets publicly) and place it at:
     ```text
     android/app/google-services.json
     ```
   * Ensure Firebase Authentication (Email/Password) and Cloud Firestore are enabled and [`firestore.rules`](./firestore.rules) is deployed.

3. **Run Debug Build on Physical Android Device**
   * Enable **USB Debugging** on your Android device and confirm connection with `adb devices`.
   * Start Metro and launch Android build:
     ```bash
     npm start
     # In another terminal:
     npm run android
     ```

---

## 4. Building & Deploying the Signed Release APK

1. **Pre-Release Verification**
   ```bash
   npx tsc --noEmit
   npx jest --runInBand
   ```

2. **Configure Release Keystore (First-Time Setup Only)**
   * Generate a release keystore (git-ignored via `*.keystore` in `.gitignore`):
     ```bash
     keytool -genkeypair -v -storetype PKCS12 \
       -keystore android/app/snapfit-release.keystore \
       -alias snapfit-key -keyalg RSA -keysize 2048 -validity 10000
     ```
   * Copy `android/keystore.properties.example` to `android/keystore.properties` and set `storeFile`, `storePassword`, `keyAlias`, and `keyPassword`. (`android/keystore.properties` is also git-ignored.)

3. **Build Standalone Signed Release APK**
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
   * **Output artifact:** `android/app/build/outputs/apk/release/app-release.apk` (`~130.6 MB` / `136,936,256` bytes, `applicationId: com.posedetectiongame`, `versionCode: 1`, `versionName: "1.0"`).
   * The APK bundles JavaScript, native shared libraries, and ML Kit `.tflite` models and runs standalone without Metro.

4. **Install or Distribute**
   * **Direct USB sideload:**
     ```bash
     adb install -r android/app/build/outputs/apk/release/app-release.apk
     ```
   * **Distribution:** Upload `app-release.apk` to the release share folder ([Google Drive APK Folder](https://drive.google.com/drive/folders/1F2vz_lzfY-bAu7xaQyxkQnUXr5Hw10vS?usp=sharing)).

---

## 5. Known Limitations

1. **Skeleton Tracking Delay vs. UI Preview FPS (`250 ms` Polling):** While the React Native UI and camera preview render smoothly at `119.7 FPS` and native ML Kit inference takes `25–35 ms`, `GameScreen` polls `captureAndDetect()` every `250 ms` via `takePhoto()` (writing a temporary JPEG cache file read across the React Native Bridge) rather than a JSI `useFrameProcessor`. Effective skeleton updates refresh ~2–4 times/sec, introducing slight visual lag during rapid movement.
2. **Android-Only Native ML Kit Bridge:** `src/services/mlkit/poseDetectionService.ts` enforces `assertAndroid()`; an iOS Swift/Objective-C bridge is not implemented.
3. **Sound Effect Toggle Is UI-Only:** `Background Music` in `SettingScreenWIP` controls real shuffled workout BGM (`bgm_1.mp3`–`bgm_3.mp3`), whereas `Sound Effect` currently persists only the UI boolean (`setSoundEffectsEnabled`) without concurrent SFX audio assets/triggers.
4. **State-Based Screen Router & Local Avatar Storage:** Active navigation uses React state in `App.tsx` + Android `BackHandler` rather than the unused `src/navigation/AppNavigator.tsx`, and custom profile pictures are stored locally on-device via `AsyncStorage` rather than Firebase Storage.
5. **Universal APK Size (~130.6 MB):** `enableProguardInReleaseBuilds = false` and no ABI splits are configured in `android/app/build.gradle` for build stability, producing a single universal APK containing bundled ML Kit models and ABIs.
