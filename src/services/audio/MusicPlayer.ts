import {MUSIC_TRACKS, MusicTrack, shuffleTracks} from './musicPlaylist';

/**
 * Antarmuka pemutar suara yang sesungguhnya (react-native-sound, dsb.).
 * Dipisah supaya logika urutan lagu bisa dites tanpa library audio.
 */
export interface AudioEngine {
  /** Memutar satu lagu; panggil onFinished saat lagu selesai. */
  play(track: MusicTrack, onFinished: () => void): void;
  stop(): void;
}

/**
 * Pemutar musik latar gameplay.
 *
 * - start(): mulai gameplay baru dengan urutan lagu yang diacak ulang.
 * - Saat satu lagu selesai, lagu berikutnya diputar; bila daftar habis,
 *   diacak lagi dan lagu pertamanya tidak sama dengan lagu terakhir tadi.
 * - setEnabled(false) menghentikan suara (sesuai tombol Background Music di
 *   Settings). Bila gameplay masih berjalan, musik lanjut saat diaktifkan lagi.
 * - stop(): gameplay selesai atau dijeda.
 */
export class MusicPlayer {
  private queue: MusicTrack[] = [];
  private lastPlayed: MusicTrack | null = null;
  private currentTrack: MusicTrack | null = null;
  private isGameplayActive = false;
  private isEnabled = true;

  constructor(
    private readonly engine: AudioEngine,
    private readonly tracks: readonly MusicTrack[] = MUSIC_TRACKS,
    private readonly random: () => number = Math.random,
  ) {}

  start(): void {
    this.isGameplayActive = true;
    this.queue = shuffleTracks(this.tracks, this.lastPlayed, this.random);
    this.playNext();
  }

  stop(): void {
    this.isGameplayActive = false;
    this.currentTrack = null;
    this.engine.stop();
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.isEnabled) {
      return;
    }
    this.isEnabled = enabled;

    if (!enabled) {
      this.currentTrack = null;
      this.engine.stop();
    } else if (this.isGameplayActive) {
      this.playNext();
    }
  }

  getEnabled(): boolean {
    return this.isEnabled;
  }

  getCurrentTrack(): MusicTrack | null {
    return this.currentTrack;
  }

  private playNext(): void {
    if (!this.isGameplayActive || !this.isEnabled || this.tracks.length === 0) {
      return;
    }

    if (this.queue.length === 0) {
      this.queue = shuffleTracks(this.tracks, this.lastPlayed, this.random);
    }

    const track = this.queue.shift() as MusicTrack;
    this.lastPlayed = track;
    this.currentTrack = track;
    this.engine.play(track, () => {
      if (this.currentTrack === track) {
        this.playNext();
      }
    });
  }
}
