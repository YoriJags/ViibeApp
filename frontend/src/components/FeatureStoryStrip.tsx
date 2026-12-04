/**
 * FeatureStoryStrip — Homepage feature discovery guide.
 * Horizontal story strip that educates users about key features.
 */
import React, { useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Dimensions, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';
import * as Haptics from 'expo-haptics';

const { width: W } = Dimensions.get('window');
const CARD_W = W * 0.52;

// Ionicons, not emoji. The old "Most used" and "Trending" badges were claims
// no number backed, so they are gone; "New" stays because it is true of Crew.
const FEATURES: { id: string; icon: keyof typeof Ionicons.glyphMap; title: string; sub: string; desc: string; badgeText: string | null; isPremium: boolean }[] = [
  { id: 'reactor', icon: 'flash-outline', title: 'Reactor', sub: 'Tap to charge the venue',
    desc: 'Every tap builds the vibe score. Get there first and earn scout rank.', badgeText: null, isPremium: false },
  { id: 'viibe', icon: 'pulse-outline', title: 'Viibe', sub: 'When the room goes off',
    desc: 'Shake or raise your phone when it hits. When 5 or more people feel it at once, the whole city sees it.', badgeText: null, isPremium: false },
  { id: 'streak', icon: 'flame-outline', title: 'Night streak', sub: 'Back-to-back nights out',
    desc: 'Keep showing up. Hit 7 nights and go Fully Lit for a clout bonus.', badgeText: null, isPremium: false },
  { id: 'crew', icon: 'people-outline', title: 'Crew mode', sub: 'Move with your squad',
    desc: 'See where your crew is in real time. Coordinate the night without texting.', badgeText: 'New', isPremium: false },
  { id: 'intel', icon: 'sparkles-outline', title: 'Venue intel', sub: 'Know before you go',
    desc: 'Crowd size, queue status, and vibe forecast before you leave the house.', badgeText: null, isPremium: false },
];

interface Props {
  onUnlockPress:  () => void;
  onOpenSelector: () => void;
}

export default function FeatureStoryStrip({ onUnlockPress }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const dismiss = () => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setDismissed(true);
    });
  };

  if (dismissed) return null;

  return (
    <Animated.View style={[styles.wrapper, { opacity: fadeAnim }]}>
      <View style={styles.headerRow}>
        <Text style={styles.headerLabel}>Swipe through what VIIBE does</Text>
        <TouchableOpacity onPress={dismiss} style={styles.dismissBtn} accessibilityRole="button" accessibilityLabel="Hide">
          <Ionicons name="close" size={18} color={ed.inkFaint} />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        decelerationRate="fast"
        snapToInterval={CARD_W + 10}
      >
        {FEATURES.map((feature) => (
          <TouchableOpacity
            key={feature.id}
            style={[styles.card, { width: CARD_W }]}
            // haptic: none (decorative card). Existing call kept for the helper pass.
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            activeOpacity={0.8}
            accessibilityLabel={`${feature.title}: ${feature.sub}`}
          >
            <View style={styles.cardContent}>
              <View style={styles.iconRow}>
                <View style={styles.iconWrap}><Ionicons name={feature.icon} size={18} color={ed.ink} /></View>
                {feature.badgeText && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{feature.badgeText}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.title}>{feature.title}</Text>
              <Text style={styles.sub}>{feature.sub}</Text>
              <Text style={styles.desc} numberOfLines={3}>{feature.desc}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 8 },
  headerRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, marginBottom: 6,
  },
  headerLabel: { fontSize: 13, color: ed.inkSoft },
  dismissBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingLeft: 16, paddingRight: 8, gap: 10 },
  card: { borderRadius: edRadius.md, backgroundColor: ed.raised, overflow: 'hidden' },
  cardContent: { flex: 1, padding: 16, gap: 4 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: ed.surface, alignItems: 'center', justifyContent: 'center' },
  badge: { borderRadius: edRadius.pill, paddingHorizontal: 8, height: 22, justifyContent: 'center', backgroundColor: ed.goldSoft },
  badgeText: { fontSize: 11, fontWeight: '700', color: ed.gold },
  title: { ...edType.bodyStrong },
  sub: { fontSize: 13, color: ed.inkSoft },
  desc: { fontSize: 12, lineHeight: 17, color: ed.inkFaint, marginTop: 4 },
});
