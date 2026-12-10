import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { launchImageLibrary } from 'react-native-image-picker';
import ProfileScreen from '../../../src/screens/ProfileScreen';
import { saveUserProfile } from '../../../src/services/firebase/databaseService';
import { saveLocalProfilePicture } from '../../../src/services/localProfilePictureService';

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('../../../src/services/firebase/databaseService', () => ({
  saveUserProfile: jest.fn(),
}));

jest.mock('../../../src/services/localProfilePictureService', () => ({
  saveLocalProfilePicture: jest.fn(),
}));

const pickImage = jest.mocked(launchImageLibrary);
const saveProfile = jest.mocked(saveUserProfile);
const savePictureLocally = jest.mocked(saveLocalProfilePicture);

describe('ProfileScreen', () => {
  beforeEach(() => {
    pickImage.mockReset();
    saveProfile.mockReset();
    savePictureLocally.mockReset();
  });

  it('saves the edited display name and removes statistics and logout controls', async () => {
    saveProfile.mockResolvedValue(undefined);
    const onProfileUpdated = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen
          userId="user-1"
          email="player@example.com"
          displayName="Snap Player"
          profilePictureUri={null}
          isGuest={false}
          onBack={jest.fn()}
          onProfileUpdated={onProfileUpdated}
        />,
      );
    });

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'profile-display-name' })
        .props.onChangeText('New Player');
    });
    await act(async () => {
      await renderer.root
        .findByProps({ testID: 'profile-save' })
        .props.onPress();
    });

    expect(saveProfile).toHaveBeenCalledWith('user-1', 'New Player');
    expect(onProfileUpdated).toHaveBeenCalledWith('New Player', null);
    expect(
      renderer.root.findAllByProps({ testID: 'profile-logout' }),
    ).toHaveLength(0);
    expect(
      renderer.root.findAllByProps({ testID: 'profile-stat-games' }),
    ).toHaveLength(0);
  });

  it('saves a selected gallery image locally without sending it to Firebase', async () => {
    const base64 = 'encoded-local-image';
    const localUri = 'file:///app/profile-picture.png';
    pickImage.mockResolvedValue({
      assets: [{ uri: 'content://picked-image', base64, type: 'image/png' }],
    });
    savePictureLocally.mockResolvedValue(localUri);
    saveProfile.mockResolvedValue(undefined);
    const onProfileUpdated = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen
          userId="user-1"
          email="player@example.com"
          displayName="Snap Player"
          profilePictureUri={null}
          isGuest={false}
          onBack={jest.fn()}
          onProfileUpdated={onProfileUpdated}
        />,
      );
    });

    await act(async () => {
      await renderer.root
        .findByProps({ testID: 'profile-change-picture' })
        .props.onPress();
    });
    await act(async () => {
      await renderer.root
        .findByProps({ testID: 'profile-save' })
        .props.onPress();
    });

    expect(pickImage).toHaveBeenCalledWith(
      expect.objectContaining({
        mediaType: 'photo',
        selectionLimit: 1,
        includeBase64: true,
      }),
    );
    expect(savePictureLocally).toHaveBeenCalledWith(
      'user-1',
      base64,
      'image/png',
    );
    expect(saveProfile).not.toHaveBeenCalled();
    expect(onProfileUpdated).toHaveBeenCalledWith('Snap Player', localUri);
  });
});
