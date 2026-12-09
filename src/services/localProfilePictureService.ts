import AsyncStorage from '@react-native-async-storage/async-storage';

const PROFILE_PICTURE_KEY_PREFIX = '@snapfit/profile-picture/';

export async function saveLocalProfilePicture(
  userId: string,
  base64: string,
  contentType?: string,
): Promise<string> {
  if (!userId || userId === 'guest-player') {
    throw new Error('A signed-in user is required to save a profile picture.');
  }
  if (!base64) {
    throw new Error('Image data is required to save a profile picture.');
  }

  const imageUri = `data:${contentType || 'image/jpeg'};base64,${base64}`;
  await AsyncStorage.setItem(
    `${PROFILE_PICTURE_KEY_PREFIX}${userId}`,
    imageUri,
  );

  return imageUri;
}

export async function fetchLocalProfilePicture(
  userId: string,
): Promise<string | null> {
  if (!userId || userId === 'guest-player') {
    return null;
  }

  return AsyncStorage.getItem(`${PROFILE_PICTURE_KEY_PREFIX}${userId}`);
}
