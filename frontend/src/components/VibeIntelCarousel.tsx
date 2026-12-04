/**
 * VibeIntelCarousel: the auto-rotating narrative card on Intel (G8, Editorial
 * Night; the "VIIBE INTEL" card in d1_tonight).
 *
 * Generates 3-4 insight cards from vibeMaster templates + the ranked rooms.
 * Each card: icon + headline + line. Crossfade every 5s.
 * Stats strip below (active, hot spots, avg Viibe).
 */
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';
import { energyColor, energyStateFor } from '../theme/energy';
import {
  generateDailyPulse,
  getVenueCommentary,
  CityStats,
  CityMood,
} from '../utils/vibeMaster';

// ─── Types ──────────────────────────────────────────────────────

interface TrendingVenue {
  venue: {
    id: string;
    name: string;
    area: string;
    current_vibe_score: number;
  };
  rank: number;
  energy_percent: number;
  check_in_velocity: number;
  scout_count: number;
  trend: 'up' | 'down' | 'stable';
}

interface InsightCard {
  icon: string;
  headline: string;
  subtext: string;
}

interface VibeIntelCarouselProps {
  venues: TrendingVenue[];
  city: string;
  isWeekend: boolean;
}

// One quiet icon per city mood, in place of the templates' emoji.
const MOOD_ICONS: Record<CityMood, string> = {
  high: 'flame-outline',
  weekend: 'sparkles-outline',
  rainy: 'rainy-outline',
  mid: 'pulse-outline',
  low: 'moon-outline',
};

// The vibeMaster templates end in emoji; the UI shows the words only.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;
const plain = (t: string) => t.replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim();

// ─── Component ──────────────────────────────────────────────────

export default function VibeIntelCarousel({
  venues,
  city,
  isWeekend,
}: VibeIntelCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  // Compute city stats
  const cityEnergy = useMemo(() => {
    if (!venues.length) return { avg: 0, active: 0, hot: 0 };
    const avg = Math.round(
      venues.reduce((s, v) => s + v.energy_percent, 0) / venues.length,
    );
    return {
      avg,
      active: venues.length,
      hot: venues.filter((v) => v.energy_percent >= 70).length,
    };
  }, [venues]);

  // Generate insight cards from the readings + vibeMaster
  const insights = useMemo((): InsightCard[] => {
    if (!venues.length) return [];

    const cityName = city.charAt(0).toUpperCase() + city.slice(1);
    const topVenue = venues[0];
    const risingVenue = venues
      .filter((v) => v.trend === 'up')
      .sort((a, b) => b.check_in_velocity - a.check_in_velocity)[0];

    const stats: CityStats = {
      city,
      totalVenues: venues.length,
      activeVenues: venues.length,
      averageVibe: cityEnergy.avg,
      topVenue: topVenue
        ? {
            name: topVenue.venue.name,
            vibeScore: topVenue.energy_percent,
            area: topVenue.venue.area,
          }
        : null,
      hotSpots: cityEnergy.hot,
      isWeekend,
    };

    const pulse = generateDailyPulse(stats);

    const cards: InsightCard[] = [
      // Card 1: City mood
      {
        icon: MOOD_ICONS[pulse.mood] || 'pulse-outline',
        headline: plain(pulse.headline),
        subtext: plain(pulse.subtext),
      },
    ];

    // Card 2: Top venue spotlight
    if (topVenue) {
      const commentary = getVenueCommentary(
        {
          name: topVenue.venue.name,
          vibeScore: topVenue.energy_percent,
          area: topVenue.venue.area,
        },
        city,
      );
      cards.push({
        icon: 'trophy-outline',
        headline: `${topVenue.venue.name} leads with ${Math.round(topVenue.energy_percent)}`,
        subtext: plain(commentary),
      });
    }

    // Card 3: Rising star
    if (risingVenue && risingVenue.venue.id !== topVenue?.venue.id) {
      cards.push({
        icon: 'trending-up-outline',
        headline: `${risingVenue.venue.name} is rising fast`,
        subtext: `${risingVenue.check_in_velocity} check-ins an hour and climbing. The vibe dey increase.`,
      });
    }

    // Card 4: Scout activity
    const totalScouts = venues.reduce((s, v) => s + v.scout_count, 0);
    cards.push({
      icon: 'eye-outline',
      headline: `${totalScouts} scouts out`,
      subtext: `${totalScouts} scouts reading ${venues.length} spots across ${cityName} tonight.`,
    });

    return cards;
  }, [venues, city, isWeekend, cityEnergy]);

  // Auto-rotate every 5 seconds with crossfade
  useEffect(() => {
    if (insights.length <= 1) return;

    const interval = setInterval(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setActiveIndex((prev) => (prev + 1) % insights.length);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [insights.length]);

  // Reset index when insights change
  useEffect(() => {
    setActiveIndex(0);
    fadeAnim.setValue(1);
  }, [insights.length]);

  if (!insights.length) return null;

  const current = insights[activeIndex] || insights[0];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={edType.kicker}>Viibe intel</Text>
        <View style={styles.dotsRow}>
          {insights.map((_, i) => (
            <View key={i} style={[styles.dot, i === activeIndex && styles.dotOn]} />
          ))}
        </View>
      </View>

      {/* Card content with crossfade */}
      <Animated.View style={[styles.cardContent, { opacity: fadeAnim }]}>
        <View style={styles.icon}>
          <Ionicons name={current.icon as any} size={18} color={ed.inkSoft} />
        </View>
        <View style={styles.cardTextWrap}>
          <Text style={styles.cardHeadline} numberOfLines={2}>
            {current.headline}
          </Text>
          <Text style={styles.cardSubtext} numberOfLines={3}>
            {current.subtext}
          </Text>
        </View>
      </Animated.View>

      {/* Stats strip */}
      <View style={styles.statsStrip}>
        <Text style={styles.stat}><Text style={styles.statValue}>{cityEnergy.active}</Text> active</Text>
        <Text style={styles.stat}><Text style={styles.statValue}>{cityEnergy.hot}</Text> hot spots</Text>
        <Text style={styles.stat}>
          <Text style={[styles.statValue, { color: energyColor(energyStateFor(cityEnergy.avg)) }]}>{cityEnergy.avg}</Text> avg Viibe
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    padding: 16,
    borderWidth: 1,
    borderColor: ed.line,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dotsRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: ed.lineStrong },
  dotOn: { width: 16, backgroundColor: ed.ink },
  cardContent: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 72 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  cardTextWrap: { flex: 1 },
  cardHeadline: { ...edType.title, fontSize: 18, lineHeight: 22, marginBottom: 4 },
  cardSubtext: { ...edType.body, fontSize: 14, lineHeight: 20 },
  statsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: ed.line,
    paddingTop: 12,
    marginTop: 12,
  },
  stat: { fontSize: 13, color: ed.inkFaint },
  statValue: { fontSize: 15, fontWeight: '700', color: ed.ink },
});
