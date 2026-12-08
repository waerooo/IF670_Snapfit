import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { launchImageLibrary } from 'react-native-image-picker';
import ProfileScreen from '../../../src/screens/ProfileScreen';
import { saveUserProfile } from '../../../src/services/firebase/databaseService';
import { uploadProfilePicture } from '../../../src/services/firebase/storageService';

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('../../../src/services/firebase/databaseService', () => ({
  saveUserProfile: jest.fn(),
}));

jest.mock('../../../src/services/firebase/storageService', () => ({
  uploadProfilePicture: jest.fn(),
}));

const pickImage = jest.mocked(launchImageLibrary);
const saveProfile = jest.mocked(saveUserProfile);
const uploadPicture = jest.mocked(uploadProfilePicture);

describe('ProfileScreen', () => {
  beforeEach(() => {
    pickImage.mockReset();
    saveProfile.mockReset();
    uploadPicture.mockReset();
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
          profilePictureUrl={null}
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
      await renderer.root.findByProps({ testID: 'profile-save' }).props.onPress();
    });

    expect(saveProfile).toHaveBeenCalledWith('user-1', {
      displayName: 'New Player',
      profilePictureUrl: null,
    });
    expect(onProfileUpdated).toHaveBeenCalledWith('New Player', null);
    expect(renderer.root.findAllByProps({ testID: 'profile-logout' })).toHaveLength(0);
    expect(renderer.root.findAllByProps({ testID: 'profile-stat-games' })).toHaveLength(0);
  });

  it('selects a gallery image, uploads it, and saves its URL with the profile', async () => {
    const localUri = 'file:///profile-picture.png';
    const imageUrl = 'https://storage.example/profile-picture.png';
    pickImage.mockResolvedValue({
      assets: [{ uri: localUri, type: 'image/png' }],
    });
    uploadPicture.mockResolvedValue(imageUrl);
    saveProfile.mockResolvedValue(undefined);
    const onProfileUpdated = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen
          userId="user-1"
          email="player@example.com"
          displayName="Snap Player"
          profilePictureUrl={null}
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
      await renderer.root.findByProps({ testID: 'profile-save' }).props.onPress();
    });

    expect(pickImage).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: 'photo', selectionLimit: 1 }),
    );
    expect(uploadPicture).toHaveBeenCalledWith('user-1', localUri, 'image/png');
    expect(saveProfile).toHaveBeenCalledWith('user-1', {
      displayName: 'Snap Player',
      profilePictureUrl: imageUrl,
    });
    expect(onProfileUpdated).toHaveBeenCalledWith('Snap Player', imageUrl);
  });
});
