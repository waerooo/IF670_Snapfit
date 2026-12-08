import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SNAP_FIT_APP_NAME } from '../../constants';
import { createUserWithEmailAndPassword } from '../../services/firebase/authService';
import { saveUserDisplayName } from '../../services/firebase/databaseService';

const MAX_PASSWORD_LENGTH = 30;

interface RegisterScreenProps {
  onPressLogin: () => void;
  onRegistrationComplete?: (
    userId: string,
    email: string,
    displayName: string,
  ) => void;
}

function getRegistrationErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;

  switch (code) {
    case 'auth/invalid-email':
      return 'Invalid email format.';
    case 'auth/email-already-in-use':
      return 'Email is already registered. Please sign in.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 12 karakter.';
    case 'auth/operation-not-allowed':
      return 'Email & password sign-up is not enabled in Firebase.';
    case 'auth/network-request-failed':
      return 'Unable to connect. Please check your internet connection.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    default:
      return 'Could not create account. Please try again.';
  }
}

function validatePassword(password: string): boolean {
  return (
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

function RegisterScreen({
  onPressLogin,
  onRegistrationComplete,
}: RegisterScreenProps) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleRegister = async () => {
    if (isSubmitting) {
      return;
    }

    const normalizedEmail = email.trim();
    const normalizedDisplayName = displayName.trim();
    if (!normalizedDisplayName) {
      setErrorMessage('Masukkan nama panggilan.');
      return;
    }
    if (!normalizedEmail || !password || !confirmPassword) {
      setErrorMessage('Please enter your email and both password fields.');
      return;
    }
    if (
      password.length > MAX_PASSWORD_LENGTH ||
      confirmPassword.length > MAX_PASSWORD_LENGTH
    ) {
      setErrorMessage('Password must not exceed 30 characters.');
      return;
    }
    if (password.length < 12) {
      setErrorMessage('Kata sandi harus terdiri dari minimal 12 karakter.');
      return;
    }
    if (!validatePassword(password)) {
      setErrorMessage(
        'Kata sandi harus mengandung huruf besar, huruf kecil, angka, dan karakter spesial.',
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const credential = await createUserWithEmailAndPassword(
        normalizedEmail,
        password,
      );
      await saveUserDisplayName(credential.user.uid, normalizedDisplayName);
      onRegistrationComplete?.(
        credential.user.uid,
        normalizedEmail,
        normalizedDisplayName,
      );
    } catch (error) {
      setErrorMessage(getRegistrationErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>S</Text>
            </View>
            <Text style={styles.title}>{SNAP_FIT_APP_NAME}</Text>
            <Text style={styles.subtitle}>Start your active journey</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.heading}>Create Account</Text>
            <Text style={styles.helper}>Sign up to save your game progress.</Text>

            <Text style={styles.label}>Nama Panggilan</Text>
            <TextInput
              accessibilityLabel="Nama Panggilan"
              autoCapitalize="words"
              autoCorrect={false}
              onChangeText={value => {
                setDisplayName(value);
                setErrorMessage('');
              }}
              placeholder="Nama yang ingin ditampilkan"
              placeholderTextColor="#77778A"
              returnKeyType="next"
              style={styles.input}
              testID="register-display-name"
              value={displayName}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={value => {
                setEmail(value);
                setErrorMessage('');
              }}
              placeholder="name@email.com"
              placeholderTextColor="#77778A"
              returnKeyType="next"
              style={styles.input}
              testID="register-email"
              textContentType="emailAddress"
              value={email}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordField}>
              <TextInput
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete="new-password"
                onChangeText={value => {
                  setPassword(value);
                  setErrorMessage('');
                }}
                maxLength={MAX_PASSWORD_LENGTH}
                placeholder="12-30 karakter"
                placeholderTextColor="#77778A"
                returnKeyType="next"
                secureTextEntry={!isPasswordVisible}
                style={styles.passwordInput}
                testID="register-password"
                textContentType="newPassword"
                value={password}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isPasswordVisible ? 'Hide password' : 'Show password'
                }
                onPress={() => setIsPasswordVisible(visible => !visible)}
                style={styles.visibilityButton}>
                <Text style={styles.visibilityText}>
                  {isPasswordVisible ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Confirm Password</Text>
            <TextInput
              accessibilityLabel="Confirm Password"
              autoCapitalize="none"
              autoComplete="new-password"
              onChangeText={value => {
                setConfirmPassword(value);
                setErrorMessage('');
              }}
              onSubmitEditing={handleRegister}
              maxLength={MAX_PASSWORD_LENGTH}
              placeholder="Re-enter password"
              placeholderTextColor="#77778A"
              returnKeyType="go"
              secureTextEntry={!isPasswordVisible}
              style={styles.input}
              testID="register-confirm-password"
              textContentType="newPassword"
              value={confirmPassword}
            />

            {errorMessage ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {errorMessage}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={handleRegister}
              style={({ pressed }) => [
                styles.submitButton,
                pressed && !isSubmitting && styles.submitButtonPressed,
                isSubmitting && styles.submitButtonDisabled,
              ]}
              testID="register-submit">
              {isSubmitting ? (
                <ActivityIndicator color={COLORS.text} />
              ) : (
                <Text style={styles.submitButtonText}>Create Account</Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={onPressLogin}
              style={styles.loginLink}
              testID="register-login">
              <Text style={styles.loginText}>
                Already have an account? <Text style={styles.loginTextEmphasis}>Sign In</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  brand: { alignItems: 'center', marginBottom: 36 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    marginBottom: 16,
  },
  logoText: { color: COLORS.text, fontSize: 34, fontWeight: '800' },
  title: { color: COLORS.text, fontSize: 30, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 15, marginTop: 6 },
  form: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
  },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: '700' },
  helper: { color: COLORS.textSecondary, fontSize: 14, marginTop: 6, marginBottom: 24 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: '#343449',
    borderRadius: 12,
    color: COLORS.text,
    fontSize: 15,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  passwordField: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#343449',
    borderRadius: 12,
    marginBottom: 20,
  },
  passwordInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  visibilityButton: { paddingHorizontal: 12, paddingVertical: 12 },
  visibilityText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  error: {
    color: '#FF8A80',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    marginBottom: 8,
  },
  submitButton: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    marginTop: 16,
  },
  submitButtonPressed: { opacity: 0.85 },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  loginLink: { alignItems: 'center', paddingTop: 20 },
  loginText: { color: COLORS.textSecondary, fontSize: 14 },
  loginTextEmphasis: { color: COLORS.primary, fontWeight: '700' },
});

export default RegisterScreen;
