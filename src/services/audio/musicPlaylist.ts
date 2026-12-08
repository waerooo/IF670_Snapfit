export interface MusicTrack {
  id: string;
  title: string;
  /** Nama file tanpa ekstensi, misal "bgm_1" (huruf kecil, tanpa spasi). */
  file: string;
}

/**
 * Daftar lagu latar gameplay. Isi judul sesuai file yang dipakai, dan catat
 * sumber atau kreditnya di laporan.
 */
export const MUSIC_TRACKS: MusicTrack[] = [
  {id: 'inspirasi-pagi', title: 'Inspirasi Pagi', file: 'bgm_1'},
  {id: 'senam-maumere', title: 'Senam Maumere', file: 'bgm_2'},
  {id: 'surf-shimmy', title: 'Surf Shimmy', file: 'bgm_3'},
];

/**
 * Mengacak urutan lagu (Fisher-Yates) tanpa mengubah daftar aslinya.
 *
 * Bila `previousLast` diberikan dan ada lebih dari satu lagu, lagu pertama
 * hasil acakan dijamin berbeda dari `previousLast`, supaya lagu yang sama
 * tidak diputar dua kali berturut-turut.
 */
export function shuffleTracks(
  tracks: readonly MusicTrack[],
  previousLast?: MusicTrack | null,
  random: () => number = Math.random,
): MusicTrack[] {
  const result = [...tracks];

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(random() * (index + 1));
    [result[index], result[swapWith]] = [result[swapWith], result[index]];
  }

  if (previousLast && result.length > 1 && result[0].id === previousLast.id) {
    const swapIndex = 1 + Math.floor(random() * (result.length - 1));
    [result[0], result[swapIndex]] = [result[swapIndex], result[0]];
  }

  return result;
}
