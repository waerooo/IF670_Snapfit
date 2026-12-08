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
            <Text style={styles.subtitle}>Sign in and start moving</Text>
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
              placeholderTextColor="#77778A"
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
                <ActivityIndicator color={COLORS.text} />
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
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  brand: { alignItems: 'center', marginBottom: 44 },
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
    marginBottom: 8,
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
  registerLink: { alignItems: 'center', paddingTop: 20 },
  registerText: { color: COLORS.textSecondary, fontSize: 14 },
  registerTextEmphasis: { color: COLORS.primary, fontWeight: '700' },
  guestLink: { alignItems: 'center', paddingTop: 16, paddingBottom: 4 },
  guestText: { color: COLORS.textSecondary, fontSize: 13 },
  guestTextEmphasis: { color: '#00E5FF', fontWeight: '700' },
});

export default LoginScreen;
