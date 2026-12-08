import {
  getDownloadURL,
  getStorage,
  putFile,
  ref,
} from '@react-native-firebase/storage';

export async function uploadProfilePicture(
  userId: string,
  localUri: string,
  contentType = 'image/jpeg',
): Promise<string> {
  if (!userId || userId === 'guest-player') {
    throw new Error('A signed-in user is required to upload a profile picture.');
  }
  if (!localUri) {
    throw new Error('A local image URI is required to upload a profile picture.');
  }

  try {
    const imageRef = ref(getStorage(), `users/${userId}/profile-picture`);
    await putFile(imageRef, localUri, { contentType });
    return await getDownloadURL(imageRef);
  } catch (err) {
    console.error('[Storage] uploadProfilePicture error:', err);
    throw err;
  }
}
