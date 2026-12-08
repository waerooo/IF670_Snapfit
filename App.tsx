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
}

function App() {
  const [user, setUser] = React.useState<ActiveUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [showRegistration, setShowRegistration] = React.useState(false);
  const [signedInScreen, setSignedInScreen] = React.useState<SignedInScreen>('menu');

  React.useEffect(() => {
    return observeAuthState(authenticatedUser => {
      if (authenticatedUser) {
        setUser({
          uid: authenticatedUser.uid,
          email: authenticatedUser.email ?? '',
        });
      } else {
        setUser(current => (current?.uid === 'guest-player' ? current : null));
        setSignedInScreen('menu');
        setShowRegistration(false);
      }
      setIsLoading(false);
    });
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
    });
    setSignedInScreen('menu');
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
          onBack={() => setSignedInScreen('menu')}
          onSignOut={handleSignOut}
        />
      ) : user && signedInScreen === 'game' ? (
        <GameScreen
          userId={user.uid}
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
          onOpenProfile={() => setSignedInScreen('profile')}
          onStartGame={() => setSignedInScreen('game')}
          onOpenSetting={() => setSignedInScreen('settings')}
          onOpenStatistics={() => setSignedInScreen('statistics')}
          onOpenAchievements={() => setSignedInScreen('achievements')}
        />
      ) : showRegistration ? (
        <RegisterScreen onPressLogin={() => setShowRegistration(false)} />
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
