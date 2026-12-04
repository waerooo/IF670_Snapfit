import React, {useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  TextInput,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Button from '../../components/common/Button';
import {COLORS, PALETTE, RADIUS, SPACING, TYPOGRAPHY} from '../../constants';
import { signOut, deleteUser, deleteData } from '../../services/firebase/authService';

function getPasswordErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;

  if (!code) {
    return 'Unknown Error';
  }

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Password salah';
    case 'auth/user-disabled':
      return 'Akun ini dinonaktifkan.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan masuk. Coba lagi nanti.';
    case 'auth/network-request-failed':
      return 'Tidak dapat terhubung. Periksa koneksi internet.';
    default:
      return `Gagal menghapus (${String(code)}). Silakan coba lagi.`;
  }
}

interface SettingsScreenProps {
  userId: string;
  onBack: () => void;
  onAccountDelete: () => void;
  onDataDelete: () => void;
  onSignOut?: () => void;
}


const SwitchRow: React.FC<{
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}> = ({label, value, onChange}) => (
  <View style={styles.switchRow}>
    <Text style={styles.switchLabel}>{label}</Text>
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{false: PALETTE.secondaryShadow, true: PALETTE.success}}
      thumbColor={PALETTE.white}
    />
  </View>
);

const SettingsScreenWIP: React.FC<SettingsScreenProps> = ({
  userId,
  onBack,
  onAccountDelete,
  onDataDelete,
  onSignOut
}) => {
  // TODO: simpan pengaturan audio (AsyncStorage atau Firebase) bila diperlukan
  const [soundEffect, setSoundEffect] = useState(true);
  const [backgroundMusic, setBackgroundMusic] = useState(false);
  const [confirmDataDelete, setConfirmDataDelete] = useState(false);
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  
  //check if current user is guest
  const isGuest = userId === 'guest-player';

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
    } catch (e) {
      console.warn('[SettingScreen] SignOut error (proceeding to reset local state):', e);
    } finally {
      setIsLoggingOut(false);
      if (onSignOut) {
        onSignOut();
      } else {
        onBack();
      }
    }
  };

  const handleDeleteData = async () => {
    setIsDeleting(true);
    try {
      await deleteData();
      setConfirmDataDelete(false);
      if (onDataDelete) {
        onDataDelete();
      } else {
        onBack();
      }
    } catch (e) {
      console.warn('[SettingScreen] Data delete error: ', e);
      setConfirmDataDelete(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (password === '') {
      setErrorMessage('Isikan kata sandi anda');
      return;
    }

    setIsDeleting(true);
    try {
      setErrorMessage('');
      await deleteUser(password);
      setConfirmAccountDelete(false);
      setPassword('');
      if (onAccountDelete) {
        onAccountDelete();
      } else {
        onBack();
      }
    } catch (e) {
      setErrorMessage(getPasswordErrorMessage(e));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup"
          hitSlop={SPACING.sm}
          onPress={onBack}
          disabled = {isLoggingOut || isDeleting}
          style={styles.closeButton}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        <Text style={styles.sectionTitle}>Suara</Text>
        <View style={styles.card}>
          <SwitchRow
            label="Sound Effect"
            value={soundEffect}
            onChange={setSoundEffect}
          />
          <SwitchRow
            label="Background Music"
            value={backgroundMusic}
            onChange={setBackgroundMusic}
          />
        </View>

        <Text style={styles.sectionTitle}>Akun</Text>
        <View style={styles.accountButtons}>
          {/*tombol untuk nge-logout*/}
          <Button
            title="Log Out"
            variant="secondary"
            onPress={handleLogout}
            disabled = {isLoggingOut || isDeleting}
          />
          {/*tombol untuk buka modal untuk konfirmasi penghapusan data user*/}
          {isGuest ?
            (<Button
            title="Tidak Bisa Hapus Data"
            variant="thickDestructiveDark"
            onPress={() => {}}
            disabled = {isLoggingOut || isDeleting}
          />)
            :
            (<Button
            title="Hapus Data User"
            variant="thickDestructiveDark"
            onPress={() => setConfirmDataDelete(true)}
            disabled = {isLoggingOut || isDeleting}
          />)
          }
          {/*tombol untuk buka modal untuk konfirmasi penghapusan akun user*/}
          {isGuest ?
            (<Button
            title="Tidak Bisa Hapus Akun"
            variant="thickDestructive"
            onPress={() => {}}
            disabled = {isLoggingOut || isDeleting}
            />)
            :
            (<Button
            title="Hapus Akun User"
            variant="thickDestructive"
            onPress={() => setConfirmAccountDelete(true)}
            disabled = {isLoggingOut || isDeleting}
            />)
          }
        </View>
        

        <Text style={styles.footer}>SnapFit v1.0 · Kelompok 8</Text>
      </ScrollView>

      {/* Dialog konfirmasi hapus data */}
      <Modal
        visible={confirmDataDelete}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDataDelete(false)}>
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.dialogIcon}>⚠️</Text>
            <Text style={styles.dialogTitle}>Hapus data anda?</Text>
            <Text style={styles.dialogText}>
              Semua data (streak, poses, achievements) akan terhapus permanen.
            </Text>
            <Button
              title="Hapus data"
              variant="destructive"
              onPress={handleDeleteData}
              disabled = {isLoggingOut || isDeleting}
            />
            <Button
              title="Batalkan"
              variant="outline"
              onPress={() => setConfirmDataDelete(false)}
              disabled = {isLoggingOut || isDeleting}
            />
          </View>
        </View>
      </Modal>

      {/* Dialog konfirmasi hapus akun */}
      <Modal
        visible={confirmAccountDelete}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmAccountDelete(false)}>
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.dialogIcon}>⚠️</Text>
            <Text style={styles.dialogTitle}>Hapus akun anda?</Text>
            <Text style={styles.dialogText}>
              Akun dan data anda akan terhapus. Untuk memainkannya lagi, anda perlu membuat akun baru.
            </Text>
            <View style={styles.passwordField}>
              <TextInput
                accessibilityLabel="Kata sandi"
                autoCapitalize="none"
                autoComplete="password"
                onChangeText={value => {
                  setPassword(value);
                  setErrorMessage('');
                }}
                placeholder="Masukkan kata sandi"
                placeholderTextColor="#77778A"
                returnKeyType="go"
                secureTextEntry={!isPasswordVisible}
                style={styles.passwordInput}
                testID="login-password"
                textContentType="password"
                value={password}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isPasswordVisible ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                }
                onPress={() => setIsPasswordVisible(visible => !visible)}
                style={styles.visibilityButton}>
                <Text style={styles.visibilityText}>
                  {isPasswordVisible ? 'Sembunyikan' : 'Lihat'}
                </Text>
              </Pressable>
            </View>
            {errorMessage ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {errorMessage}
              </Text>
            ) : null}
            <Button
              title="Hapus Akun"
              variant="destructive"
              onPress={handleDeleteAccount}
              disabled = {isLoggingOut || isDeleting}
            />
            <Button
              title="Batalkan"
              variant="outline"
              onPress={() => {
                setConfirmAccountDelete(false);
                setPassword('');
                setErrorMessage('');
              }}
              disabled={isLoggingOut || isDeleting}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.background,
    paddingHorizontal: SPACING.screenMargin,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.md,
  },
  title: {...TYPOGRAPHY.headlineLg, color: PALETTE.onBackground},
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: PALETTE.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {color: PALETTE.white, fontSize: 16},
  content: {paddingBottom: SPACING.lg},
  sectionTitle: {
    ...TYPOGRAPHY.labelMd,
    color: PALETTE.onBackgroundMuted,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },

  // Statistik
  statGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm},
  statCard: {
    width: '48%',
    backgroundColor: PALETTE.panelLight,
    borderRadius: RADIUS.input,
    padding: SPACING.sm + 4,
  },
  statLabel: {...TYPOGRAPHY.caption, color: PALETTE.ink},
  statValue: {...TYPOGRAPHY.headlineMd, color: PALETTE.ink},

  // Audio
  card: {
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.button,
    paddingHorizontal: SPACING.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
  },
  switchLabel: {...TYPOGRAPHY.labelMd, color: PALETTE.ink},

  // Akun
  accountButtons: {gap: SPACING.md},
  footer: {
    ...TYPOGRAPHY.caption,
    color: PALETTE.onBackgroundMuted,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },

  // Dialog
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 0, 63, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.screenMargin,
  },
  dialog: {
    width: '100%',
    backgroundColor: PALETTE.panel,
    borderWidth: 3,
    borderColor: PALETTE.primary,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  dialogIcon: {fontSize: 36, textAlign: 'center'},
  dialogTitle: {
    ...TYPOGRAPHY.headlineMd,
    color: PALETTE.ink,
    textAlign: 'center',
  },
  dialogText: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.ink,
    textAlign: 'center',
  },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 8 },
  passwordField: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#111120',
    borderRadius: 12,
    marginBottom: 8,
  },
  passwordInput: {
    flex: 1,
    color: '#000000',
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  visibilityButton: { paddingHorizontal: 12, paddingVertical: 12 },
  visibilityText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  error: {
    color: COLORS.dangerPrimary,
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 18,
    marginTop: 8,
    marginBottom: 8,
  }
});

export default SettingsScreenWIP;
