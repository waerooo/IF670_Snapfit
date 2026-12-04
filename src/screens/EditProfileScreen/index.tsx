import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Button from '../../components/common/Button';
import GlowBackground from '../../components/common/GlowBackground';
import Input from '../../components/common/Input';
import {getInitials} from '../../components/common/ProfileButton';
import {PALETTE, RADIUS, SPACING, TYPOGRAPHY} from '../../constants';

interface EditProfileScreenProps {
  displayName: string;
  email: string;
  /** Akun tamu tidak bisa mengubah profil. */
  isGuest?: boolean;
  /** True saat permintaan simpan sedang berjalan (dari layar induk). */
  isSaving?: boolean;
  /** Pesan hasil dari layar induk, misal "Nama berhasil diubah". */
  statusMessage?: string | null;
  onBack: () => void;
  onChangePhoto?: () => void;
  onSaveName?: (name: string) => void;
  onChangePassword?: (currentPassword: string, newPassword: string) => void;
}

const AVATAR_SIZE = 96;

/**
 * Halaman Edit Profil: ganti foto, ubah nama, ganti password.
 *
 * Hanya tampilan dan isian formulir. Penyimpanan sesungguhnya dilakukan oleh
 * layar induk lewat props onSaveName / onChangePassword (belum ada fungsi
 * backend-nya), jadi tombol ini tidak mengubah data apa pun sendiri.
 */
const EditProfileScreen: React.FC<EditProfileScreenProps> = ({
  displayName,
  email,
  isGuest = false,
  isSaving = false,
  statusMessage = null,
  onBack,
  onChangePhoto,
  onSaveName,
  onChangePassword,
}) => {
  const [name, setName] = useState(displayName);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [newError, setNewError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const trimmedName = name.trim();
  const canSaveName =
    trimmedName.length > 0 && trimmedName !== displayName.trim() && !isSaving;

  const handleSaveName = () => {
    if (canSaveName) {
      onSaveName?.(trimmedName);
    }
  };

  const handleChangePassword = () => {
    const nextCurrentError = currentPassword
      ? null
      : 'Password saat ini wajib diisi.';
    const nextNewError = newPassword ? null : 'Password baru wajib diisi.';
    const nextConfirmError =
      newPassword && confirmPassword !== newPassword
        ? 'Konfirmasi password tidak sama.'
        : null;

    setCurrentError(nextCurrentError);
    setNewError(nextNewError);
    setConfirmError(nextConfirmError);

    if (!nextCurrentError && !nextNewError && !nextConfirmError) {
      onChangePassword?.(currentPassword, newPassword);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <GlowBackground />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          hitSlop={SPACING.md}
          onPress={onBack}
          testID="edit-profile-back">
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Edit Profil</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.avatarBlock}>
            <View style={styles.avatar} testID="edit-profile-avatar">
              <Text style={styles.avatarText}>
                {getInitials(displayName || email)}
              </Text>
            </View>
            {!isGuest ? (
              <Button
                title="Ganti Foto"
                variant="outline"
                onPress={() => onChangePhoto?.()}
                disabled={!onChangePhoto}
                style={styles.photoButton}
              />
            ) : null}
          </View>

          {isGuest ? (
            <View style={styles.card} testID="edit-profile-guest-notice">
              <Text style={styles.cardTitle}>Akun tamu</Text>
              <Text style={styles.notice}>
                Akun tamu tidak dapat mengubah profil. Masuk atau daftar untuk
                mengelola profil dan password.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Informasi akun</Text>
                <Input
                  label="Nama"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  placeholder="Nama kamu"
                />
                <Input
                  label="Email"
                  value={email}
                  editable={false}
                  hint="Email tidak dapat diubah di halaman ini."
                />
                <Button
                  title="Simpan Nama"
                  onPress={handleSaveName}
                  disabled={!canSaveName}
                  loading={isSaving}
                />
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Ganti password</Text>
                <Input
                  label="Password saat ini"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  error={currentError}
                />
                <Input
                  label="Password baru"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  error={newError}
                />
                <Input
                  label="Ulangi password baru"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  error={confirmError}
                />
                <Button
                  title="Ganti Password"
                  onPress={handleChangePassword}
                  disabled={isSaving}
                />
              </View>

              {statusMessage ? (
                <Text style={styles.status} testID="edit-profile-status">
                  {statusMessage}
                </Text>
              ) : null}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {
    flex: 1,
    backgroundColor: PALETTE.background,
    paddingHorizontal: SPACING.screenMargin,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  back: {
    fontSize: 36,
    lineHeight: 36,
    color: PALETTE.onBackground,
  },
  title: {...TYPOGRAPHY.headlineLg, color: PALETTE.onBackground},
  content: {gap: SPACING.md, paddingBottom: SPACING.lg},
  avatarBlock: {alignItems: 'center', gap: SPACING.md},
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: PALETTE.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {...TYPOGRAPHY.headlineLg, color: PALETTE.white},
  photoButton: {alignSelf: 'center', width: 180},
  card: {
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.button,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  cardTitle: {...TYPOGRAPHY.labelLg, color: PALETTE.ink},
  notice: {...TYPOGRAPHY.bodyMd, color: PALETTE.inkMuted},
  status: {
    ...TYPOGRAPHY.labelMd,
    color: PALETTE.onBackground,
    textAlign: 'center',
  },
});

export default EditProfileScreen;
