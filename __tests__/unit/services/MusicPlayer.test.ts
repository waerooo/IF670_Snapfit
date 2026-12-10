import {AudioEngine, MusicPlayer} from '../../../src/services/audio/MusicPlayer';
import {
  MusicTrack,
  shuffleTracks,
} from '../../../src/services/audio/musicPlaylist';

const TRACKS: MusicTrack[] = [
  {id: 'a', title: 'A', file: 'bgm_1'},
  {id: 'b', title: 'B', file: 'bgm_2'},
  {id: 'c', title: 'C', file: 'bgm_3'},
];

/** Pengacak deterministik: mengulang deretan angka yang diberikan. */
const sequence = (values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

/** Mesin audio palsu: mencatat lagu yang diputar dan bisa "menyelesaikan" lagu. */
const createEngine = () => {
  const played: MusicTrack[] = [];
  let finish: () => void = () => {};
  const engine: AudioEngine = {
    play: jest.fn((track, onFinished) => {
      played.push(track);
      finish = onFinished;
    }),
    stop: jest.fn(),
  };
  return {engine, played, finishCurrent: () => finish()};
};

describe('shuffleTracks', () => {
  it('memuat semua lagu tepat satu kali dan tidak mengubah daftar asli', () => {
    const original = [...TRACKS];
    const result = shuffleTracks(TRACKS, null, sequence([0.9, 0.1, 0.5]));
    expect(result.map(track => track.id).sort()).toEqual(['a', 'b', 'c']);
    expect(TRACKS).toEqual(original);
  });

  it('lagu pertama tidak sama dengan lagu terakhir sebelumnya', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const random = sequence([(seed % 10) / 10, ((seed * 3) % 10) / 10]);
      const result = shuffleTracks(TRACKS, TRACKS[1], random);
      expect(result[0].id).not.toBe('b');
    }
  });

  it('satu lagu saja tetap menghasilkan daftar berisi lagu itu', () => {
    const result = shuffleTracks([TRACKS[0]], TRACKS[0]);
    expect(result).toEqual([TRACKS[0]]);
  });

  it('daftar kosong menghasilkan daftar kosong', () => {
    expect(shuffleTracks([])).toEqual([]);
  });
});

describe('MusicPlayer', () => {
  it('start memutar satu lagu dari daftar', () => {
    const {engine, played} = createEngine();
    const player = new MusicPlayer(engine, TRACKS, sequence([0.3, 0.6]));
    player.start();
    expect(played).toHaveLength(1);
    expect(TRACKS.map(track => track.id)).toContain(played[0].id);
    expect(player.getCurrentTrack()).toBe(played[0]);
  });

  it('lagu selesai lalu lanjut ke lagu berikutnya tanpa mengulang dalam satu putaran', () => {
    const {engine, played, finishCurrent} = createEngine();
    const player = new MusicPlayer(engine, TRACKS, sequence([0.2, 0.7, 0.4]));
    player.start();
    finishCurrent();
    finishCurrent();
    expect(new Set(played.map(track => track.id)).size).toBe(3);
  });

  it('tidak memutar lagu yang sama dua kali berturut-turut saat daftar diacak ulang', () => {
    const {engine, played, finishCurrent} = createEngine();
    const player = new MusicPlayer(engine, TRACKS);
    player.start();
    for (let step = 0; step < 60; step += 1) {
      finishCurrent();
    }
    for (let index = 1; index < played.length; index += 1) {
      expect(played[index].id).not.toBe(played[index - 1].id);
    }
  });

  it('gameplay baru memakai urutan baru dan tidak diawali lagu terakhir sebelumnya', () => {
    const {engine, played} = createEngine();
    const player = new MusicPlayer(engine, TRACKS);
    for (let round = 0; round < 30; round += 1) {
      player.start();
      player.stop();
    }
    for (let index = 1; index < played.length; index += 1) {
      expect(played[index].id).not.toBe(played[index - 1].id);
    }
  });

  it('tidak memutar apa pun saat dimatikan, dan lanjut saat dinyalakan lagi', () => {
    const {engine, played} = createEngine();
    const player = new MusicPlayer(engine, TRACKS);
    expect(player.getEnabled()).toBe(true);
    player.setEnabled(false);
    expect(player.getEnabled()).toBe(false);
    player.start();
    expect(played).toHaveLength(0);

    player.setEnabled(true);
    expect(player.getEnabled()).toBe(true);
    expect(played).toHaveLength(1);
  });

  it('dimatikan saat bermain menghentikan suara', () => {
    const {engine} = createEngine();
    const player = new MusicPlayer(engine, TRACKS);
    player.start();
    player.setEnabled(false);
    expect(engine.stop).toHaveBeenCalled();
    expect(player.getCurrentTrack()).toBeNull();
  });

  it('stop menghentikan suara dan lagu yang selesai sesudahnya tidak lanjut', () => {
    const {engine, played, finishCurrent} = createEngine();
    const player = new MusicPlayer(engine, TRACKS);
    player.start();
    player.stop();
    finishCurrent();
    expect(played).toHaveLength(1);
    expect(engine.stop).toHaveBeenCalled();
  });

  it('daftar lagu kosong tidak melakukan apa pun', () => {
    const {engine, played} = createEngine();
    const player = new MusicPlayer(engine, []);
    player.start();
    expect(played).toHaveLength(0);
  });
});
