import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import StreakBadge from '../../components/home/StreakBadge';
import GlowBackground from '../../components/common/GlowBackground';
import {
  PALETTE,
  RADIUS,
  SIZES,
  SNAP_FIT_APP_NAME,
  SPACING,
  TYPOGRAPHY,
} from '../../constants';
import { fetchUserStats } from '../../services/firebase/databaseService';

interface HomeScreenProps {
  userId?: string;
  email: string;
  displayName?: string;
  profilePictureUri?: string | null;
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
  profilePictureUri,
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
      <GlowBackground />
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header} testID="home-header">
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>S</Text>
          </View>
          <Text style={styles.appName}>{SNAP_FIT_APP_NAME}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profile"
            onPress={onOpenProfile}
            style={({ pressed }) => [
              styles.profileButton,
              pressed && styles.pressed,
            ]}
            testID="menu-profile">
            {profilePictureUri ? (
              <Image
                accessibilityLabel="Profile picture"
                source={{ uri: profilePictureUri }}
                style={styles.profileButtonImage}
                testID="menu-profile-image"
              />
            ) : (
              <Text style={styles.profileButtonText}>{avatarLetter}</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.greetingCard}>
          <View style={styles.greetingCopy}>
            <Text style={styles.greetingEyebrow}>Welcome back</Text>
            <Text style={styles.greeting}>Hello, {displayName}!</Text>
            <Text style={styles.subtitle}>Ready to move today?</Text>
          </View>
          <StreakBadge count={streakCount} />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onStartGame}
          style={({ pressed }) => [styles.gameCard, pressed && styles.pressed]}
          testID="menu-play">
          <View style={styles.gameIcon}>
            <Text style={styles.gameEmoji}>💪</Text>
          </View>
          <Text style={styles.gameTitle}>Start Gameplay</Text>
          <Text style={styles.gameDescription}>
            Match the target poses and build your score.
          </Text>
          <View style={styles.playButton}>
            <Text style={styles.playButtonText}>Play Now</Text>
            <Text style={styles.playButtonArrow}>→</Text>
          </View>
        </Pressable>

        <Text style={styles.sectionTitle}>Explore</Text>

        {onOpenStatistics ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenStatistics}
            style={({ pressed }) => [
              styles.menuCard,
              pressed && styles.pressed,
            ]}
            testID="menu-statistics">
            <View style={styles.menuIcon}>
              <Text style={styles.menuEmoji}>📊</Text>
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
              styles.menuCard,
              pressed && styles.pressed,
            ]}
            testID="menu-achievements">
            <View style={styles.menuIcon}>
              <Text style={styles.menuEmoji}>🏆</Text>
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

        {onOpenSetting ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenSetting}
            style={({ pressed }) => [
              styles.menuCard,
              pressed && styles.pressed,
            ]}
            testID="menu-settings">
            <View style={styles.menuIcon}>
              <Text style={styles.menuEmoji}>⚙</Text>
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.profileTitle}>Settings</Text>
              <Text style={styles.profileDescription}>
                Manage your account and app preferences.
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
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.background,
    paddingHorizontal: SPACING.screenMargin,
  },
  content: {
    flexGrow: 1,
    gap: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingBottom: SPACING.sm,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.primary,
  },
  brandMarkText: { ...TYPOGRAPHY.headlineMd, color: PALETTE.white },
  appName: { ...TYPOGRAPHY.headlineMd, color: PALETTE.onBackground, flex: 1 },
  profileButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: PALETTE.secondaryShadow,
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  profileButtonImage: {
    width: '100%',
    height: '100%',
  },
  profileButtonText: { ...TYPOGRAPHY.labelLg, color: PALETTE.ink },
  greetingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
  },
  greetingCopy: { flex: 1, gap: SPACING.xs },
  greetingEyebrow: {
    ...TYPOGRAPHY.caption,
    color: PALETTE.onBackgroundMuted,
  },
  greeting: {
    ...TYPOGRAPHY.headlineMd,
    color: PALETTE.onBackground,
    flexShrink: 1,
  },
  subtitle: { ...TYPOGRAPHY.bodyMd, color: PALETTE.onBackgroundMuted },
  gameCard: {
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: PALETTE.secondaryShadow,
    padding: SPACING.md,
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  gameIcon: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.panelLight,
    marginBottom: SPACING.xs,
  },
  gameEmoji: { fontSize: 28 },
  gameTitle: { ...TYPOGRAPHY.headlineMd, color: PALETTE.ink },
  gameDescription: {
    ...TYPOGRAPHY.bodyMd,
    color: PALETTE.inkMuted,
  },
  playButton: {
    minHeight: SIZES.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: PALETTE.primary,
    borderRadius: RADIUS.button,
    marginTop: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  playButtonText: {
    ...TYPOGRAPHY.labelLg,
    color: PALETTE.white,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  playButtonArrow: {
    color: PALETTE.white,
    fontSize: 20,
    lineHeight: 20,
    fontWeight: '700',
    includeFontPadding: false,
    textAlignVertical: 'center',
    marginTop: -2,
  },
  sectionTitle: {
    ...TYPOGRAPHY.headlineMd,
    color: PALETTE.onBackground,
    marginTop: SPACING.xs,
  },
  menuCard: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 4,
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.button,
    padding: SPACING.md,
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.panelLight,
  },
  menuEmoji: { fontSize: 21 },
  profileCopy: { flex: 1 },
  profileTitle: { ...TYPOGRAPHY.titleSm, color: PALETTE.ink },
  profileDescription: {
    ...TYPOGRAPHY.caption,
    color: PALETTE.inkMuted,
    marginTop: SPACING.xs,
  },
  chevron: { color: PALETTE.inkMuted, fontSize: 28, marginLeft: SPACING.xs },
  pressed: { opacity: 0.82 },
});

export default HomeScreen;
