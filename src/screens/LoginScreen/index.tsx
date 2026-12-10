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
import { signInWithEmailAndPassword } from '../../services/firebase/authService';

interface LoginScreenProps {
  onPressRegister: () => void;
  onPressGuest?: () => void;
}

function getSignInErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;

  switch (code) {
    case 'auth/invalid-email':
      return 'Invalid email format.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Unable to connect. Please check your internet connection.';
    case 'auth/operation-not-allowed':
      return 'Email & password sign-in is not enabled in Firebase.';
    default:
      return 'Sign-in failed. Please try again.';
  }
}

function LoginScreen({ onPressRegister, onPressGuest }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSignIn = async () => {
    if (isSubmitting) {
      return;
    }

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      setErrorMessage('Please enter your email and password.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(normalizedEmail, password);
    } catch (error) {
      setErrorMessage(getSignInErrorMessage(error));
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
              <Text style={styles.subtitle}>Sign in and start moving</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.helper}>Sign in to your account.</Text>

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
              testID="login-email"
              textContentType="emailAddress"
              value={email}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordField}>
              <TextInput
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete="password"
                onChangeText={value => {
                  setPassword(value);
                  setErrorMessage('');
                }}
                onSubmitEditing={handleSignIn}
                placeholder="Enter password"
                placeholderTextColor={PALETTE.inkMuted}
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
                  isPasswordVisible ? 'Hide password' : 'Show password'
                }
                onPress={() => setIsPasswordVisible(visible => !visible)}
                style={styles.visibilityButton}>
                <Text style={styles.visibilityText}>
                  {isPasswordVisible ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>

            {errorMessage ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {errorMessage}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={handleSignIn}
              style={({ pressed }) => [
                styles.submitButton,
                pressed && !isSubmitting && styles.submitButtonPressed,
                isSubmitting && styles.submitButtonDisabled,
              ]}
              testID="login-submit">
              {isSubmitting ? (
                <ActivityIndicator color={PALETTE.white} />
              ) : (
                <Text style={styles.submitButtonText}>Sign In</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={onPressRegister}
              style={styles.registerLink}
              testID="login-register">
              <Text style={styles.registerText}>
                Don't have an account? <Text style={styles.registerTextEmphasis}>Sign Up</Text>
              </Text>
            </Pressable>

            {onPressGuest && (
              <Pressable
                accessibilityRole="button"
                disabled={isSubmitting}
                onPress={onPressGuest}
                style={styles.guestLink}
                testID="login-guest">
                <Text style={styles.guestText}>
                  Or try the game <Text style={styles.guestTextEmphasis}>As Guest →</Text>
                </Text>
              </Pressable>
            )}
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
    marginBottom: SPACING.sm,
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
  registerLink: { alignItems: 'center', paddingTop: SPACING.md },
  registerText: { ...TYPOGRAPHY.bodyMd, color: PALETTE.inkMuted },
  registerTextEmphasis: { color: PALETTE.primary, ...TYPOGRAPHY.labelMd },
  guestLink: {
    minHeight: SIZES.inputHeight,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.panelLight,
    borderWidth: 1,
    borderColor: PALETTE.secondaryShadow,
    borderRadius: RADIUS.input,
    marginTop: SPACING.md,
  },
  guestText: { ...TYPOGRAPHY.bodyMd, color: PALETTE.inkMuted },
  guestTextEmphasis: { color: PALETTE.primary, ...TYPOGRAPHY.labelMd },
});

export default LoginScreen;
