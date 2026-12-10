import {MusicPlayer} from './MusicPlayer';
import {SoundEngine} from './SoundEngine';

/** Satu pemutar musik latar untuk seluruh aplikasi. */
export const backgroundMusic = new MusicPlayer(new SoundEngine());

let soundEffectsEnabled = false;

export function getSoundEffectsEnabled(): boolean {
  return soundEffectsEnabled;
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  soundEffectsEnabled = enabled;
}
