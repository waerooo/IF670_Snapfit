import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlowBackground from '../../components/common/GlowBackground';
import {
  PALETTE,
  RADIUS,
  SIZES,
  SPACING,
  TYPOGRAPHY,
} from '../../constants';
import { saveUserProfile } from '../../services/firebase/databaseService';
import { uploadProfilePicture } from '../../services/firebase/storageService';

interface ProfileScreenProps {
  userId: string;
  email: string;
  displayName: string;
  profilePictureUrl: string | null;
  isGuest: boolean;
  onBack: () => void;
  onProfileUpdated: (
    displayName: string,
    profilePictureUrl: string | null,
  ) => void;
}

interface SelectedPhoto {
  uri: string;
  contentType?: string;
}

function ProfileScreen({
  userId,
  email,
  displayName,
  profilePictureUrl,
  isGuest,
  onBack,
  onProfileUpdated,
}: ProfileScreenProps) {
  const [name, setName] = useState(displayName);
  const [photoUrl, setPhotoUrl] = useState(profilePictureUrl);
  const [selectedPhoto, setSelectedPhoto] = useState<SelectedPhoto | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const normalizedName = name.trim();
  const hasChanges =
    normalizedName !== displayName.trim() || selectedPhoto !== null;
  const photoUri = selectedPhoto?.uri ?? photoUrl;
  const avatarInitial = normalizedName.charAt(0).toUpperCase() || '?';

  const handleSelectPhoto = async () => {
    if (isGuest || isSaving) {
      return;
    }

    setErrorMessage('');
    setSuccessMessage('');
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.8,
      });

      if (result.didCancel) {
        return;
      }
      if (result.errorCode) {
        throw new Error(result.errorMessage || result.errorCode);
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        throw new Error('The selected photo did not provide a local URI.');
      }

      setSelectedPhoto({ uri: asset.uri, contentType: asset.type });
    } catch (error) {
      console.warn('[ProfileScreen] Failed to select profile picture:', error);
      setErrorMessage('Could not open the photo library. Please try again.');
    }
  };

  const handleSave = async () => {
    if (isGuest || isSaving || !normalizedName || !hasChanges) {
      return;
    }

    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      const updatedPhotoUrl = selectedPhoto
        ? await uploadProfilePicture(
            userId,
            selectedPhoto.uri,
            selectedPhoto.contentType,
          )
        : photoUrl;

      await saveUserProfile(userId, {
        displayName: normalizedName,
        profilePictureUrl: updatedPhotoUrl,
      });

      setName(normalizedName);
      setPhotoUrl(updatedPhotoUrl);
      setSelectedPhoto(null);
      onProfileUpdated(normalizedName, updatedPhotoUrl);
      setSuccessMessage('Profile updated.');
    } catch (error) {
      console.warn('[ProfileScreen] Failed to save profile:', error);
      setErrorMessage('Could not save your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlowBackground />
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={SPACING.md}
            onPress={onBack}
            style={styles.backButton}
            testID="profile-back">
            <Text style={styles.back}>‹</Text>
          </Pressable>
          <Text numberOfLines={1} style={styles.title}>
            {displayName}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Personal details</Text>
        <View style={styles.profileCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile picture"
            disabled={isGuest || isSaving}
            onPress={handleSelectPhoto}
            style={({ pressed }) => [
              styles.avatarButton,
              pressed && !isGuest && styles.pressed,
              (isGuest || isSaving) && styles.disabled,
            ]}
            testID="profile-change-picture">
            {photoUri ? (
              <Image
                accessibilityLabel="Profile picture"
                source={{ uri: photoUri }}
                style={styles.avatarImage}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{avatarInitial}</Text>
              </View>
            )}
            {!isGuest ? (
              <View style={styles.changePhotoBadge}>
                <Text style={styles.changePhotoText}>Edit</Text>
              </View>
            ) : null}
          </Pressable>

          <Text style={styles.email}>{email || 'Email not available'}</Text>

          <View style={styles.formField}>
            <Text style={styles.label}>Display name</Text>
            <TextInput
              accessibilityLabel="Display name"
              autoCapitalize="words"
              autoCorrect={false}
              editable={!isGuest && !isSaving}
              onChangeText={value => {
                setName(value);
                setErrorMessage('');
                setSuccessMessage('');
              }}
              placeholder="Enter your display name"
              placeholderTextColor={PALETTE.inkMuted}
              style={styles.input}
              testID="profile-display-name"
              value={name}
            />
          </View>

          {isGuest ? (
            <Text style={styles.guestNotice}>
              Sign in to save profile changes and a profile picture.
            </Text>
          ) : null}

          {errorMessage ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {errorMessage}
            </Text>
          ) : null}
          {successMessage ? (
            <Text accessibilityLiveRegion="polite" style={styles.success}>
              {successMessage}
            </Text>
          ) : null}

          {!isGuest ? (
            <Pressable
              accessibilityRole="button"
              disabled={
                isSaving || !normalizedName || !hasChanges
              }
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && !isSaving && styles.pressed,
                (isSaving || !normalizedName || !hasChanges) &&
                  styles.saveButtonDisabled,
              ]}
              testID="profile-save">
              {isSaving ? (
                <ActivityIndicator color={PALETTE.white} />
              ) : (
                <Text style={styles.saveButtonText}>Save changes</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.background,
    paddingHorizontal: SPACING.screenMargin,
  },
  content: {
    flexGrow: 1,
    gap: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  backButton: { minWidth: SIZES.minTouchTarget },
  back: { fontSize: 36, lineHeight: 36, color: PALETTE.onBackground },
  title: {
    ...TYPOGRAPHY.headlineLg,
    color: PALETTE.onBackground,
    flex: 1,
  },
  sectionTitle: {
    ...TYPOGRAPHY.headlineMd,
    color: PALETTE.onBackground,
  },
  profileCard: {
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
  },
  avatarButton: {
    width: 120,
    height: 120,
    borderRadius: RADIUS.pill,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: PALETTE.panelLight,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    ...TYPOGRAPHY.displayHero,
    color: PALETTE.primary,
  },
  changePhotoBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    backgroundColor: PALETTE.primary,
    paddingVertical: SPACING.xs,
  },
  changePhotoText: { ...TYPOGRAPHY.caption, color: PALETTE.white },
  email: { ...TYPOGRAPHY.bodyMd, color: PALETTE.inkMuted },
  formField: { width: '100%', gap: SPACING.xs },
  label: { ...TYPOGRAPHY.labelMd, color: PALETTE.ink },
  input: {
    minHeight: SIZES.inputHeight,
    borderWidth: 1,
    borderColor: PALETTE.secondaryShadow,
    borderRadius: RADIUS.input,
    backgroundColor: PALETTE.panelLight,
    color: PALETTE.ink,
    ...TYPOGRAPHY.bodyMd,
    paddingHorizontal: SPACING.md,
  },
  guestNotice: {
    ...TYPOGRAPHY.caption,
    color: PALETTE.onBackgroundMuted,
    textAlign: 'center',
  },
  error: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.danger,
    textAlign: 'center',
  },
  success: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.success,
    textAlign: 'center',
  },
  saveButton: {
    minHeight: SIZES.buttonHeight,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.primary,
    borderRadius: RADIUS.button,
    marginTop: SPACING.xs,
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { ...TYPOGRAPHY.labelLg, color: PALETTE.white },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.75 },
});

export default ProfileScreen;
