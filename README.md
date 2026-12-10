# SnapFit — On-Device AI Pose Detection Fitness Game

**Course:** IF670L — Cross-Platform Mobile Programming (Universitas Multimedia Nusantara, 2026)  
**Group:** Kelompok 8

SnapFit is an Android fitness & stretching game built with **React Native** and **Google ML Kit Pose Detection**. Players strike and hold target poses in front of their smartphone camera while an on-device Kotlin native module tracks 33 body landmarks in real time, scores completed poses, plays shuffled workout background music, and syncs sessions, daily streaks, and achievements to **Cloud Firestore**.

---

## Team Members (Kelompok 8)

| Name | NIM | Role |
| :--- | :--- | :--- |
| Muhammad Abidzar Prayitno | 00000100948 | AI/ML Kit Native Bridge, VisionCamera Gameplay Loop, Firestore Integration, Release APK Build & QA |
| Oki Rahmat Ramadhan | 00000075792 | UI/UX Design System, Screen Layouts, Gameplay BGM & Playlist Shuffle |
| Eric Wang | 00000077629 | Firebase Auth, Display Name Rollout, Login/Register/Settings UI & QA *(paired with Daniel Wang)* |
| Daniel Wang | 00000077252 | Cloud Firestore Helpers, Statistics Screen & Account Deletion *(paired with Eric Wang)* |

---

## Links & Demo Credentials

* **GitHub Repository:** https://github.com/waerooo/IF670_Snapfit
* **Signed Release APK (Google Drive):** https://drive.google.com/drive/folders/1F2vz_lzfY-bAu7xaQyxkQnUXr5Hw10vS?usp=sharing
* **Recorded Demo Video (Google Drive):** https://drive.google.com/file/d/1HtWish-B9AaRTBpssYXtrPBWKm-cihkC/view?usp=drivesdk
* **Screenshots Evidence:** https://drive.google.com/drive/folders/1F1GI1Cb6Phcb9I8_3Rssr9qFBJAWfSmL?usp=drive_link
* **Deployment Guide:** See [`DEPLOYMENT.md`](./DEPLOYMENT.md)

### Demo Credentials
* **Email:** `eric.wang@tester.com`
* **Password:** `SecretSecret123123!`
* **Guest Mode:** Available directly on the Welcome screen (`guest-player` local session without cloud persistence).

---

## Key Features

* **Camera Permission & Live Preview:** Runtime camera permission handling via `react-native-vision-camera` v4 and `react-native-permissions`.
* **On-Device ML Kit Pose Detection (Android):** Custom Kotlin native module (`MLKitPoseDetectionModule.kt`) using `com.google.mlkit:pose-detection` in `STREAM_MODE` to extract 33 anatomical landmarks locally without uploading camera images.
* **Interactive Pose Gameplay:** Live skeletal stickman overlay (`PoseOverlay`), target pose card, 60-second session timer, 3-second pose hold detector, pose skip button, and non-blocking post-game `ResultCard`.
* **Authentication & Profile Management:** Email/Password Sign In & Sign Up via `@react-native-firebase/auth`, Guest Mode, editable `displayName`, local avatar selection (`react-native-image-picker` + `AsyncStorage`), and full account/data deletion.
* **Cloud Progress, Streaks & Achievements:** Non-blocking Cloud Firestore writes (`gameSessions`, `users/{uid}` atomic transactions for `currentStreak` / `bestStreak`, and 7 unlockable achievements) plus weekly session charts (`StatisticsScreen`).
* **Shuffled Gameplay Audio:** Fisher-Yates shuffled workout BGM (`bgm_1.mp3`–`bgm_3.mp3`) via `react-native-sound-player` with persisted `Background Music` setting.

---

## How to Run Locally

### Prerequisites
* **Node.js:** `>= 22.11.0` (verified on `v22.22.0`, `npm 10.9.4`)
* **Android Studio / Android SDK:** `compileSdkVersion 37`, `targetSdkVersion 36`, `minSdkVersion 24`, `buildToolsVersion 37.0.0`, `ndkVersion 30.0.16248370`
* **Physical Android Device** (API 24+, camera hardware, USB Debugging enabled via `adb devices`)

### Step-by-Step Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/waerooo/IF670_Snapfit.git
   cd IF670_Snapfit
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment & Firebase secrets (git-ignored)**
   * Copy the example environment template so TypeScript resolves `src/config/firebase.config.ts`:
     ```bash
     cp src/config/env.example.ts src/config/env.ts
     ```
     *(On Windows PowerShell: `Copy-Item src\config\env.example.ts src\config\env.ts`)*
   * Download `google-services.json` from **Firebase Console -> Project Settings -> Your Apps -> Android (`com.posedetectiongame`)** (or request restricted private access from the team maintainer — never share it publicly) and place it at:
     ```text
     android/app/google-services.json
     ```
   * Ensure **Email/Password Authentication** and **Cloud Firestore** are enabled in your Firebase project, and publish [`firestore.rules`](./firestore.rules).

4. **Run the app on Android**
   ```bash
   # Terminal 1: Start Metro bundler
   npm start

   # Terminal 2: Build and launch on connected Android device
   npm run android
   ```

---

## Testing & Verification

```bash
# TypeScript static typecheck
npx tsc --noEmit

# Jest automated test suite
npx jest --runInBand
```

Current automated status: `npx tsc --noEmit` passes with `0` errors; `npx jest --runInBand` passes `16/21` suites (`102/102` tests), while `5` scaffold files remain empty placeholders (`poseDetectionService.test.ts`, `scoreUtils.test.ts`, `useGameTimer.test.ts`, `gameFlow.test.ts`, `navigation.e2e.ts`).

For release APK signing, architecture details, and production limitations, see [`DEPLOYMENT.md`](./DEPLOYMENT.md).
