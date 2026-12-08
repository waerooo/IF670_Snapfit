import {MusicPlayer} from './MusicPlayer';
import {SoundEngine} from './SoundEngine';

/** Satu pemutar musik latar untuk seluruh aplikasi. */
export const backgroundMusic = new MusicPlayer(new SoundEngine());
