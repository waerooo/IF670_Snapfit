import React from 'react';
import {
  ActivityIndicator,
  BackHandler,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from './src/constants';
import AchievementsScreen from './src/screens/AchievementsScreen';
import GameScreen from './src/screens/GameScreen';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import StatisticsScreen from './src/screens/StatisticsScreen';
import { observeAuthState } from './src/services/firebase/authService';
import { fetchUserDisplayName } from './src/services/firebase/databaseService';
import SettingsScreenWIP from './src/screens/SettingScreenWIP';

type SignedInScreen =
  | 'menu'
  | 'profile'
  | 'game'
  | 'settings'
  | 'statistics'
  | 'achievements';

interface ActiveUser {
  uid: string;
  email: string;
  displayName: string;
}

function App() {
  const [user, setUser] = React.useState<ActiveUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [showRegistration, setShowRegistration] = React.useState(false);
  const [signedInScreen, setSignedInScreen] = React.useState<SignedInScreen>('menu');
  const authChangeId = React.useRef(0);
  const registeredDisplayNames = React.useRef(new Map<string, string>());

  React.useEffect(() => {
    let isMounted = true;
    const unsubscribe = observeAuthState(authenticatedUser => {
      const currentAuthChangeId = ++authChangeId.current;
      if (authenticatedUser) {
        const email = authenticatedUser.email ?? '';
        const fallbackDisplayName = email.split('@')[0] || 'SnapFit';
        setIsLoading(true);

        fetchUserDisplayName(authenticatedUser.uid)
          .then(profileDisplayName => {
            if (!isMounted || currentAuthChangeId !== authChangeId.current) {
              return;
            }
            setUser({
              uid: authenticatedUser.uid,
              email,
              displayName:
                registeredDisplayNames.current.get(authenticatedUser.uid) ??
                profileDisplayName ??
                fallbackDisplayName,
            });
            setIsLoading(false);
          })
          .catch(error => {
            console.warn('[App] Failed to load user display name:', error);
            if (!isMounted || currentAuthChangeId !== authChangeId.current) {
              return;
            }
            setUser({
              uid: authenticatedUser.uid,
              email,
              displayName:
                registeredDisplayNames.current.get(authenticatedUser.uid) ??
                fallbackDisplayName,
            });
            setIsLoading(false);
          });
      } else {
        setUser(current => (current?.uid === 'guest-player' ? current : null));
        setSignedInScreen('menu');
        setShowRegistration(false);
        setIsLoading(false);
      }
    });
    return () => {
      isMounted = false;
      authChangeId.current += 1;
      unsubscribe();
    };
  }, []);

  React.useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (user && signedInScreen !== 'menu') {
          setSignedInScreen('menu');
          return true;
        }
        if (!user && showRegistration) {
          setShowRegistration(false);
          return true;
        }
        return false;
      },
    );

    return () => subscription.remove();
  }, [user, signedInScreen, showRegistration]);

  const handleGuestLogin = () => {
    setUser({
      uid: 'guest-player',
      email: 'tamu@snapfit.local',
      displayName: 'Tamu (Guest)',
    });
    setSignedInScreen('menu');
  };

  const handleRegistrationComplete = (
    uid: string,
    email: string,
    displayName: string,
  ) => {
    registeredDisplayNames.current.set(uid, displayName);
    setUser({ uid, email, displayName });
    setSignedInScreen('menu');
    setShowRegistration(false);
    setIsLoading(false);
  };

  const handleSignOut = () => {
    setUser(null);
    setSignedInScreen('menu');
  };

  const handleAccountDelete = () => {
    setUser(null);
    setSignedInScreen('menu');
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : user && signedInScreen === 'profile' ? (
        <ProfileScreen
          userId={user.uid}
          email={user.email}
          displayName={user.displayName}
          onBack={() => setSignedInScreen('menu')}
          onSignOut={handleSignOut}
        />
      ) : user && signedInScreen === 'game' ? (
        <GameScreen
          userId={user.uid}
          displayName={user.displayName}
          onBackToMenu={() => setSignedInScreen('menu')}
        />
      ) : user && signedInScreen === 'statistics' ? (
        <StatisticsScreen
          userId={user.uid}
          onBack={() => setSignedInScreen('menu')}
        />
      ) : user && signedInScreen === 'achievements' ? (
        <AchievementsScreen
          userId={user.uid}
          onBack={() => setSignedInScreen('menu')}
        />
      ) : user && signedInScreen === 'settings' ? (
        <SettingsScreenWIP
          userId={user.uid}
          onBack={() => setSignedInScreen('menu')}
          onSignOut={handleSignOut}
          onAccountDelete={handleAccountDelete}
          onDataDelete={() => setSignedInScreen('menu')}
        />
      ) : user ? (
        <HomeScreen
          userId={user.uid}
          email={user.email}
          displayName={user.displayName}
          onOpenProfile={() => setSignedInScreen('profile')}
          onStartGame={() => setSignedInScreen('game')}
          onOpenSetting={() => setSignedInScreen('settings')}
          onOpenStatistics={() => setSignedInScreen('statistics')}
          onOpenAchievements={() => setSignedInScreen('achievements')}
        />
      ) : showRegistration ? (
        <RegisterScreen
          onPressLogin={() => setShowRegistration(false)}
          onRegistrationComplete={handleRegistrationComplete}
        />
      ) : (
        <LoginScreen
          onPressRegister={() => setShowRegistration(true)}
          onPressGuest={handleGuestLogin}
        />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
});

export default App;
