/**
 * HeatMapCard — City venue heat intensity overview.
 *
 * Shows Lagos neighborhoods ranked by live vibe heat.
 * Color-coded grid: dead → electric. Each cell = one area.
 * Expand button opens fullscreen city heat map with more detail.
 */
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, ScrollView,
  TouchableOpacity, Modal, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ENERGY_COLORS, ENERGY_LABELS, ENERGY_ORDER, energyStateFor } from '../theme/energy';
import { ed, edType, edRadius } from '../theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface AreaHeat {
  area: string;
  venue_count: number;
  avg_heat: number;
  bolt_total_1h: number;
  top_venue: string;
}

// The demo city's own areas and venues (src/data/demoData.ts), hottest first,
// so the heat map tells the same story as the venue list.
const DEMO_AREAS: AreaHeat[] = [
  { area: 'Lagos Island',    venue_count: 1, avg_heat: 96, bolt_total_1h: 31, top_venue: 'Detty December Block Party' },
  { area: 'Oniru',           venue_count: 1, avg_heat: 84, bolt_total_1h: 22, top_venue: 'Night Shift Rave' },
  { area: 'Victoria Island', venue_count: 6, avg_heat: 81, bolt_total_1h: 67, top_venue: 'Escape Nightclub' },
  { area: 'Lekki',           venue_count: 2, avg_heat: 81, bolt_total_1h: 43, top_venue: 'House 70' },
  { area: 'Ikeja',           venue_count: 1, avg_heat: 58, bolt_total_1h: 9,  top_venue: 'Cova Lounge' },
];

// The shared energy ladder (src/theme/energy.ts): an area reads the same word
// and colour here as a venue with that score does everywhere else. Peak is gold.
function heatColor(heat: number): string {
  return ENERGY_COLORS[energyStateFor(heat)];
}

function heatLabel(heat: number): string {
  const l = ENERGY_LABELS[energyStateFor(heat)];
  return l.charAt(0) + l.slice(1).toLowerCase();
}

const HEAT_LEGEND = ENERGY_ORDER.map((s) => ({ label: ENERGY_LABELS[s].charAt(0) + ENERGY_LABELS[s].slice(1).toLowerCase(), color: ENERGY_COLORS[s] }));

interface Props {
  city?: string;
  isDemoMode?: boolean;
}

// ── Shared area row ────────────────────────────────────────────────────────────
function AreaRow({ area, index, fullscreen = false }: { area: AreaHeat; index: number; fullscreen?: boolean }) {
  const color = heatColor(area.avg_heat);
  return (
    <View style={[styles.areaRow, fullscreen && fs.areaRow]}>
      <View style={styles.areaRank}>
        <Text style={[styles.rankNum, { color: index < 3 ? ed.ink : ed.inkFaint }]}>{index + 1}</Text>
      </View>
      <View style={styles.areaInfo}>
        <View style={styles.areaTopRow}>
          <Text style={[styles.areaName, fullscreen && fs.areaName]} numberOfLines={1}>{area.area}</Text>
          <Text style={[styles.heatBadge, { color }]}>{heatLabel(area.avg_heat)}</Text>
        </View>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${area.avg_heat}%` as any, backgroundColor: color }]} />
        </View>
        {fullscreen ? (
          <View style={fs.metaRow}>
            <Text style={styles.areaMeta}>{area.venue_count} {area.venue_count === 1 ? 'venue' : 'venues'} · {area.bolt_total_1h} bolts/hr</Text>
            <Text style={fs.topVenue}>Top: {area.top_venue}</Text>
          </View>
        ) : (
          <Text style={styles.areaMeta}>{area.venue_count} {area.venue_count === 1 ? 'venue' : 'venues'} · {area.bolt_total_1h} bolts/hr</Text>
        )}
      </View>
      {fullscreen && (
        <Text style={[fs.heatScore, { color }]}>{area.avg_heat}</Text>
      )}
    </View>
  );
}

export default function HeatMapCard({ city = 'lagos', isDemoMode }: Props) {
  const [areas, setAreas] = useState<AreaHeat[]>([]);
  const [loading, setLoading] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (isDemoMode) { setAreas(DEMO_AREAS); setLoading(false); return; }
    fetch(`${API_URL}/api/heat-map/${city}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.areas) setAreas(d.areas); setLoading(false); })
      .catch(() => setLoading(false));
  }, [city, isDemoMode]);

  if (loading) return (
    <View style={styles.loadingCard}>
      <ActivityIndicator size="small" color={ed.inkFaint} />
      <Text style={styles.loadingText}>Reading the city...</Text>
    </View>
  );

  if (!areas.length) return null;

  const topArea = areas[0];

  return (
    <>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.headerCity}>{city.charAt(0).toUpperCase() + city.slice(1)}</Text>
            <TouchableOpacity
              style={styles.expandBtn}
              // haptic: none (opens a sheet). Existing call kept for the helper pass.
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setFullscreen(true); }}
              accessibilityRole="button"
              accessibilityLabel="Open the city heat map full screen"
            >
              <Ionicons name="expand-outline" size={18} color={ed.inkSoft} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Hottest zone callout */}
        <View style={styles.hotZone}>
          <Ionicons name="flame-outline" size={18} color={heatColor(topArea.avg_heat)} />
          <View style={{ flex: 1 }}>
            <Text style={styles.hotZoneArea}>{topArea.area}</Text>
            <Text style={styles.hotZoneVenue}>{topArea.top_venue} · {topArea.bolt_total_1h} bolts/hr</Text>
          </View>
          <Text style={[styles.hotZoneHeat, { color: heatColor(topArea.avg_heat) }]}>{topArea.avg_heat}</Text>
        </View>

        {/* Area grid */}
        <View style={styles.grid}>
          {areas.map((a, i) => <AreaRow key={a.area} area={a} index={i} />)}
        </View>
      </View>

      {/* 82% bottom-sheet modal */}
      <Modal visible={fullscreen} transparent animationType="slide" onRequestClose={() => setFullscreen(false)}>
        <View style={fs.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setFullscreen(false)} activeOpacity={1} />
          <View style={fs.sheet}>
            {/* Handle */}
            <View style={fs.handle} />
            {/* FS Header */}
            <View style={fs.header}>
              <View style={styles.headerLeft}>
                <Text style={fs.title}>City heat</Text>
                <Text style={fs.cityChip}>{city.charAt(0).toUpperCase() + city.slice(1)}</Text>
              </View>
              <TouchableOpacity style={fs.closeBtn} onPress={() => setFullscreen(false)} accessibilityRole="button" accessibilityLabel="Close">
                <Ionicons name="close" size={22} color={ed.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={fs.content} showsVerticalScrollIndicator={false}>
              {/* Top area hero */}
              <View style={fs.heroCard}>
                <Ionicons name="flame-outline" size={22} color={heatColor(topArea.avg_heat)} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={fs.heroLabel}>Hottest area right now</Text>
                  <Text style={fs.heroArea}>{topArea.area}</Text>
                  <Text style={fs.heroMeta}>{topArea.top_venue} · {topArea.bolt_total_1h} bolts/hr · {topArea.venue_count} {topArea.venue_count === 1 ? 'venue' : 'venues'}</Text>
                </View>
                <Text style={[fs.heroScore, { color: heatColor(topArea.avg_heat) }]}>{topArea.avg_heat}</Text>
              </View>

              {/* Full area list */}
              <View style={fs.areaList}>
                {areas.map((a, i) => <AreaRow key={a.area} area={a} index={i} fullscreen />)}
              </View>

              {/* Legend */}
              <View style={fs.legend}>
                {HEAT_LEGEND.map(l => (
                  <View key={l.label} style={fs.legendItem}>
                    <View style={[fs.legendDot, { backgroundColor: l.color }]} />
                    <Text style={[fs.legendLabel, { color: l.color }]}>{l.label}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: ed.surface, borderRadius: edRadius.md, padding: 16, marginHorizontal: 16, marginTop: 0 },
  loadingCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 0, padding: 16, backgroundColor: ed.surface, borderRadius: edRadius.md,
  },
  loadingText: { color: ed.inkSoft, fontSize: 13 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerCity: { fontSize: 13, color: ed.inkSoft, fontWeight: '600' },
  expandBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  hotZone: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: edRadius.md, backgroundColor: ed.raised, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16,
  },
  hotZoneArea: { fontSize: 15, fontWeight: '700', color: ed.ink },
  hotZoneVenue: { fontSize: 12, color: ed.inkSoft, marginTop: 2 },
  hotZoneHeat: { fontSize: 28, fontWeight: '700', lineHeight: 32 },
  grid: { gap: 12 },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  areaRank: { width: 18, alignItems: 'center' },
  rankNum: { fontSize: 13, fontWeight: '700' },
  areaInfo: { flex: 1, gap: 4 },
  areaTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  areaName: { fontSize: 15, fontWeight: '600', color: ed.ink, flex: 1 },
  heatBadge: { fontSize: 12, fontWeight: '700' },
  barTrack: { height: 4, backgroundColor: ed.raised, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2 },
  areaMeta: { fontSize: 12, color: ed.inkFaint },
});

const SCREEN_H = Dimensions.get('window').height;

const fs = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { height: SCREEN_H * 0.82, backgroundColor: ed.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  handle: { width: 40, height: 4, backgroundColor: ed.lineStrong, borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  container: { flex: 1, backgroundColor: ed.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: ed.line,
  },
  title: { ...edType.title },
  cityChip: { fontSize: 13, color: ed.inkSoft, fontWeight: '600' },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  content: { paddingBottom: 40 },
  heroCard: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 16, borderRadius: edRadius.md, backgroundColor: ed.surface, padding: 16 },
  heroLabel: { ...edType.kicker },
  heroArea: { ...edType.title },
  heroMeta: { fontSize: 12, color: ed.inkSoft },
  heroScore: { fontSize: 44, fontWeight: '700', lineHeight: 46 },
  areaList: { marginHorizontal: 20, gap: 16 },
  areaRow: { paddingVertical: 4 },
  areaName: { fontSize: 15, fontWeight: '600' },
  heatScore: { fontSize: 20, fontWeight: '700', width: 44, textAlign: 'right' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topVenue: { fontSize: 12, color: ed.inkSoft },
  legend: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center',
    marginHorizontal: 16, marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: ed.line,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 12, fontWeight: '600' },
});
