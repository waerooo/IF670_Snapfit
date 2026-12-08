import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlowBackground from '../../components/common/GlowBackground';
import {
  PALETTE,
  RADIUS,
  SIZES,
  SNAP_FIT_APP_NAME,
  SPACING,
  TYPOGRAPHY,
} from '../../constants';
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
      return 'Password is too weak. Use at least 12 characters.';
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
      setErrorMessage('Please enter your display name.');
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
      setErrorMessage('Password must be at least 12 characters.');
      return;
    }
    if (!validatePassword(password)) {
      setErrorMessage(
        'Password must contain uppercase, lowercase, a number, and a special character.',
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
      <GlowBackground />
      <StatusBar barStyle="dark-content" />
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
            <View style={styles.brandCopy}>
              <Text style={styles.title}>{SNAP_FIT_APP_NAME}</Text>
              <Text style={styles.subtitle}>Start your active journey</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.heading}>Create Account</Text>
            <Text style={styles.helper}>Sign up to save your game progress.</Text>

            <Text style={styles.label}>Display Name</Text>
            <TextInput
              accessibilityLabel="Display Name"
              autoCapitalize="words"
              autoCorrect={false}
              onChangeText={value => {
                setDisplayName(value);
                setErrorMessage('');
              }}
              placeholder="Your display name"
              placeholderTextColor={PALETTE.inkMuted}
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
              placeholderTextColor={PALETTE.inkMuted}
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
                placeholder="12-30 characters"
                placeholderTextColor={PALETTE.inkMuted}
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
              placeholderTextColor={PALETTE.inkMuted}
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
                <ActivityIndicator color={PALETTE.white} />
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
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.background,
    paddingHorizontal: SPACING.screenMargin,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
    gap: SPACING.lg,
  },
  brand: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.primary,
  },
  logoText: { ...TYPOGRAPHY.headlineLg, color: PALETTE.white },
  brandCopy: { flex: 1 },
  title: { ...TYPOGRAPHY.headlineLg, color: PALETTE.onBackground },
  subtitle: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.onBackgroundMuted,
    marginTop: SPACING.xs,
  },
  form: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
  },
  heading: { ...TYPOGRAPHY.headlineMd, color: PALETTE.ink },
  helper: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.inkMuted,
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  label: {
    ...TYPOGRAPHY.labelMd,
    color: PALETTE.ink,
    marginBottom: SPACING.xs,
  },
  input: {
    minHeight: SIZES.inputHeight,
    borderWidth: 1,
    borderColor: PALETTE.secondaryShadow,
    borderRadius: RADIUS.input,
    backgroundColor: PALETTE.panelLight,
    color: PALETTE.ink,
    ...TYPOGRAPHY.bodyMd,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  passwordField: {
    minHeight: SIZES.inputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETTE.secondaryShadow,
    borderRadius: RADIUS.input,
    backgroundColor: PALETTE.panelLight,
    marginBottom: SPACING.md,
  },
  passwordInput: {
    flex: 1,
    color: PALETTE.ink,
    ...TYPOGRAPHY.bodyMd,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  visibilityButton: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.md },
  visibilityText: { ...TYPOGRAPHY.labelMd, color: PALETTE.primary },
  error: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.danger,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  submitButton: {
    minHeight: SIZES.buttonHeight,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.primary,
    marginTop: SPACING.md,
  },
  submitButtonPressed: { opacity: 0.85 },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { ...TYPOGRAPHY.labelLg, color: PALETTE.white },
  loginLink: { alignItems: 'center', paddingTop: SPACING.md },
  loginText: { ...TYPOGRAPHY.bodyMd, color: PALETTE.inkMuted },
  loginTextEmphasis: { color: PALETTE.primary, ...TYPOGRAPHY.labelMd },
});

export default RegisterScreen;
