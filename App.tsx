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
import { fetchUserProfile } from './src/services/firebase/databaseService';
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
  profilePictureUrl: string | null;
}

function App() {
  const [user, setUser] = React.useState<ActiveUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [showRegistration, setShowRegistration] = React.useState(false);
  const [signedInScreen, setSignedInScreen] = React.useState<SignedInScreen>('menu');
  const authChangeId = React.useRef(0);
  const registeredProfiles = React.useRef(
    new Map<string, { displayName: string; profilePictureUrl: string | null }>(),
  );

  React.useEffect(() => {
    let isMounted = true;
    const unsubscribe = observeAuthState(authenticatedUser => {
      const currentAuthChangeId = ++authChangeId.current;
      if (authenticatedUser) {
        const email = authenticatedUser.email ?? '';
        const fallbackDisplayName = email.split('@')[0] || 'SnapFit';
        setIsLoading(true);

        fetchUserProfile(authenticatedUser.uid)
          .then(profile => {
            if (!isMounted || currentAuthChangeId !== authChangeId.current) {
              return;
            }
            const registeredProfile = registeredProfiles.current.get(
              authenticatedUser.uid,
            );
            setUser({
              uid: authenticatedUser.uid,
              email,
              displayName:
                registeredProfile?.displayName ??
                profile?.displayName ??
                fallbackDisplayName,
              profilePictureUrl:
                registeredProfile?.profilePictureUrl ??
                profile?.profilePictureUrl ??
                null,
            });
            setIsLoading(false);
          })
          .catch(error => {
            console.warn('[App] Failed to load user profile:', error);
            if (!isMounted || currentAuthChangeId !== authChangeId.current) {
              return;
            }
            const registeredProfile = registeredProfiles.current.get(
              authenticatedUser.uid,
            );
            setUser({
              uid: authenticatedUser.uid,
              email,
              displayName:
                registeredProfile?.displayName ?? fallbackDisplayName,
              profilePictureUrl: registeredProfile?.profilePictureUrl ?? null,
            });
            setIsLoading(false);
          });
      } else {
        registeredProfiles.current.clear();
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
      email: 'guest@snapfit.local',
      displayName: 'Guest',
      profilePictureUrl: null,
    });
    setSignedInScreen('menu');
  };

  const handleRegistrationComplete = (
    uid: string,
    email: string,
    displayName: string,
  ) => {
    const profilePictureUrl = null;
    registeredProfiles.current.set(uid, { displayName, profilePictureUrl });
    setUser({ uid, email, displayName, profilePictureUrl });
    setSignedInScreen('menu');
    setShowRegistration(false);
    setIsLoading(false);
  };

  const handleProfileUpdated = (
    displayName: string,
    profilePictureUrl: string | null,
  ) => {
    if (!user || user.uid === 'guest-player') {
      return;
    }

    const updatedProfile = { displayName, profilePictureUrl };
    registeredProfiles.current.set(user.uid, updatedProfile);
    setUser(current =>
      current?.uid === user.uid ? { ...current, ...updatedProfile } : current,
    );
  };

  const handleSignOut = () => {
    registeredProfiles.current.clear();
    setUser(null);
    setSignedInScreen('menu');
  };

  const handleAccountDelete = () => {
    registeredProfiles.current.clear();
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
          profilePictureUrl={user.profilePictureUrl}
          isGuest={user.uid === 'guest-player'}
          onBack={() => setSignedInScreen('menu')}
          onProfileUpdated={handleProfileUpdated}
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
