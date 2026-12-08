import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import StreakBadge from '../../components/home/StreakBadge';
import { COLORS, SNAP_FIT_APP_NAME } from '../../constants';
import { fetchUserStats } from '../../services/firebase/databaseService';

interface HomeScreenProps {
  userId?: string;
  email: string;
  displayName?: string;
  onOpenProfile: () => void;
  onStartGame: () => void;
  onOpenSetting?: () => void;
  onOpenStatistics?: () => void;
  onOpenAchievements?: () => void;
}

function HomeScreen({
  userId,
  email,
  displayName: providedDisplayName,
  onOpenProfile,
  onStartGame,
  onOpenSetting,
  onOpenStatistics,
  onOpenAchievements,
}: HomeScreenProps) {
  const displayName =
    providedDisplayName?.trim() || email.split('@')[0] || 'SnapFit';
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const [streakCount, setStreakCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    if (!userId || userId === 'guest-player') {
      setStreakCount(0);
      return;
    }

    fetchUserStats(userId)
      .then(stats => {
        if (isCurrent) {
          setStreakCount(stats?.currentStreak ?? 0);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setStreakCount(0);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [userId]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>S</Text>
          </View>
          <Text style={styles.appName}>{SNAP_FIT_APP_NAME}</Text>
          {onOpenSetting ? (
            <View style={styles.settingsBox}>
              <Pressable
                accessibilityRole="button"
                onPress={onOpenSetting}
                style={({pressed}) => [
                  styles.settingsButtonDefault,
                  pressed && styles.settingsButtonPressed,
                ]}
                testID="menu-settings">
                {({pressed}) => (
                  <Text
                    style={[
                      styles.settingsDefault,
                      pressed && styles.settingsPressed,
                    ]}>
                    Settings
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={styles.greetingRow}>
          <Text style={styles.greeting}>Hello, {displayName}!</Text>
          <StreakBadge count={streakCount} />
        </View>
        <Text style={styles.subtitle}>Ready to move today?</Text>

        <Pressable
          accessibilityRole="button"
          onPress={onStartGame}
          style={({ pressed }) => [styles.gameCard, pressed && styles.pressed]}
          testID="menu-play">
          <Text style={styles.gameEmoji}>💪</Text>
          <Text style={styles.gameTitle}>Start Gameplay</Text>
          <Text style={styles.gameDescription}>
            Match the target poses and build your score.
          </Text>
          <View style={styles.playButton}>
            <Text style={styles.playButtonText}>Play Now</Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={onOpenProfile}
          style={({ pressed }) => [styles.profileCard, pressed && styles.pressed]}
          testID="menu-profile">
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileTitle}>Profile & Summary</Text>
            <Text style={styles.profileDescription}>
              View your account details and game overview.
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        {onOpenStatistics ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenStatistics}
            style={({ pressed }) => [
              styles.profileCard,
              styles.secondaryMenuCard,
              pressed && styles.pressed,
            ]}
            testID="menu-statistics">
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>📊</Text>
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.profileTitle}>Statistics & Charts</Text>
              <Text style={styles.profileDescription}>
                View recent session scores and accuracy charts.
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ) : null}

        {onOpenAchievements ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenAchievements}
            style={({ pressed }) => [
              styles.profileCard,
              styles.secondaryMenuCard,
              pressed && styles.pressed,
            ]}
            testID="menu-achievements">
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>🏆</Text>
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.profileTitle}>Achievements & Badges</Text>
              <Text style={styles.profileDescription}>
                Explore your unlocked badges and targets.
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 40 },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    marginRight: 10,
  },
  brandMarkText: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  appName: { color: COLORS.text, fontSize: 20, fontWeight: '700' },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greeting: { color: COLORS.text, fontSize: 28, fontWeight: '800', flexShrink: 1 },
  subtitle: { color: COLORS.textSecondary, fontSize: 16, marginTop: 6, marginBottom: 28 },
  gameCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#343449',
    padding: 24,
    marginBottom: 16,
  },
  gameEmoji: { fontSize: 36, marginBottom: 14 },
  gameTitle: { color: COLORS.text, fontSize: 22, fontWeight: '700' },
  gameDescription: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  playButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    marginTop: 22,
  },
  playButtonText: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  profileCard: {
    minHeight: 90,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#343449',
    marginRight: 14,
  },
  avatarText: { color: COLORS.text, fontSize: 20, fontWeight: '700' },
  profileCopy: { flex: 1 },
  profileTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  profileDescription: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  chevron: { color: COLORS.textSecondary, fontSize: 28, marginLeft: 8 },
  secondaryMenuCard: { marginTop: 12 },
  pressed: { opacity: 0.82 },
  settingsBox: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end'
  },
  settingsDefault: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '500',
  },
  settingsPressed: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '700',
  },
  settingsButtonDefault: {
    minHeight: 40,
    padding: 10,
    alignContent: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 5
  },
  settingsButtonPressed: {
    minHeight: 40,
    padding: 10,
    alignContent: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.text,
    borderRadius: 5
  },
});

export default HomeScreen;
