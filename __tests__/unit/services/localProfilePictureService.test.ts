import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchLocalProfilePicture,
  saveLocalProfilePicture,
} from '../../../src/services/localProfilePictureService';

jest.mock(
  '@react-native-async-storage/async-storage',
  () => ({
    __esModule: true,
    default: {
      getItem: jest.fn(),
      setItem: jest.fn(),
    },
  }),
  { virtual: true },
);

describe('local profile picture storage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stores the image data locally and returns a local data URI', async () => {
    await expect(
      saveLocalProfilePicture('user-1', 'base64-image-data', 'image/png'),
    ).resolves.toBe('data:image/png;base64,base64-image-data');

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@snapfit/profile-picture/user-1',
      'data:image/png;base64,base64-image-data',
    );
  });

  it('loads the saved local picture URI', async () => {
    jest
      .mocked(AsyncStorage.getItem)
      .mockResolvedValue('data:image/jpeg;base64,local-image-data');

    await expect(fetchLocalProfilePicture('user-1')).resolves.toBe(
      'data:image/jpeg;base64,local-image-data',
    );
  });
});
