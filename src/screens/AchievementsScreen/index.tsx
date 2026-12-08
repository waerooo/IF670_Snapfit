import React, {useEffect, useState} from 'react';
import GlowBackground from '../../components/common/GlowBackground';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {PALETTE, RADIUS, SPACING, TYPOGRAPHY} from '../../constants';
import {withAchievementProgress} from '../../constants/achievements';
import {
  fetchAchievements,
  fetchUserStats,
} from '../../services/firebase/databaseService';
import type {RootScreenProps} from '../../navigation/types';
import type {AchievementWithProgress} from '../../types';

interface AchievementsScreenProps {
  userId?: string;
  onBack?: () => void;
  navigation?: RootScreenProps<'Achievements'>['navigation'];
  route?: RootScreenProps<'Achievements'>['route'];
}

const isUnlocked = (item: AchievementWithProgress) => item.unlockedAt !== undefined;

const ProgressBar: React.FC<{value: number}> = ({value}) => (
  <View style={styles.track}>
    <View style={[styles.fill, {width: `${Math.min(100, value * 100)}%`}]} />
  </View>
);

const AchievementCard: React.FC<{item: AchievementWithProgress}> = ({item}) => {
  const unlocked = isUnlocked(item);
  return (
    <View style={[styles.card, !unlocked && styles.cardLocked]}>
      <View style={styles.cardIcon}>
        <Text style={styles.cardEmoji}>{item.emoji}</Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.cardDesc}>{item.description}</Text>
        {!unlocked && <ProgressBar value={item.progress / Math.max(item.target, 1)} />}
      </View>
      {unlocked ? (
        <View style={styles.doneChip}>
          <Text style={styles.doneText}>✓ Done</Text>
        </View>
      ) : (
        <Text style={styles.count}>
          {item.progress}/{item.target}
        </Text>
      )}
    </View>
  );
};

const AchievementsScreen: React.FC<AchievementsScreenProps> = ({
  userId = 'guest-player',
  onBack,
  navigation,
}) => {
  const [items, setItems] = useState<AchievementWithProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  const isGuest = !userId || userId === 'guest-player';

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setHasError(false);

    Promise.all([
      fetchAchievements(userId),
      isGuest ? Promise.resolve(null) : fetchUserStats(userId),
    ])
      .then(([achievements, stats]) => {
        if (isCurrent) {
          setItems(achievements.map(ach => withAchievementProgress(ach, stats)));
        }
      })
      .catch(() => {
        if (isCurrent) {
          setHasError(true);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [isGuest, reloadCount, userId]);

  const unlockedCount = items.filter(isUnlocked).length;
  const total = items.length;
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigation?.goBack();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <GlowBackground />
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={SPACING.md}
          onPress={handleBack}
          testID="achievements-back">
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Achievements</Text>
      </View>

      {isGuest ? (
        <Text style={styles.guestNotice}>
          Guest Mode: Sign in with an account to save achievements automatically.
        </Text>
      ) : null}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PALETTE.onBackgroundMuted} />
          <Text style={styles.centerText}>Loading achievements...</Text>
        </View>
      ) : hasError ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>
            Could not load achievements. Check your connection and try again.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setReloadCount(c => c + 1)}
            style={styles.retryButton}
            testID="achievements-retry">
            <Text style={styles.retryText}>Try Again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.summary}>
            <Text style={styles.summaryText}>
              {`${unlockedCount} of ${total} unlocked`}
            </Text>
            <ProgressBar value={total > 0 ? unlockedCount / total : 0} />
          </View>

          <FlatList
            data={items}
            keyExtractor={item => item.id}
            renderItem={({item}) => <AchievementCard item={item} />}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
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
    gap: SPACING.md,
    paddingTop: SPACING.md,
  },
  back: {fontSize: 36, lineHeight: 36, color: PALETTE.onBackground},
  title: {...TYPOGRAPHY.headlineLg, color: PALETTE.onBackground},
  summary: {gap: SPACING.sm, marginVertical: SPACING.md},
  summaryText: {...TYPOGRAPHY.labelMd, color: PALETTE.onBackgroundMuted},
  list: {gap: SPACING.sm + 4, paddingBottom: SPACING.lg},

  // Progress bar
  track: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: PALETTE.secondaryShadow,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: PALETTE.primary,
  },

  // Kartu
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 4,
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.button,
    padding: SPACING.sm + 4,
  },
  cardLocked: {opacity: 0.8},
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.input,
    backgroundColor: PALETTE.panelLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEmoji: {fontSize: 22},
  cardBody: {flex: 1, gap: SPACING.xs},
  cardTitle: {...TYPOGRAPHY.titleSm, color: PALETTE.ink},
  cardDesc: {...TYPOGRAPHY.caption, color: PALETTE.ink},
  doneChip: {
    backgroundColor: PALETTE.panelLight,
    borderRadius: RADIUS.pill,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm + 2,
  },
  doneText: {...TYPOGRAPHY.caption, color: '#12A844'},
  count: {...TYPOGRAPHY.labelMd, color: PALETTE.ink},
  guestNotice: {
    ...TYPOGRAPHY.caption,
    color: PALETTE.onBackgroundMuted,
    marginTop: SPACING.sm,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  centerText: {...TYPOGRAPHY.bodyLg, color: PALETTE.onBackgroundMuted, textAlign: 'center'},
  retryButton: {
    backgroundColor: PALETTE.primary,
    borderRadius: RADIUS.button,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  retryText: {...TYPOGRAPHY.labelMd, color: PALETTE.white},
});

export default AchievementsScreen;
