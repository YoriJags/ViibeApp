/**
 * CrewActivity: who in the crew is out tonight, and where (G8, Editorial Night).
 * The one bold thing on the Crew tab. Members who are out lead with a green dot
 * and the venue name. Tapping the card scrolls to the crew radar.
 */
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AvatarDisplay from './AvatarDisplay';
import { ed, edType, edRadius } from '../theme/editorial';

interface CrewMember {
  user_id: string;
  username: string;
  scout_status: string;
  checked_in?: boolean;
  venue_name?: string;
  avatar_config?: {
    emoji: string;
    bgColor: string;
    accentColor: string;
  } | null;
}

interface CrewActivityProps {
  crewName: string;
  members: CrewMember[];
  onPress: () => void;
}

function MemberRow({ member }: { member: CrewMember }) {
  return (
    <View style={s.memberRow}>
      <AvatarDisplay
        config={member.avatar_config || null}
        username={member.username}
        size={32}
        showBorder={member.checked_in}
        borderColor={ed.success}
      />
      <Text style={[s.memberName, !member.checked_in && { color: ed.inkFaint }]} numberOfLines={1}>
        {member.username}
      </Text>
      {member.checked_in ? (
        <View style={s.statusRow}>
          <View style={s.liveDot} />
          <Text style={s.statusActive} numberOfLines={1}>{member.venue_name}</Text>
        </View>
      ) : (
        <Text style={s.statusOffline}>Not out yet</Text>
      )}
    </View>
  );
}

export default function CrewActivity({ crewName, members, onPress }: CrewActivityProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, []);

  // Who is out first, then everyone else.
  const sorted = [...members].sort((a, b) => Number(!!b.checked_in) - Number(!!a.checked_in));
  const activeCount = members.filter((m) => m.checked_in).length;

  return (
    <Animated.View style={[s.container, { opacity: fadeAnim }]}>
      {/* haptic: none (scrolls to the radar) */}
      <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.85}
        accessibilityRole="button" accessibilityLabel={`${activeCount} of ${members.length} out tonight. Show on the crew radar`}>
        <View style={s.header}>
          <Text style={s.count}>
            {activeCount}<Text style={s.countOf}> of {members.length} out tonight</Text>
          </Text>
          <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
        </View>

        <View style={s.memberList}>
          {sorted.slice(0, 4).map((member) => (
            <MemberRow key={member.user_id} member={member} />
          ))}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  container: { marginTop: 8 },
  card: {
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    borderWidth: 1,
    borderColor: ed.line,
    padding: 16,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  count: { ...edType.headline },
  countOf: { fontSize: 15, fontWeight: '500', color: ed.inkSoft },
  memberList: { gap: 2 },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, gap: 12 },
  memberName: { fontSize: 15, fontWeight: '600', color: ed.ink, flex: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 170 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: ed.success },
  statusActive: { fontSize: 13, fontWeight: '600', color: ed.ink, flexShrink: 1 },
  statusOffline: { fontSize: 13, color: ed.inkFaint },
});
