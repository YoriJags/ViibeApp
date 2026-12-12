/**
 * RollingDeepBanner: crew group check-in card (G8, Editorial Night).
 *
 * Shown on the crew screen when a Rolling Deep session is active.
 * Lets non-initiating members confirm ("I'm in") and tracks the confirmed count.
 * When 2 or more confirm, the status reads "Rolling deep" and bonus clout is awarded.
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import haptic from '../utils/haptics';
import { useVibeStore } from '../store/vibeStore';
import { ed, edType, edRadius } from '../theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Session {
  crew_id:              string;
  crew_name:            string;
  venue_id:             string;
  venue_name:           string;
  initiator_id?:        string;
  initiator_username:   string;
  members_in:           string[];
  status:               'building' | 'rolling';
}

interface Props {
  crewId:         string;
  currentUserId:  string;
  isDemoMode?:    boolean;
  onVenuePress?:  (venueId: string) => void;
}

// The demo crew (DEMO_CREW): TundeWave wants the crew at Quilox, where VibeDemo
// already is. The venue is a demoData venue, so the link opens like live.
const DEMO_SESSION: Session = {
  crew_id: 'demo_crew_001', crew_name: 'Lagos Night Owls',
  venue_id: 'demo_venue_quilox', venue_name: 'Quilox Nightclub',
  initiator_id: 'demo_user_003', initiator_username: 'TundeWave',
  members_in: ['demo_user_003'],
  status: 'building',
};

export default function RollingDeepBanner({ crewId, currentUserId, isDemoMode, onVenuePress }: Props) {
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);

  const [session, setSession]     = useState<Session | null>(null);
  const [joining, setJoining]     = useState(false);
  const [justRolled, setJustRolled] = useState(false);

  const fetchSession = useCallback(async () => {
    // Demo: keep the joined state across polls, like the server would.
    if (isDemoMode) { setSession(s => s ?? DEMO_SESSION); return; }
    try {
      const res = await fetch(`${API_URL}/api/crews/${crewId}/rolling-deep`);
      if (res.ok) {
        const data = await res.json();
        setSession(data.session ?? null);
      }
    } catch {}
  }, [crewId, isDemoMode]);

  useEffect(() => {
    fetchSession();
    const t = setInterval(fetchSession, 15_000); // poll every 15s
    return () => clearInterval(t);
  }, [fetchSession]);

  const handleJoin = async () => {
    if (joining || !session) return;
    haptic.toggle();
    setJoining(true);

    if (isDemoMode) {
      const updated = {
        ...session,
        members_in: [...session.members_in, currentUserId],
        status: (session.members_in.length + 1 >= 2 ? 'rolling' : 'building') as 'building' | 'rolling',
      };
      setSession(updated);
      if (updated.status === 'rolling') { setJustRolled(true); haptic.success(); }
      setJoining(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/crews/${crewId}/rolling-deep/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'rolling') { setJustRolled(true); haptic.success(); }
        await fetchSession();
      }
    } catch {}
    setJoining(false);
  };

  if (!session) return null;

  const isIn       = session.members_in.includes(currentUserId);
  const isRolling  = session.status === 'rolling';
  const count      = session.members_in.length;
  // Compare ids, never a username with an id.
  const isInitiator = !!session.initiator_id && session.initiator_id === currentUserId;
  const canOpen = !!session.venue_id && session.venue_id !== 'demo_venue';

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={edType.kicker}>Rolling deep</Text>
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, { backgroundColor: isRolling ? ed.success : ed.inkFaint }]} />
          <Text style={[styles.statusText, isRolling && { color: ed.success }]}>
            {isRolling ? 'Rolling' : 'Building'}
          </Text>
        </View>
      </View>

      {/* haptic: none (navigation) */}
      <TouchableOpacity
        onPress={() => canOpen && onVenuePress?.(session.venue_id)}
        activeOpacity={canOpen ? 0.8 : 1}
        style={styles.venueRow}
        accessibilityRole="link"
        accessibilityLabel={`Open ${session.venue_name}`}
      >
        <Ionicons name="location-outline" size={18} color={ed.inkSoft} />
        <Text style={styles.venueName} numberOfLines={1}>{session.venue_name}</Text>
        <Ionicons name="chevron-forward" size={16} color={ed.inkFaint} />
      </TouchableOpacity>

      <Text style={edType.caption}>
        {count} {count === 1 ? 'member' : 'members'} confirmed
        {!isRolling && ` · ${Math.max(0, 2 - count)} more to roll`} · started by @{session.initiator_username}
      </Text>

      {!isIn && !isInitiator ? (
        // haptic: toggle, then success when the crew starts rolling
        <TouchableOpacity onPress={handleJoin} activeOpacity={0.85} style={styles.joinBtn}
          accessibilityRole="button" accessibilityLabel="I'm in, roll deep">
          {joining
            ? <ActivityIndicator size="small" color={ed.bg} />
            : <Text style={styles.joinBtnText}>I'm in, roll deep</Text>
          }
        </TouchableOpacity>
      ) : (
        <View style={styles.confirmedRow}>
          <Ionicons name="checkmark-circle" size={16} color={isRolling ? ed.success : ed.inkFaint} />
          <Text style={[styles.confirmedText, { color: isRolling ? ed.success : ed.inkSoft }]}>
            {isRolling ? "You're rolling. 10 clout on the way" : "You're in, waiting on the crew"}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    borderWidth: 1,
    borderColor: ed.line,
    padding: 16,
    gap: 8,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, height: 26, borderRadius: edRadius.pill, backgroundColor: ed.raised,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },
  venueRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  venueName: { flex: 1, ...edType.title },
  joinBtn: {
    height: 48, borderRadius: edRadius.pill, backgroundColor: ed.ink, marginTop: 4,
    alignItems: 'center', justifyContent: 'center',
  },
  joinBtnText: { fontSize: 15, fontWeight: '700', color: ed.bg },
  confirmedRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, minHeight: 32 },
  confirmedText: { fontSize: 13, fontWeight: '600' },
});
