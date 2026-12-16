import type {AudioEngine} from './MusicPlayer';
import type {MusicTrack} from './musicPlaylist';
import {devWarn} from '../../utils/devLog';

const MUSIC_VOLUME = 0.5;

interface Subscription {
  remove(): void;
}

/**
 * Pemutar suara sesungguhnya berbasis react-native-sound-player. File lagu
 * dibaca dari android/app/src/main/res/raw (misal bgm_1.mp3).
 *
 * Library dimuat saat dibutuhkan (bukan saat file diimpor) supaya tes dan
 * lingkungan tanpa modul native tidak error.
 */
export class SoundEngine implements AudioEngine {
  private subscription: Subscription | null = null;

  play(track: MusicTrack, onFinished: () => void): void {
    const player = this.loadPlayer();
    if (!player) {
      return;
    }

    this.clearSubscription();
    this.subscription = player.addEventListener(
      'FinishedPlaying',
      ({success}: {success: boolean}) => {
        this.clearSubscription();
        if (success) {
          onFinished();
        }
      },
    );

    try {
      player.setVolume(MUSIC_VOLUME);
      player.playSoundFile(track.file, 'mp3');
    } catch (error) {
      devWarn('[SoundEngine] gagal memutar', track.file, error);
      this.clearSubscription();
    }
  }

  stop(): void {
    this.clearSubscription();
    const player = this.loadPlayer();
    if (!player) {
      return;
    }
    try {
      player.stop();
    } catch (error) {
      // Tidak ada lagu yang sedang diputar; abaikan.
    }
  }

  private clearSubscription(): void {
    this.subscription?.remove();
    this.subscription = null;
  }

  private loadPlayer(): any {
    try {
      const loaded = require('react-native-sound-player');
      return loaded.default ?? loaded;
    } catch (error) {
      devWarn('[SoundEngine] react-native-sound-player tidak tersedia:', error);
      return null;
    }
  }
}
