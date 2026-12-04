/**
 * AchievementBadge: earned and locked badges on Profile (G8, Editorial Night).
 *
 * A grid of round badges: an outline icon on a flat disc, ringed in the
 * badge's tier (bronze, silver, gold, diamond). Locked badges are dim with a
 * progress line. The `emoji` field stays in the data; the UI shows an icon.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType } from '../theme/editorial';

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  description: string;
  unlocked: boolean;
  tier: 'bronze' | 'silver' | 'gold' | 'diamond';
  progress?: number; // 0-1 for locked badges
}

interface AchievementBadgeProps {
  badges: Badge[];
}

const TIER_RING: Record<Badge['tier'], string> = {
  bronze: '#C98A5B',
  silver: '#C9C2D6',
  gold: ed.gold,
  diamond: '#8FE9FF',
};

// One outline icon per badge, matched on its id.
function iconFor(id: string): string {
  if (/owl|night/.test(id)) return 'moon-outline';
  if (/trail|first/.test(id)) return 'flame-outline';
  if (/social/.test(id)) return 'star-outline';
  if (/streak30|legend/.test(id)) return 'trophy-outline';
  if (/streak|clout/.test(id)) return 'flash-outline';
  if (/elite/.test(id)) return 'diamond-outline';
  if (/crew|squad/.test(id)) return 'people-outline';
  if (/100|50|cent/.test(id)) return 'ribbon-outline';
  if (/10rate|reader/.test(id)) return 'eye-outline';
  return 'ribbon-outline';
}

function BadgeItem({ badge }: { badge: Badge }) {
  const ring = TIER_RING[badge.tier] || TIER_RING.bronze;
  return (
    <View style={styles.badgeWrap} accessible accessibilityLabel={`${badge.name}, ${badge.unlocked ? 'earned' : 'locked'}. ${badge.description}`}>
      <View style={[styles.badgeCircle, badge.unlocked ? { borderColor: ring } : styles.badgeLocked]}>
        <Ionicons name={iconFor(badge.id) as any} size={22} color={badge.unlocked ? ring : ed.inkFaint} />
        {!badge.unlocked && badge.progress !== undefined && (
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${badge.progress * 100}%` as any }]} />
          </View>
        )}
      </View>
      <Text style={[styles.badgeName, !badge.unlocked && { color: ed.inkFaint }]} numberOfLines={2}>
        {badge.name}
      </Text>
    </View>
  );
}

export default function AchievementBadge({ badges }: AchievementBadgeProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={edType.title}>Badges</Text>
        <Text style={edType.caption}>{badges.filter(b => b.unlocked).length} of {badges.length}</Text>
      </View>
      <View style={styles.grid}>
        {badges.map((badge) => (
          <BadgeItem key={badge.id} badge={badge} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginHorizontal: 16, marginTop: 28, marginBottom: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  badgeWrap: { alignItems: 'center', width: '24%' },
  badgeCircle: {
    width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center',
    marginBottom: 6, backgroundColor: ed.surface, borderWidth: 2,
  },
  badgeLocked: { borderColor: ed.line, borderWidth: 1 },
  badgeName: { fontSize: 12, lineHeight: 15, fontWeight: '600', color: ed.ink, textAlign: 'center' },
  progressBar: { position: 'absolute', bottom: 9, width: 30, height: 3, borderRadius: 2, backgroundColor: ed.line, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: ed.inkSoft, borderRadius: 2 },
});
