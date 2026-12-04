/**
 * The Viibe Exchange: the city's rooms ranked by their reading (G8, Editorial
 * Night, mockup d1_tonight).
 *
 *  - A quiet ticker of the top rooms
 *  - A header: "The Viibe Exchange", the city's number and its move tonight
 *  - Ranked rows: rank, scene tile, name, "Area · Scene", score in its energy
 *    colour and the change since the board opened
 *  - A full-screen board with the heating / stable / cooling counts
 *
 * Scores drift every few seconds in the demo only, so the preview feels alive.
 * Live rows show the score the scouts produced and nothing invented: no drift,
 * no change figure.
 */
import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Animated, Easing, Modal, StatusBar, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ENERGY_LABELS, energyColor, energyStateFor, asEnergyState } from '../theme/energy';
import { ed, edType, edRadius, edScene } from '../theme/editorial';
import { useVibeStore } from '../store/vibeStore';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VibeMarketVenue {
  id: string;
  name: string;
  area: string;
  current_vibe_score: number;
  vibe_velocity: 'heating_up' | 'cooling_down' | 'stable';
  energy_level?: string;
  signal_count: number;   // readings behind the row, not a claim about the room
  is_featured?: boolean;
  venue_type?: string;    // club, lounge, rave...: the scene tile and label
}

interface Props {
  venues: VibeMarketVenue[];
  cityName: string;
  cityScore?: number;
  cityLabel?: string;
  onVenuePress: (id: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const scoreColor = (score: number) => energyColor(energyStateFor(score));
const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function liveTime(): string {
  return new Date().toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
}

// Clamp between 10 and 100
function clamp(v: number) { return Math.max(10, Math.min(100, v)); }

function Move({ change, size = 12 }: { change: number | null; size?: number }) {
  if (change === null) return null;
  if (change === 0) return <Text style={[mv.text, { fontSize: size, color: ed.inkFaint }]}>0</Text>;
  const up = change > 0;
  return (
    <View style={mv.row}>
      <Ionicons name={up ? 'chevron-up' : 'chevron-down'} size={size} color={up ? ed.success : ed.danger} />
      <Text style={[mv.text, { fontSize: size, color: up ? ed.success : ed.danger }]}>{Math.abs(change)}</Text>
    </View>
  );
}

const mv = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  text: { fontWeight: '700' },
});

// ─── Ticker Tape ──────────────────────────────────────────────────────────────

function TickerTape({ items }: { items: Array<{ name: string; score: number; change: number | null }> }) {
  const scrollX = useRef(new Animated.Value(0)).current;
  const contentWidth = useRef(0);

  useEffect(() => {
    if (contentWidth.current === 0) return;
    Animated.loop(
      Animated.timing(scrollX, {
        toValue: -contentWidth.current / 2,
        duration: contentWidth.current * 28,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [contentWidth.current]);

  // Duplicate for a seamless loop
  const doubled = [...items, ...items];

  return (
    <View style={tickSt.wrap}>
      <Animated.View
        style={{ flexDirection: 'row', transform: [{ translateX: scrollX }] }}
        onLayout={e => { contentWidth.current = e.nativeEvent.layout.width; }}
      >
        {doubled.map((item, i) => (
          <View key={i} style={tickSt.item}>
            <Text style={tickSt.name} numberOfLines={1}>{item.name}</Text>
            <Text style={[tickSt.score, { color: scoreColor(item.score) }]}>{item.score}</Text>
            <Move change={item.change} size={11} />
            <View style={tickSt.dot} />
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const tickSt = StyleSheet.create({
  wrap: { height: 32, overflow: 'hidden', borderTopWidth: 1, borderBottomWidth: 1, borderColor: ed.line, marginBottom: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 30 },
  name: { fontSize: 12, fontWeight: '500', color: ed.inkSoft },
  score: { fontSize: 12, fontWeight: '700' },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: ed.lineStrong, marginLeft: 4 },
});

// ─── Flash Animation ──────────────────────────────────────────────────────────

function useFlashColor(current: number, prev: number) {
  const flash = useRef(new Animated.Value(0)).current;
  const isUp = current > prev;

  useEffect(() => {
    if (current === prev) return;
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 800, useNativeDriver: false }).start();
  }, [current]);

  return flash.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(0,0,0,0)', isUp ? 'rgba(123,216,143,0.05)' : 'rgba(255,122,107,0.05)'],
  });
}

// ─── Venue Row ────────────────────────────────────────────────────────────────

function VenueRow({
  venue, rank, delay, onPress, big = false, liveScore, change,
}: {
  venue: VibeMarketVenue; rank: number; delay: number; onPress: () => void;
  big?: boolean; liveScore: number; change: number | null;
}) {
  const prevScore = useRef(liveScore);
  const slideAnim = useRef(new Animated.Value(big ? 0 : 16)).current;
  const fadeAnim  = useRef(new Animated.Value(big ? 1 : 0)).current;
  const flashBg   = useFlashColor(liveScore, prevScore.current);

  useEffect(() => { prevScore.current = liveScore; }, [liveScore]);

  const scene = venue.venue_type ? edScene[venue.venue_type] : undefined;
  const state = energyStateFor(liveScore);

  useEffect(() => {
    if (big) return;
    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 0, duration: 320, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 280, useNativeDriver: true }),
      ]).start();
    }, delay);
    return () => clearTimeout(t);
  }, []);

  return (
    <Animated.View style={{ transform: [{ translateX: slideAnim }], opacity: fadeAnim }}>
      <Animated.View style={{ backgroundColor: flashBg }}>
        {/* haptic: none (navigation to the venue) */}
        <TouchableOpacity
          style={rowSt.row}
          onPress={onPress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Number ${rank + 1}, ${venue.name}, ${venue.area}, ${Math.round(liveScore)}, ${sentence(ENERGY_LABELS[state])}`}
        >
          <Text style={rowSt.rank}>{rank + 1}</Text>

          <View style={rowSt.tile}>
            <Ionicons name={(scene?.icon || 'location-outline') as any} size={20} color={ed.inkSoft} />
          </View>

          <View style={rowSt.nameCol}>
            <Text style={rowSt.name} numberOfLines={2}>{venue.name}</Text>
            <Text style={rowSt.area} numberOfLines={1}>
              {venue.area}{scene ? ` · ${scene.label}` : ''}
            </Text>
            {venue.is_featured && <Text style={rowSt.featured}>Spotlight</Text>}
          </View>

          <View style={rowSt.priceCol}>
            <Text style={[rowSt.price, { color: scoreColor(liveScore) }, big && { fontSize: 28 }]}>
              {Math.round(liveScore)}
            </Text>
            <Move change={change} />
          </View>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const rowSt = StyleSheet.create({
  row:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 14, minHeight: 72 },
  rank:   { fontSize: 20, fontWeight: '700', color: ed.ink, width: 24 },
  tile:   { width: 48, height: 48, borderRadius: edRadius.sm, backgroundColor: ed.raised, borderWidth: 1, borderColor: ed.line, alignItems: 'center', justifyContent: 'center' },
  nameCol:{ flex: 1, minWidth: 0 },
  name:   { ...edType.bodyStrong, fontSize: 16 },
  area:   { ...edType.caption, fontSize: 13, color: ed.inkFaint, marginTop: 2 },
  featured: { fontSize: 11, fontWeight: '700', color: ed.gold, marginTop: 3 },
  priceCol: { alignItems: 'flex-end', gap: 2, minWidth: 44 },
  price:  { fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
});

// ─── Index Header ─────────────────────────────────────────────────────────────

function IndexHeader({
  cityName, cityScore, cityLabel, venueCount, onExpand, showExpand = false, indexChange,
}: {
  cityName: string; cityScore: number; cityLabel: string; venueCount: number;
  onExpand?: () => void; showExpand?: boolean; indexChange: string | null;
}) {
  const [time, setTime] = useState(liveTime());
  const isPositive = !indexChange?.startsWith('-');
  const state = asEnergyState(cityLabel);

  const nowDay  = new Date().getDay();
  const nowHour = new Date().getHours();
  const isWeekend = (nowDay === 5 && nowHour >= 18) || nowDay === 6;
  const weekendTag = nowDay === 5 ? 'Friday night' : 'Weekend';

  useEffect(() => {
    const i = setInterval(() => setTime(liveTime()), 30000);
    return () => clearInterval(i);
  }, []);

  return (
    <View style={idxSt.card}>
      <View style={idxSt.topRow}>
        <Text style={idxSt.title}>The Viibe Exchange</Text>
        {showExpand && onExpand && (
          // haptic: none (opens a view)
          <TouchableOpacity style={idxSt.expandBtn} onPress={onExpand}
            accessibilityRole="button" accessibilityLabel="Open the full board">
            <Ionicons name="expand-outline" size={18} color={ed.inkSoft} />
          </TouchableOpacity>
        )}
      </View>
      <Text style={idxSt.meta}>
        {cityName}{' '}
        <Text style={{ color: energyColor(state), fontWeight: '700' }}>{cityScore}</Text>
        {indexChange ? (
          <Text style={{ color: isPositive ? ed.success : ed.danger }}>
            {` · ${isPositive ? 'up' : 'down'} ${indexChange.replace(/^[-+]/, '')} tonight`}
          </Text>
        ) : null}
      </Text>
      <Text style={idxSt.sub}>
        {venueCount} {venueCount === 1 ? 'room' : 'rooms'} read · {time}{isWeekend ? ` · ${weekendTag}` : ''}
      </Text>
    </View>
  );
}

const idxSt = StyleSheet.create({
  card: { paddingHorizontal: 20, paddingBottom: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { ...edType.title, fontSize: 22, flexShrink: 1 },
  expandBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  meta: { ...edType.body, fontSize: 14, marginTop: 2 },
  sub: { ...edType.caption, marginTop: 2 },
});

// ─── Main Export ──────────────────────────────────────────────────────────────

export default function VibeMarket({ venues, cityName, cityScore, cityLabel = 'QUIET', onVenuePress }: Props) {
  const [fullscreen, setFullscreen] = useState(false);
  const insets = useSafeAreaInsets();
  const isDemoMode = useVibeStore(s => s.isDemoMode);

  const [liveScores, setLiveScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(venues.map(v => [v.id, v.current_vibe_score]))
  );
  const [openScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(venues.map(v => [v.id, v.current_vibe_score]))
  );

  // Live mode shows exactly what the scouts read, refreshed with the screen.
  useEffect(() => {
    if (isDemoMode) return;
    setLiveScores(Object.fromEntries(venues.map(v => [v.id, v.current_vibe_score])));
  }, [venues, isDemoMode]);

  // The demo drifts scores a little every 4s so the preview feels alive.
  useEffect(() => {
    if (!isDemoMode || venues.length === 0) return;
    const interval = setInterval(() => {
      setLiveScores(prev => {
        const next = { ...prev };
        venues.forEach(v => {
          const velocity = v.vibe_velocity;
          const bias = velocity === 'heating_up' ? 1.2 : velocity === 'cooling_down' ? -1.2 : 0;
          const drift = (Math.random() * 4 - 2) + bias;
          // Held within 3 points of the demo's own score, so the board never
          // tells a different story from the venue page or Pulse Drop.
          const open = v.current_vibe_score;
          const moved = Math.round((prev[v.id] ?? open) + drift);
          next[v.id] = clamp(Math.max(open - 3, Math.min(open + 3, moved)));
        });
        return next;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [venues, isDemoMode]);

  if (!venues || venues.length === 0) return null;

  const scoreOf = (v: VibeMarketVenue) => liveScores[v.id] ?? v.current_vibe_score;

  const sorted = [...venues].sort((a, b) => {
    if (a.is_featured && !b.is_featured) return -1;
    if (!a.is_featured && b.is_featured) return 1;
    return scoreOf(b) - scoreOf(a);
  });

  // One number for the city on any screen: the city's reading when the caller
  // has it, otherwise the average of the top five rooms.
  const topFive = Math.round(
    sorted.slice(0, 5).reduce((s, v) => s + scoreOf(v), 0) / Math.min(5, sorted.length)
  );
  const liveCityScore = cityScore && cityScore > 0 ? cityScore : topFive;

  // Nothing measures the city's change over the night yet, so live mode shows
  // no figure. The demo previews one, matched to the city's state.
  const cityState = asEnergyState(cityLabel);
  const indexChange = !isDemoMode ? null :
    cityState === 'peak' ? '+12.4%' :
    cityState === 'lit'  ? '+6.8%'  :
    cityState === 'charged' || cityState === 'warming' ? '+2.1%' : '-3.4%';

  // Points moved since the board opened. Demo only: live has no history yet.
  const getChange = (v: VibeMarketVenue): number | null => {
    if (!isDemoMode) return null;
    return scoreOf(v) - (openScores[v.id] ?? v.current_vibe_score);
  };

  const tickerItems = sorted.slice(0, 8).map(v => ({ name: v.name, score: scoreOf(v), change: getChange(v) }));

  return (
    <>
      <View style={styles.container}>
        <TickerTape items={tickerItems} />
        <IndexHeader
          cityName={cityName}
          cityScore={liveCityScore}
          cityLabel={cityLabel}
          venueCount={venues.length}
          showExpand
          onExpand={() => setFullscreen(true)}
          indexChange={indexChange}
        />
        <View>
          {sorted.map((venue, i) => (
            <VenueRow
              key={venue.id}
              venue={venue}
              rank={i}
              delay={i * 60}
              liveScore={scoreOf(venue)}
              change={getChange(venue)}
              onPress={() => onVenuePress(venue.id)}
            />
          ))}
          <Text style={styles.footerText}>Rankings reset at 6am.</Text>
        </View>
      </View>

      {/* Full-screen board */}
      <Modal visible={fullscreen} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setFullscreen(false)}>
        <View style={[fs.container, { paddingTop: insets.top }]}>
          <StatusBar barStyle="light-content" />
          <View style={{ flex: 1 }}>
            <View style={fs.header}>
              <View style={fs.headerLeft}>
                <Text style={fs.title}>The Viibe Exchange</Text>
                <Text style={fs.cityChip}>{cityName}</Text>
              </View>
              <TouchableOpacity style={fs.closeBtn} onPress={() => setFullscreen(false)}
                accessibilityRole="button" accessibilityLabel="Close the board">
                <Ionicons name="close" size={20} color={ed.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={fs.content} showsVerticalScrollIndicator={false}>
              <TickerTape items={tickerItems} />
              <IndexHeader
                cityName={cityName}
                cityScore={liveCityScore}
                cityLabel={cityLabel}
                venueCount={venues.length}
                indexChange={indexChange}
              />

              {/* Board stats */}
              <View style={fs.statsRow}>
                <View style={fs.statBlock}>
                  <Text style={fs.statValue}>{sorted.filter(v => v.vibe_velocity === 'heating_up').length}</Text>
                  <Text style={[fs.statLabel, { color: ed.success }]}>Heating</Text>
                </View>
                <View style={fs.statBlock}>
                  <Text style={fs.statValue}>{sorted.filter(v => v.vibe_velocity === 'stable').length}</Text>
                  <Text style={fs.statLabel}>Stable</Text>
                </View>
                <View style={fs.statBlock}>
                  <Text style={fs.statValue}>{sorted.filter(v => v.vibe_velocity === 'cooling_down').length}</Text>
                  <Text style={[fs.statLabel, { color: ed.danger }]}>Cooling</Text>
                </View>
                <View style={fs.statBlock}>
                  <Text style={fs.statValue}>{sorted.reduce((s, v) => s + v.signal_count, 0)}</Text>
                  <Text style={fs.statLabel}>Readings</Text>
                </View>
              </View>

              {sorted.map((venue, i) => (
                <VenueRow
                  key={venue.id}
                  venue={venue}
                  rank={i}
                  delay={0}
                  big
                  liveScore={scoreOf(venue)}
                  change={getChange(venue)}
                  onPress={() => { setFullscreen(false); onVenuePress(venue.id); }}
                />
              ))}

              <Text style={styles.footerText}>Rankings reset at 6am.</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  footerText: { ...edType.caption, paddingHorizontal: 20, paddingTop: 10 },
});

const fs = StyleSheet.create({
  container: { flex: 1, backgroundColor: ed.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  title: { ...edType.label, fontSize: 15 },
  cityChip: { ...edType.caption, color: ed.inkSoft, backgroundColor: ed.raised, borderRadius: edRadius.pill, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden' },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  content: { paddingTop: 8, paddingBottom: 32 },
  statsRow: { flexDirection: 'row', marginHorizontal: 20, marginVertical: 16, backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, paddingVertical: 14 },
  statBlock: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 22, fontWeight: '700', color: ed.ink },
  statLabel: { ...edType.caption, color: ed.inkSoft },
});
