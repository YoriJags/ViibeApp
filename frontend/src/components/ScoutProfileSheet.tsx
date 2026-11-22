/**
 * A scout's profile as a bottom sheet: tier, clout, how much they read.
 *
 * Where someone has been (the last 24 hours of venues) is shown only when the
 * scout is looking at their own profile. The server enforces the same rule
 * (routes/leaderboard.py get_scout_profile), and the demo follows it too.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ed, edType, edRadius } from '../theme/editorial';
import { energyColor } from '../theme/energy';
import { useVibeStore } from '../store/vibeStore';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export interface ScoutRef { user_id?: string; username: string; clout_points?: number; tier?: string }

interface Profile {
  user: { id: string; username: string; clout_points: number; tier: string; total_ratings?: number };
  stats: { checks_24h: number; checks_7d: number; unique_venues_7d: number };
  activity_heatmap: { venue_id: string; venue_name: string; venue_area: string; vibe_score: number; energy: string; time_ago: string }[];
}

export default function ScoutProfileSheet({ scout, onClose }: { scout: ScoutRef | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const isDemoMode = useVibeStore((s) => s.isDemoMode);
  const me = useVibeStore((s) => s.user);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!scout) { setProfile(null); return; }
    setFailed(false);
    if (isDemoMode) {
      const { DEMO_SCOUT_PROFILE } = require('../data/demoData');
      setProfile({
        ...DEMO_SCOUT_PROFILE,
        user: { ...DEMO_SCOUT_PROFILE.user, id: scout.user_id || scout.username, username: scout.username,
          clout_points: scout.clout_points ?? DEMO_SCOUT_PROFILE.user.clout_points,
          tier: scout.tier || DEMO_SCOUT_PROFILE.user.tier },
      });
      return;
    }
    if (!scout.user_id) { setFailed(true); return; }
    setLoading(true);
    fetch(`${API_URL}/api/scout/${scout.user_id}/profile`, { headers: useVibeStore.getState().getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setProfile(d))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [scout, isDemoMode]);

  const isMe = !!profile && !!me && (profile.user.id === (me as any).id);
  const trail = isMe ? profile?.activity_heatmap ?? [] : [];

  return (
    <Modal visible={!!scout} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.scrim} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.handle} />
        {loading ? (
          <View style={styles.center}><ActivityIndicator color={ed.inkSoft} /></View>
        ) : failed || !profile ? (
          <View style={styles.center}>
            <Text style={edType.bodyStrong}>Couldn't load this scout</Text>
            <Text style={[edType.caption, { marginTop: 4 }]}>Check your connection and try again.</Text>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.head}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{profile.user.username.charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={edType.headline} numberOfLines={1}>{profile.user.username}</Text>
                <Text style={[edType.kicker, { color: ed.gold, marginTop: 2 }]}>{(profile.user.tier || 'scout').toUpperCase()} SCOUT</Text>
              </View>
            </View>

            <View style={styles.clout}>
              <Ionicons name="flash" size={20} color={ed.gold} />
              <Text style={[edType.caption, { color: ed.inkSoft, flex: 1 }]}>Total clout</Text>
              <Text style={styles.cloutNum}>{profile.user.clout_points.toLocaleString()}</Text>
            </View>

            <View style={styles.stats}>
              {[
                [profile.stats.checks_24h, 'Readings, 24h'],
                [profile.stats.checks_7d, 'Readings, 7 days'],
                [profile.stats.unique_venues_7d, 'Venues, 7 days'],
              ].map(([n, label]) => (
                <View key={String(label)} style={styles.stat}>
                  <Text style={styles.statNum}>{n}</Text>
                  <Text style={edType.caption}>{label}</Text>
                </View>
              ))}
            </View>

            {isMe ? (
              <>
                <Text style={[edType.kicker, { marginTop: 24, marginBottom: 8 }]}>WHERE YOU READ (ONLY YOU SEE THIS)</Text>
                {trail.length ? trail.slice(0, 5).map((a, i) => (
                  <View key={i} style={styles.trailRow}>
                    <View style={[styles.dot, { backgroundColor: energyColor(a.energy) }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={edType.bodyStrong}>{a.venue_name}</Text>
                      <Text style={edType.caption}>{a.venue_area}</Text>
                    </View>
                    <Text style={edType.caption}>{a.time_ago}</Text>
                  </View>
                )) : <Text style={edType.caption}>No readings in the last 24 hours.</Text>}
              </>
            ) : (
              <Text style={[edType.caption, { marginTop: 20 }]}>
                Where a scout has been stays private to them.
              </Text>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: ed.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10, maxHeight: '80%',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: ed.lineStrong, marginBottom: 16 },
  center: { alignItems: 'center', paddingVertical: 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: ed.pinkSoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 24, fontWeight: '700', color: ed.pink },
  clout: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, padding: 14,
    borderRadius: edRadius.md, backgroundColor: ed.goldSoft,
  },
  cloutNum: { fontSize: 24, fontWeight: '700', color: ed.gold },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  stat: { flex: 1, padding: 12, borderRadius: edRadius.md, backgroundColor: ed.raised },
  statNum: { fontSize: 22, fontWeight: '700', color: ed.ink },
  trailRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: ed.line },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
