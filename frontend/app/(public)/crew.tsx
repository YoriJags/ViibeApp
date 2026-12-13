/**
 * PUBLIC FLOOR - Crew (Viibez Crew)
 * First-class tab. G8 Editorial Night: flat surfaces, sentence case, the people first.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CrewNightCard } from '../../src/components/rhythm/Rhythm';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import haptic from '../../src/utils/haptics';
import { ed, edType, edRadius } from '../../src/theme/editorial';
import { useRouter } from 'expo-router';
import { useVibeStore } from '../../src/store/vibeStore';
import VoteCard from '../../src/components/VoteCard';
import AvatarDisplay from '../../src/components/AvatarDisplay';
import CrewRadarMap from '../../src/components/CrewRadarMap';
import CrewActivity from '../../src/components/CrewActivity';
import CrewBattle from '../../src/components/CrewBattle';
import ErrorBoundary from '../../src/components/ErrorBoundary';
import { OwnBatteryIndicator } from '../../src/components/BatteryIndicator';
import RollingDeepBanner from '../../src/components/RollingDeepBanner';

export default function CrewScreen() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const radarY = useRef(0);
  const user = useVibeStore(s => s.user);
  const crew = useVibeStore(s => s.crew);
  const isDemoMode = useVibeStore(s => s.isDemoMode);
  const activeVote = useVibeStore(s => s.activeVote);
  const lobbyVenues = useVibeStore(s => s.lobbyVenues);
  const fetchCrew = useVibeStore(s => s.fetchCrew);
  const createCrew = useVibeStore(s => s.createCrew);
  const joinCrew = useVibeStore(s => s.joinCrew);
  const leaveCrew = useVibeStore(s => s.leaveCrew);
  const startVote = useVibeStore(s => s.startVote);
  const castVote = useVibeStore(s => s.castVote);
  const fetchLobby = useVibeStore(s => s.fetchLobby);

  const [crewName, setCrewName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [showVotePicker, setShowVotePicker] = useState(false);
  const [selectedVenueIds, setSelectedVenueIds] = useState<string[]>([]);
  const [codeCopied, setCodeCopied] = useState(false);
  const [myNightPlan, setMyNightPlan] = useState<'out' | 'maybe' | 'skip' | null>(null);
  const [showCrewIntel, setShowCrewIntel] = useState(false);

  useEffect(() => {
    fetchCrew();
    fetchLobby();
  }, []);

  const handleCreate = async () => {
    if (crewName.length < 2) return;
    haptic.toggle();
    setLoading(true);
    try {
      await createCrew(crewName);
      setCrewName('');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
    setLoading(false);
  };

  const handleJoin = async () => {
    if (inviteCode.length < 6) return;
    haptic.toggle();
    setLoading(true);
    try {
      await joinCrew(inviteCode);
      setInviteCode('');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
    setLoading(false);
  };

  const handleLeave = () => {
    if (!crew) return;
    haptic.warn();
    Alert.alert(
      'Leave crew',
      crew.is_captain
        ? 'As captain, leaving will dissolve the Crew. Are you sure?'
        : 'Are you sure you want to leave?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => leaveCrew(crew.id) },
      ]
    );
  };

  const handleCopyCode = () => {
    if (!crew) return;
    haptic.success();
    Clipboard.setString(crew.invite_code);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const handleStartVote = async () => {
    if (!crew || selectedVenueIds.length < 2) return;
    haptic.toggle();
    setLoading(true);
    try {
      await startVote(crew.id, selectedVenueIds);
      setShowVotePicker(false);
      setSelectedVenueIds([]);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
    setLoading(false);
  };

  const handleCastVote = async (venueId: string) => {
    if (!crew || !activeVote) return;
    haptic.tap();
    try {
      await castVote(crew.id, activeVote.id, venueId);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const toggleVenueSelection = (venueId: string) => {
    haptic.select();
    setSelectedVenueIds(prev =>
      prev.includes(venueId)
        ? prev.filter(id => id !== venueId)
        : prev.length < 4 ? [...prev, venueId] : prev
    );
  };

  const liveMembers = crew?.member_details?.filter((m: any) => m.checked_in) ?? [];

  // No crew: create or join
  if (!crew) {
    return (
      <SafeAreaView style={s.container}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">

          <View style={s.header}>
            <Text style={edType.kicker}>Crew</Text>
            <OwnBatteryIndicator size="md" />
          </View>

          {/* The one bold thing: what a crew is for */}
          <Text style={[edType.hero, { marginTop: 8 }]}>Go out together.</Text>
          <Text style={[edType.body, { marginTop: 10 }]}>
            Vote on where to go, see where your people are tonight, and earn more clout when you roll deep.
          </Text>
          <View style={s.featureRow}>
            {[
              { icon: 'location-outline', label: 'Who is out' },
              { icon: 'hand-left-outline', label: 'Group votes' },
              { icon: 'flash-outline', label: 'Clout boost' },
            ].map(f => (
              <View key={f.label} style={s.feature}>
                <Ionicons name={f.icon as any} size={16} color={ed.inkSoft} />
                <Text style={s.featureText}>{f.label}</Text>
              </View>
            ))}
          </View>

          {/* Create */}
          <Text style={s.sectionTitle}>Start a crew</Text>
          <View style={s.inputWrap}>
            <Ionicons name="shield-outline" size={18} color={ed.inkFaint} />
            <TextInput
              style={s.input}
              placeholder="Crew name"
              placeholderTextColor={ed.inkFaint}
              value={crewName}
              onChangeText={(t) => setCrewName(t.slice(0, 20))}
              accessibilityLabel="Crew name, up to 20 characters"
            />
            <Text style={edType.caption}>{crewName.length}/20</Text>
          </View>
          {/* haptic: toggle (inside handleCreate) */}
          <TouchableOpacity
            style={[s.primary, crewName.length < 2 && s.primaryOff]}
            onPress={handleCreate}
            disabled={crewName.length < 2 || loading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Found crew"
          >
            <Text style={[s.primaryText, crewName.length < 2 && { color: ed.inkFaint }]}>
              {loading ? 'Creating' : 'Found crew'}
            </Text>
          </TouchableOpacity>

          {/* Join */}
          <Text style={s.sectionTitle}>Join with a code</Text>
          <View style={s.inputWrap}>
            <Ionicons name="key-outline" size={18} color={ed.inkFaint} />
            <TextInput
              style={[s.input, { letterSpacing: 4, fontWeight: '700' }]}
              placeholder="6-character code"
              placeholderTextColor={ed.inkFaint}
              value={inviteCode}
              onChangeText={(t) => setInviteCode(t.toUpperCase().slice(0, 6))}
              autoCapitalize="characters"
              maxLength={6}
              accessibilityLabel="Invite code"
            />
          </View>
          {/* haptic: toggle (inside handleJoin) */}
          <TouchableOpacity
            style={[s.ghost, inviteCode.length < 6 && { opacity: 0.45 }]}
            onPress={handleJoin}
            disabled={inviteCode.length < 6 || loading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Join crew"
          >
            <Text style={s.ghostText}>{loading ? 'Joining' : 'Join crew'}</Text>
            <Ionicons name="arrow-forward" size={16} color={ed.ink} />
          </TouchableOpacity>

          <View style={{ height: 120 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Has a crew: dashboard
  const checkedInCount = liveMembers.length;

  return (
    <SafeAreaView style={s.container}>
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header: crew name and leave */}
        <View style={s.header}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={edType.kicker}>Crew</Text>
            <Text style={[edType.headline, { marginTop: 4 }]} numberOfLines={1}>{crew.name}</Text>
            <Text style={[edType.caption, { marginTop: 2 }]}>
              {crew.members.length} {crew.members.length === 1 ? 'member' : 'members'}, room for {Math.max(0, 8 - crew.members.length)} more{checkedInCount > 0 ? ` · ${checkedInCount} out tonight` : ''}
            </Text>
          </View>
          {/* haptic: warn (inside handleLeave) */}
          <TouchableOpacity onPress={handleLeave} style={s.leaveBtn} accessibilityRole="button" accessibilityLabel="Leave crew">
            <Ionicons name="exit-outline" size={16} color={ed.inkSoft} />
            <Text style={s.leaveText}>Leave</Text>
          </TouchableOpacity>
        </View>

        {/* Crew pulse: who is out, and where. The one bold thing. */}
        <CrewActivity
          crewName={crew.name}
          members={(crew.member_details ?? []) as any[]}
          onPress={() => scrollRef.current?.scrollTo({ y: radarY.current, animated: true })}
        />

        {/* R4: last night as the crew lived it */}
        <ErrorBoundary label="Crew night">
          <CrewNightCard onVenue={(id) => router.push(`/venue/${id}` as any)} />
        </ErrorBoundary>

        {/* Crew battle: cross-venue tap-off */}
        <ErrorBoundary label="Crew Battle">
          <CrewBattle
            crewId={crew.id}
            crewName={crew.name}
            isCaptain={crew.is_captain ?? false}
            isDemoMode={isDemoMode}
          />
        </ErrorBoundary>

        {/* Rolling deep: group check-in */}
        <ErrorBoundary label="Rolling Deep">
          <RollingDeepBanner
            crewId={crew.id}
            currentUserId={user?.id ?? ''}
            isDemoMode={isDemoMode}
            onVenuePress={(id) => router.push(`/venue/${id}` as any)}
          />
        </ErrorBoundary>

        {/* Order: who is out first, then what we are doing, then who we are (G3). */}
        <View onLayout={(e) => { radarY.current = e.nativeEvent.layout.y; }}>
          <Text style={s.sectionTitle}>Crew radar</Text>
          <Text style={s.sectionSub}>Where your crew is right now</Text>
          <View style={s.radarWrap}>
            <ErrorBoundary label="Radar">
              <CrewRadarMap
                crewId={crew.id}
                crewSize={crew.members?.length || crew.member_details?.length || 1}
                height={260}
              />
            </ErrorBoundary>
          </View>
        </View>

        {/* Tonight's plans */}
        <Text style={s.sectionTitle}>Tonight's plans</Text>
        <View style={s.planRow}>
          {([
            { key: 'out',   label: "I'm out",    icon: 'checkmark-circle-outline' },
            { key: 'maybe', label: 'Maybe',      icon: 'help-circle-outline' },
            { key: 'skip',  label: 'Staying in', icon: 'close-circle-outline' },
          ] as const).map(opt => {
            const on = myNightPlan === opt.key;
            return (
              // haptic: select
              <TouchableOpacity
                key={opt.key}
                style={[s.planBtn, on && s.planBtnOn]}
                onPress={() => { haptic.select(); setMyNightPlan(opt.key); }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={opt.label}
              >
                <Ionicons name={opt.icon} size={16} color={on ? ed.bg : ed.inkSoft} />
                <Text style={[s.planText, on && { color: ed.bg }]}>{opt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {myNightPlan && (
          <Text style={[edType.caption, { marginTop: 10 }]}>
            {myNightPlan === 'out' ? "You're locked in." : myNightPlan === 'maybe' ? 'Keeping your options open.' : 'Sitting this one out.'}
          </Text>
        )}

        {/* Active vote */}
        {activeVote && user && (
          <>
            <Text style={s.sectionTitle}>Crew vote</Text>
            <VoteCard
              options={(activeVote.options ?? []) as any}
              totalVotes={activeVote.total_votes ?? 0}
              hasVoted={activeVote.has_voted || false}
              userId={user.id}
              onVote={handleCastVote}
              winner={(activeVote.status === 'completed' ? activeVote.winner : null) as any}
            />
          </>
        )}

        {/* Start a vote: captain only, no active vote */}
        {crew.is_captain && !activeVote && (
          <>
            <Text style={s.sectionTitle}>Crew vote</Text>
            {!showVotePicker ? (
              // haptic: none (opens the picker)
              <TouchableOpacity
                style={s.rowCard}
                onPress={() => setShowVotePicker(true)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Start a venue vote"
              >
                <Ionicons name="hand-left-outline" size={20} color={ed.inkSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={edType.bodyStrong}>Start a venue vote</Text>
                  <Text style={edType.caption}>Pick 2 to 4 places and let the crew decide</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
              </TouchableOpacity>
            ) : (
              <View>
                <Text style={[edType.caption, { marginBottom: 10 }]}>
                  Pick 2 to 4 venues ({selectedVenueIds.length} selected)
                </Text>
                <View style={s.group}>
                  {lobbyVenues.map((venue, i) => {
                    const selected = selectedVenueIds.includes(venue.id);
                    return (
                      // haptic: select (inside toggleVenueSelection)
                      <TouchableOpacity
                        key={venue.id}
                        style={[s.pickRow, i > 0 && s.rowLine]}
                        onPress={() => toggleVenueSelection(venue.id)}
                        activeOpacity={0.8}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={venue.name}
                      >
                        <Text style={[edType.bodyStrong, { flex: 1 }]}>{venue.name}</Text>
                        <Ionicons
                          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                          size={22}
                          color={selected ? ed.ink : ed.inkFaint}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {/* haptic: toggle (inside handleStartVote) */}
                <TouchableOpacity
                  style={[s.primary, { marginTop: 12 }, selectedVenueIds.length < 2 && s.primaryOff]}
                  onPress={handleStartVote}
                  disabled={selectedVenueIds.length < 2 || loading}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Launch vote"
                >
                  <Text style={[s.primaryText, selectedVenueIds.length < 2 && { color: ed.inkFaint }]}>
                    {loading ? 'Starting' : 'Launch vote'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* Members */}
        <Text style={s.sectionTitle}>Members</Text>
        <View style={s.group}>
          {(crew.member_details ?? []).map((member: any, i: number) => {
            const isLive = member.checked_in;
            const isCaptain = member.user_id === crew.captain_id;
            return (
              <View key={member.user_id} style={[s.memberRow, i > 0 && s.rowLine]}>
                <AvatarDisplay
                  config={member.avatar_config || null}
                  username={member.username}
                  size={40}
                  showBorder={isLive}
                  borderColor={ed.success}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={s.memberNameRow}>
                    <Text style={edType.bodyStrong} numberOfLines={1}>{member.username}</Text>
                    {isCaptain && (
                      <View style={s.captain}>
                        <Text style={s.captainText}>Captain</Text>
                      </View>
                    )}
                  </View>
                  {isLive && member.venue_name ? (
                    <View style={s.venueRow}>
                      <View style={s.liveDot} />
                      <Text style={s.memberVenue} numberOfLines={1}>{member.venue_name}</Text>
                    </View>
                  ) : (
                    <Text style={edType.caption}>Not out yet</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Invite code */}
        {/* haptic: success (inside handleCopyCode) */}
        <TouchableOpacity style={s.codeCard} onPress={handleCopyCode} activeOpacity={0.85}
          accessibilityRole="button" accessibilityLabel={`Invite code ${crew.invite_code}. Tap to copy`}>
          <Text style={edType.kicker}>Invite code</Text>
          <Text style={s.codeValue}>{crew.invite_code}</Text>
          <View style={s.codeCopyRow}>
            <Ionicons name={codeCopied ? 'checkmark-circle' : 'copy-outline'} size={14} color={codeCopied ? ed.success : ed.inkFaint} />
            <Text style={[edType.caption, codeCopied && { color: ed.success }]}>
              {codeCopied ? 'Copied' : 'Tap to copy and share with friends'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={{ height: 120 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: ed.bg },
  scroll: { paddingHorizontal: 16 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 12, paddingBottom: 8 },
  leaveBtn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.line },
  leaveText: { fontSize: 14, fontWeight: '600', color: ed.inkSoft },

  featureRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: edRadius.pill, backgroundColor: ed.raised },
  featureText: { fontSize: 13, fontWeight: '600', color: ed.inkSoft },

  sectionTitle: { ...edType.title, marginTop: 32, marginBottom: 12 },
  sectionSub: { ...edType.caption, marginTop: -8, marginBottom: 12 },

  inputWrap: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, marginBottom: 12 },
  input: { flex: 1, height: 52, fontSize: 16, color: ed.ink },

  primary: { height: 52, borderRadius: edRadius.pill, backgroundColor: ed.ink, alignItems: 'center', justifyContent: 'center' },
  primaryOff: { backgroundColor: ed.raised },
  primaryText: { fontSize: 16, fontWeight: '700', color: ed.bg },
  ghost: { height: 52, flexDirection: 'row', gap: 8, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.lineStrong, alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontSize: 16, fontWeight: '600', color: ed.ink },

  radarWrap: { borderRadius: edRadius.md, overflow: 'hidden', borderWidth: 1, borderColor: ed.line },

  planRow: { flexDirection: 'row', gap: 8 },
  planBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface },
  planBtnOn: { backgroundColor: ed.ink, borderColor: ed.ink },
  planText: { fontSize: 14, fontWeight: '600', color: ed.inkSoft },

  group: { borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, overflow: 'hidden' },
  rowLine: { borderTopWidth: 1, borderTopColor: ed.line },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface },
  pickRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 16 },

  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 },
  memberNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  captain: { paddingHorizontal: 8, height: 20, borderRadius: edRadius.pill, backgroundColor: ed.goldSoft, justifyContent: 'center' },
  captainText: { fontSize: 11, fontWeight: '700', color: ed.gold },
  venueRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: ed.success },
  memberVenue: { fontSize: 13, fontWeight: '600', color: ed.ink, flexShrink: 1 },

  codeCard: { marginTop: 32, padding: 20, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, alignItems: 'center' },
  codeValue: { fontSize: 32, lineHeight: 40, fontWeight: '700', letterSpacing: 8, color: ed.ink, marginTop: 8 },
  codeCopyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
});
