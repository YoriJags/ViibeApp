import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Dimensions,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PutOnMapCard from '../../src/components/submit/PutOnMapCard';
import ProfileRings from '../../src/components/ProfileRings';
import { useRouter } from 'expo-router';
import { useVibeStore } from '../../src/store/vibeStore';
import VibePlusModal from '../../src/components/VibePlusModal';
import ScoutHeatCard from '../../src/components/ScoutHeatCard';
import PromptCadencePicker from '../../src/components/PromptCadencePicker';
import AutoPresenceToggle from '../../src/components/AutoPresenceToggle';
import VibeTapCard from '../../src/components/VibeTapCard';
import VibePassport from '../../src/components/VibePassport';
import AfterHours from '../../src/components/AfterHours';
import { YourRhythm, CalledItCard, MonthCard } from '../../src/components/rhythm/Rhythm';
import AvatarBuilder from '../../src/components/AvatarBuilder';
import AvatarDisplay from '../../src/components/AvatarDisplay';
import AchievementBadge, { Badge } from '../../src/components/AchievementBadge';
import HeatLevelUp from '../../src/components/HeatLevelUp';
import analytics, { EVENT } from '../../src/services/analytics';
import { getZodiacSign } from '../../src/config/zodiac';
import { DEMO_BADGES, DEMO_CREW, DEMO_STREAK } from '../../src/data/demoData';
import { ed, edType, edRadius } from '../../src/theme/editorial';
import haptic, { setHapticsEnabled, hapticsEnabled } from '../../src/utils/haptics';

const { width: W } = Dimensions.get('window');

const SCOUT_STATUS_CONFIG: Record<string, { level: string; label: string; color: string; perks: string[] }> = {
  newbie:  { level: 'shadow',      label: 'Shadow',      color: '#666666', perks: [] },
  regular: { level: 'rising',      label: 'Rising',      color: '#9933FF', perks: ['Clout multiplier +1.2x', 'Crew eligible', 'Trending feed access'] },
  scout:   { level: 'scene_maker', label: 'Scene Maker', color: '#FF3366', perks: ['Peak-hour forecasts', 'Clout multiplier +1.5x', 'Scout radar visible'] },
  elite:   { level: 'vibe_god',    label: 'Viibe God',    color: '#FFD700', perks: ['VIIBE GOD status', 'Elite 2x clout multiplier', 'All Viibe+ perks free'] },
};

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

function computeBadges(user: any): Badge[] {
  const ratings = user?.total_ratings ?? 0;
  const clout   = user?.clout_points  ?? 0;
  return [
    { id: 'b_first',    emoji: '🔥', name: 'Trailblazer',  description: 'Drop your first rating',    unlocked: ratings >= 1,  tier: 'silver',  progress: ratings >= 1 ? 1 : 0 },
    { id: 'b_10rate',   emoji: '⭐', name: 'Scene Reader',  description: 'Rate 10 venues',            unlocked: ratings >= 10, tier: 'gold',    progress: Math.min(ratings / 10, 1) },
    { id: 'b_50rate',   emoji: '🎯', name: 'Centurion',    description: 'Rate 50 venues',            unlocked: ratings >= 50, tier: 'gold',    progress: Math.min(ratings / 50, 1) },
    { id: 'b_clout',    emoji: '⚡', name: 'Clout Lord',   description: 'Earn 100 clout points',     unlocked: clout >= 100,  tier: 'bronze',  progress: Math.min(clout / 100, 1) },
    { id: 'b_elite',    emoji: '💎', name: 'Elite Scout',  description: 'Reach Elite status',        unlocked: user?.scout_status === 'elite', tier: 'diamond' },
    { id: 'b_squad',    emoji: '🤝', name: 'Squad Up',     description: 'Join or create a crew',     unlocked: !!user?.crew_id, tier: 'bronze' },
  ];
}

// The demo night card (src/services/afterglow.ts keeps the same id private).
const AFTERGLOW_DEMO_ID = 'demo_venue_rave';

const DEMO_DEBRIEF = {
  debrief: "You hit 3 spots tonight and kept the energy electric the whole way through, that's certified scout behaviour right there.",
  night_title: "Electric VI Run",
  stats: { spots_visited: 3, ratings_dropped: 3, avg_vibe_given: 87 },
};

const profileCallNameStyles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  modalCard:    { width: '100%', backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, padding: 24, gap: 8 },
  modalTitle:   { ...edType.title },
  modalSub:     { ...edType.caption, marginBottom: 8 },
  modalInput:   { height: 56, backgroundColor: ed.bg, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.lineStrong, paddingHorizontal: 18, fontSize: 18, fontWeight: '700', color: ed.ink, textAlign: 'center' },
  charCount:    { ...edType.caption, textAlign: 'right' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn:    { flex: 1, height: 48, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.lineStrong, alignItems: 'center', justifyContent: 'center' },
  cancelText:   { fontSize: 15, fontWeight: '600', color: ed.inkSoft },
  saveBtn:      { flex: 2, height: 48, borderRadius: edRadius.pill, backgroundColor: ed.ink, alignItems: 'center', justifyContent: 'center' },
  saveText:     { fontSize: 15, fontWeight: '700', color: ed.bg },
});

export default function ProfileScreen() {
  const router = useRouter();
  const { user, fetchUser, fetchAuthUser, createUser, loginUser, logout, loading, toggleDemoMode, isDemoMode, isFeatureEnabled, isVibePlus, avatarConfig, updateAvatar, crew, fetchCrew, replayAppTutorial, updateCallName } = useVibeStore();
  const [authMode, setAuthMode] = useState<'welcome' | 'login' | 'signup' | 'zodiac'>('welcome');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [debrief, setDebrief] = useState<{ debrief: string; night_title?: string; stats?: any } | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [showVibePlus, setShowVibePlus] = useState(false);
  const [showAvatarBuilder, setShowAvatarBuilder] = useState(false);
  const [showPassport, setShowPassport] = useState(false);
  const [showAfterParty, setShowAfterParty] = useState(false);
  const [showZodiacPicker, setShowZodiacPicker] = useState(false);
  const [showHeatLevelUp, setShowHeatLevelUp] = useState(false);
  const [showNightSummary, setShowNightSummary] = useState(false);
  const [showCallNameEdit, setShowCallNameEdit] = useState(false);
  const [callNameDraft, setCallNameDraft] = useState('');
  const [savingCallName, setSavingCallName] = useState(false);
  const prevScoutStatus = useRef<string | null>(null);
  const [hapticsOn, setHapticsOn] = useState<boolean>(hapticsEnabled());

  useEffect(() => {
    // Check for existing session
    fetchAuthUser().then((authUser) => {
      if (!authUser) {
        fetchUser();
      }
    });
  }, []);

  useEffect(() => {
    if (user?.id && !isDemoMode) fetchCrew();
  }, [user?.id]);

  useEffect(() => {
    if (isDemoMode) { setDebrief(DEMO_DEBRIEF); return; }
    if (!user?.id) return;
    fetch(`${API_URL}/api/users/${user.id}/night-debrief`, { headers: useVibeStore.getState().getAuthHeaders() })
      .then(r => r.json())
      .then(d => { if (d.debrief) setDebrief(d); })
      .catch(() => {});
  }, [user?.id, isDemoMode]);

  // Detect scout_status upgrade → fire HeatLevelUp ceremony
  useEffect(() => {
    const status = user?.scout_status;
    if (!status) return;
    const prev = prevScoutStatus.current;
    const ORDER = ['newbie', 'regular', 'scout', 'elite'];
    if (prev && ORDER.indexOf(status) > ORDER.indexOf(prev)) {
      setShowHeatLevelUp(true);
    }
    prevScoutStatus.current = status;
  }, [user?.scout_status]);

  const handleLocalSignup = async () => {
    if (!username.trim() || !phone.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const success = await createUser(username.trim(), phone.trim());
    if (success) {
      setAuthMode('welcome');
    } else {
      Alert.alert('Error', 'Username might already exist. Try another.');
    }
  };

  const handleZodiacSelect = async (signKey: string) => {
    try {
      await fetch(`${API_URL}/api/users/me/zodiac`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...useVibeStore.getState().getAuthHeaders() },
        body: JSON.stringify({ sign: signKey }),
      });
      useVibeStore.setState(s => ({
        user: s.user ? { ...s.user, zodiac_sign: signKey } : s.user,
      }));
      analytics.track(EVENT.ZODIAC_SET, { sign: signKey, context: 'onboarding' });
    } catch {
      // Non-critical — sign just won't be set
    } finally {
      setAuthMode('welcome');
    }
  };

  const handleZodiacChange = async (signKey: string) => {
    try {
      await fetch(`${API_URL}/api/users/me/zodiac`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...useVibeStore.getState().getAuthHeaders() },
        body: JSON.stringify({ sign: signKey }),
      });
      useVibeStore.setState(s => ({
        user: s.user ? { ...s.user, zodiac_sign: signKey } : s.user,
      }));
      analytics.track(EVENT.ZODIAC_SET, { sign: signKey, context: 'profile_edit' });
    } catch {
      Alert.alert('Error', 'Could not save sign.');
    } finally {
      setShowZodiacPicker(false);
    }
  };

  const handleZodiacClear = async () => {
    try {
      await fetch(`${API_URL}/api/users/me/zodiac`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...useVibeStore.getState().getAuthHeaders() },
        body: JSON.stringify({ sign: null }),
      });
      useVibeStore.setState(s => ({
        user: s.user ? { ...s.user, zodiac_sign: undefined } : s.user,
      }));
    } catch {}
    setShowZodiacPicker(false);
  };

  const handleLogin = async () => {
    if (!phone.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return;
    }

    const result = await loginUser(phone.trim());
    if (result.success) {
      setAuthMode('welcome');
    } else {
      Alert.alert('Login Failed', result.error || 'User not found. Please sign up first.');
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: () => logout() }
      ]
    );
  };


  const getStatusColor = (status: string) => {
    switch (status) {
      case 'elite': return '#FFD700';
      case 'scout': return '#E91E63';
      case 'regular': return '#2196F3';
      default: return '#666';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'elite': return 'shield-checkmark';
      case 'scout': return 'eye';
      case 'regular': return 'person';
      default: return 'person-outline';
    }
  };

  if ((loading || authLoading) && !user) {
    return (
      <SafeAreaView style={p.container}>
        <View style={p.center}>
          <ActivityIndicator size="large" color={ed.inkSoft} />
          <Text style={[edType.caption, { marginTop: 12 }]}>Loading</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Welcome / Sign-in Screen
  if (!user && authMode === 'welcome') {
    return (
      <SafeAreaView style={p.container}>
        <View style={p.welcome}>
          <Text style={p.wordmark}>VIIBE</Text>
          <Text style={[edType.hero, { marginTop: 28 }]}>Welcome to Viibe</Text>
          <Text style={[edType.body, { marginTop: 8, marginBottom: 32 }]}>Nigeria's live scene intelligence.</Text>

          {/* haptic: tap */}
          <TouchableOpacity style={p.primary} onPress={() => { haptic.tap(); setAuthMode('login'); }}
            accessibilityRole="button" accessibilityLabel="Log in with phone">
            <Ionicons name="log-in-outline" size={20} color={ed.bg} />
            <Text style={p.primaryText}>Log in with phone</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[p.ghost, { marginTop: 12 }]} onPress={() => setAuthMode('signup')}
            accessibilityRole="button" accessibilityLabel="Create an account">
            <Ionicons name="person-add-outline" size={20} color={ed.ink} />
            <Text style={p.ghostText}>Create an account</Text>
          </TouchableOpacity>

          {/* haptic: toggle */}
          <TouchableOpacity style={p.textBtn} onPress={() => { haptic.toggle(); toggleDemoMode(); }}
            accessibilityRole="button" accessibilityLabel="Try the demo">
            <Ionicons name="play-circle-outline" size={18} color={ed.inkSoft} />
            <Text style={p.textBtnText}>Try the demo</Text>
          </TouchableOpacity>

          <Text style={p.terms}>By signing in, you agree to our Terms and Privacy Policy.</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Login Form
  if (authMode === 'login' && !user) {
    return (
      <SafeAreaView style={p.container}>
        <ScrollView contentContainerStyle={p.form}>
          <TouchableOpacity style={p.back} onPress={() => { setAuthMode('welcome'); setPhone(''); }}
            accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={24} color={ed.ink} />
          </TouchableOpacity>

          <Text style={edType.hero}>Log in</Text>
          <Text style={[edType.body, { marginTop: 6, marginBottom: 28 }]}>Enter your phone number to continue.</Text>

          <Text style={p.inputLabel}>Phone number</Text>
          <TextInput
            style={p.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="+2341234567890"
            placeholderTextColor={ed.inkFaint}
            keyboardType="phone-pad"
            autoFocus
          />

          {/* haptic: tap; warn when the number is missing */}
          <TouchableOpacity style={[p.primary, { marginTop: 24 }]} onPress={() => { if (!phone.trim()) haptic.warn(); else haptic.tap(); handleLogin(); }}
            disabled={loading} accessibilityRole="button" accessibilityLabel="Log in">
            {loading ? <ActivityIndicator color={ed.bg} /> : <Text style={p.primaryText}>Log in</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={p.switchRow} onPress={() => { setAuthMode('signup'); setPhone(''); }} accessibilityRole="button">
            <Text style={edType.body}>Don't have an account? <Text style={{ color: ed.ink, fontWeight: '700' }}>Sign up</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Local Signup Form
  if (authMode === 'signup' && !user) {
    return (
      <SafeAreaView style={p.container}>
        <ScrollView contentContainerStyle={p.form}>
          <TouchableOpacity style={p.back} onPress={() => { setAuthMode('welcome'); setUsername(''); setPhone(''); }}
            accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={24} color={ed.ink} />
          </TouchableOpacity>

          <Text style={edType.hero}>Create your profile</Text>
          <Text style={[edType.body, { marginTop: 6, marginBottom: 28 }]}>Join Nigeria's live scene.</Text>

          <Text style={p.inputLabel}>Username</Text>
          <TextInput
            style={p.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Choose a username"
            placeholderTextColor={ed.inkFaint}
            autoCapitalize="none"
          />

          <Text style={[p.inputLabel, { marginTop: 18 }]}>Phone number</Text>
          <TextInput
            style={p.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="+234..."
            placeholderTextColor={ed.inkFaint}
            keyboardType="phone-pad"
          />

          {/* haptic: tap; warn when a field is missing */}
          <TouchableOpacity style={[p.primary, { marginTop: 24 }]}
            onPress={() => { if (!username.trim() || !phone.trim()) haptic.warn(); else haptic.tap(); handleLocalSignup(); }}
            disabled={loading} accessibilityRole="button" accessibilityLabel="Create profile">
            {loading ? <ActivityIndicator color={ed.bg} /> : <Text style={p.primaryText}>Create profile</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={p.switchRow} onPress={() => { setAuthMode('login'); setUsername(''); setPhone(''); }} accessibilityRole="button">
            <Text style={edType.body}>Already have an account? <Text style={{ color: ed.ink, fontWeight: '700' }}>Log in</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const status = user?.scout_status || 'newbie';
  const statusWord = status.charAt(0).toUpperCase() + status.slice(1);

  // User Profile Screen
  return (
    <SafeAreaView style={p.container}>
      {/* Header: outside the ScrollView so the buttons always respond */}
      <View style={p.header}>
        <Text style={edType.kicker}>Profile</Text>
        <View style={p.headerBtns}>
          {/* haptic: none (opens a view) */}
          <TouchableOpacity style={p.iconBtn} onPress={() => setShowAfterParty(true)} accessibilityRole="button" accessibilityLabel="Last night's recap">
            <Ionicons name="moon-outline" size={22} color={ed.inkSoft} />
          </TouchableOpacity>
          <TouchableOpacity style={p.iconBtn} onPress={() => setShowPassport(true)} accessibilityRole="button" accessibilityLabel="Your passport">
            <Ionicons name="id-card-outline" size={22} color={ed.inkSoft} />
          </TouchableOpacity>
          <TouchableOpacity style={p.iconBtn} onPress={handleLogout} accessibilityRole="button" accessibilityLabel="Log out">
            <Ionicons name="log-out-outline" size={22} color={ed.inkSoft} />
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={p.scroll} contentContainerStyle={{ paddingBottom: 120 }}>

        {/* Who you are */}
        <View style={p.userRow}>
          <TouchableOpacity onPress={() => setShowAvatarBuilder(true)} activeOpacity={0.8}
            accessibilityRole="button" accessibilityLabel="Edit your avatar">
            <AvatarDisplay
              config={avatarConfig}
              username={user?.username || ''}
              size={76}
              showBorder={!!avatarConfig}
              borderColor={avatarConfig?.bgColor}
            />
            <View style={p.editBadge}>
              <Ionicons name="pencil" size={11} color={ed.bg} />
            </View>
          </TouchableOpacity>
          <View style={{ flex: 1, minWidth: 0 }}>
            <TouchableOpacity
              onPress={() => { setCallNameDraft(user?.call_name ?? ''); setShowCallNameEdit(true); }}
              activeOpacity={0.75}
              style={p.nameRow}
              accessibilityRole="button"
              accessibilityLabel="Edit your name in the scene"
            >
              <Text style={user?.call_name ? p.name : p.namePlaceholder} numberOfLines={2}>
                {user?.call_name ?? 'Set your name in the scene'}
              </Text>
              <Ionicons name="pencil-outline" size={14} color={ed.inkFaint} />
            </TouchableOpacity>
            <Text style={edType.caption}>
              @{user?.username}{user?.email ? ` · ${user.email}` : ''}
            </Text>
            <View style={p.markRow}>
              <View style={p.mark}>
                <Ionicons name={getStatusIcon(status) as any} size={12} color={status === 'elite' ? ed.gold : ed.inkSoft} />
                <Text style={[p.markText, status === 'elite' && { color: ed.gold }]}>{statusWord} scout</Text>
              </View>
              <View style={p.mark}>
                <Ionicons name={user?.auth_provider === 'google' ? 'logo-google' : 'phone-portrait-outline'} size={12} color={ed.inkFaint} />
                <Text style={p.markText}>{user?.auth_provider === 'google' ? 'Google' : 'Phone'}</Text>
              </View>
              {isVibePlus() && (
                <View style={[p.mark, { backgroundColor: ed.goldSoft }]}>
                  <Ionicons name="star" size={11} color={ed.gold} />
                  <Text style={[p.markText, { color: ed.gold }]}>Viibe+</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {!isVibePlus() && (
          // haptic: none (opens a sheet)
          <TouchableOpacity style={p.upgrade} onPress={() => setShowVibePlus(true)} activeOpacity={0.8}
            accessibilityRole="button" accessibilityLabel="Upgrade to Viibe+">
            <Ionicons name="star-outline" size={16} color={ed.gold} />
            <Text style={p.upgradeText}>Upgrade to Viibe+ for ₦1,500 a month</Text>
            <Ionicons name="chevron-forward" size={16} color={ed.inkFaint} />
          </TouchableOpacity>
        )}

        {/* Clout, level, streak, accuracy (Direction 2 rings): the one bold thing */}
        <ProfileRings
          clout={user?.clout_points || 0}
          ratings={user?.total_ratings || 0}
          accuracy={user?.rating_accuracy_score || 0}
          status={status}
          streak={isDemoMode ? DEMO_STREAK.current_streak : ((user as any)?.current_streak ?? (user as any)?.streak_days ?? 0)}
        />

        {/* R1: when this person goes out, from their own readings */}
        <YourRhythm />
        {/* R2: credit for reading a room before the crowd */}
        <CalledItCard />
        {/* R5: this month, from your own readings */}
        <MonthCard />

        {/* Tonight's heat */}
        <ScoutHeatCard isDemoMode={isDemoMode} />

        {/* Viibe tap history */}
        <VibeTapCard isDemoMode={isDemoMode} />

        {/* Badges */}
        <AchievementBadge badges={isDemoMode ? DEMO_BADGES : computeBadges(user)} />

        {/* Your nights: the afterglow cards (SCREEN_MAP.md J3 and J7). Routes to the existing screens. */}
        <Text style={p.sectionTitle}>Your nights</Text>
        <View style={p.group}>
          {/* haptic: none (navigation) */}
          <TouchableOpacity style={p.row} onPress={() => router.push('/wrapped/year' as any)}
            accessibilityRole="button" accessibilityLabel="Your year">
            <Ionicons name="calendar-outline" size={20} color={ed.inkSoft} />
            <View style={{ flex: 1 }}>
              <Text style={edType.bodyStrong}>Your year</Text>
              <Text style={edType.caption}>{new Date().getFullYear()} in story cards</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
          </TouchableOpacity>
          {isDemoMode ? (
            <TouchableOpacity style={[p.row, p.rowLine]} onPress={() => router.push({ pathname: '/wrapped/night', params: { id: AFTERGLOW_DEMO_ID } } as any)}
              accessibilityRole="button" accessibilityLabel="Your nights: Night Shift Rave">
              <Ionicons name="moon-outline" size={20} color={ed.inkSoft} />
              <View style={{ flex: 1 }}>
                <Text style={edType.bodyStrong}>Your nights</Text>
                <Text style={edType.caption}>Latest: Night Shift Rave</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
            </TouchableOpacity>
          ) : (
            <View style={[p.row, p.rowLine]} accessible accessibilityLabel="Your nights. Your night card appears the morning after an event.">
              <Ionicons name="moon-outline" size={20} color={ed.inkFaint} />
              <View style={{ flex: 1 }}>
                <Text style={[edType.bodyStrong, { color: ed.inkSoft }]}>Your nights</Text>
                <Text style={edType.caption}>Your night card appears the morning after an event.</Text>
              </View>
            </View>
          )}
        </View>

        {/* Put it on the map: events and places, reviewed before they go live */}
        <PutOnMapCard />

        {/* Night debrief: always visible, locked behind Viibe+ */}
        {(isDemoMode || isFeatureEnabled('night_debrief')) && (
          isVibePlus() || isDemoMode ? (
            debrief ? (
              // haptic: none (opens a view)
              <TouchableOpacity style={p.card} onPress={() => setShowNightSummary(true)} activeOpacity={0.85}
                accessibilityRole="button" accessibilityLabel="Open your night debrief">
                <View style={p.cardHead}>
                  <Text style={edType.kicker}>Night debrief</Text>
                  {debrief.night_title && <Text style={p.cardTitleRight} numberOfLines={1}>{debrief.night_title}</Text>}
                </View>
                {debrief.stats && (
                  <View style={p.statRow}>
                    <Text style={p.stat}><Text style={p.statNum}>{debrief.stats.spots_visited}</Text> spots</Text>
                    <Text style={p.stat}><Text style={p.statNum}>{debrief.stats.ratings_dropped}</Text> ratings</Text>
                    {debrief.stats.avg_vibe_given > 0 && (
                      <Text style={p.stat}><Text style={p.statNum}>{debrief.stats.avg_vibe_given}</Text> avg Viibe</Text>
                    )}
                  </View>
                )}
                <View style={p.cardFoot}>
                  <Text style={[edType.caption, { flex: 1 }]} numberOfLines={2}>{debrief.debrief}</Text>
                  <Ionicons name="chevron-forward" size={16} color={ed.inkFaint} />
                </View>
              </TouchableOpacity>
            ) : null
          ) : (
            <TouchableOpacity style={p.card} onPress={() => setShowVibePlus(true)} activeOpacity={0.8}
              accessibilityRole="button" accessibilityLabel="Night debrief, part of Viibe+">
              <View style={p.cardHead}>
                <Text style={edType.kicker}>Night debrief</Text>
                <View style={[p.mark, { backgroundColor: ed.goldSoft }]}>
                  <Ionicons name="lock-closed" size={11} color={ed.gold} />
                  <Text style={[p.markText, { color: ed.gold }]}>Viibe+</Text>
                </View>
              </View>
              <Text style={[edType.body, { marginTop: 6 }]}>Your recap of the night: what you hit, how the energy held up, and your scout read.</Text>
            </TouchableOpacity>
          )
        )}

        {/* Crew: one link; the crew itself lives on the Crew tab */}
        {(isDemoMode ? DEMO_CREW : crew) && (
          // haptic: none (navigation)
          <TouchableOpacity style={[p.group, p.row, { marginTop: 12 }]} onPress={() => router.push('/(public)/crew' as any)} activeOpacity={0.85}
            accessibilityRole="button" accessibilityLabel="Open your crew">
            <Ionicons name="people-outline" size={20} color={ed.inkSoft} />
            <View style={{ flex: 1 }}>
              <Text style={edType.bodyStrong}>{isDemoMode ? DEMO_CREW.name : (crew as any).name}</Text>
              <Text style={edType.caption}>
                {(() => {
                  const m: any[] = isDemoMode ? DEMO_CREW.member_details : ((crew as any).member_details || []);
                  return `${m.filter((x) => x.checked_in).length} of ${m.length} out tonight`;
                })()}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
          </TouchableOpacity>
        )}

        {/* Settings */}
        <Text style={p.sectionTitle}>Settings</Text>
        {/* Auto check-in: the phone notices when you walk into a venue */}
        {!isDemoMode && <AutoPresenceToggle />}

        {/* How often VIIBE asks while you are inside a venue */}
        {!isDemoMode && (
          <PromptCadencePicker
            getAuthHeaders={() => useVibeStore.getState().getAuthHeaders()}
          />
        )}

        <View style={p.group}>
          {/* Haptics on or off (src/utils/haptics). haptic: the helper plays select when turned on */}
          <View style={p.row}>
            <Ionicons name="phone-portrait-outline" size={20} color={ed.inkSoft} />
            <View style={{ flex: 1 }}>
              <Text style={edType.bodyStrong}>Haptics</Text>
              <Text style={edType.caption}>A light buzz when something happens</Text>
            </View>
            <Switch
              value={hapticsOn}
              onValueChange={(on) => { setHapticsOn(on); setHapticsEnabled(on); }}
              trackColor={{ false: ed.raised, true: ed.inkSoft }}
              thumbColor={hapticsOn ? ed.ink : ed.inkFaint}
              accessibilityLabel="Haptics"
            />
          </View>

          {/* Replay app tutorial. haptic: none (opens a view) */}
          <TouchableOpacity style={[p.row, p.rowLine]} onPress={replayAppTutorial} activeOpacity={0.8}
            accessibilityRole="button" accessibilityLabel="How to use VIIBE">
            <Ionicons name="book-outline" size={20} color={ed.inkSoft} />
            <Text style={[edType.bodyStrong, { flex: 1 }]}>How to use VIIBE</Text>
            <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
          </TouchableOpacity>

          {/* Demo: trigger the level-up ceremony */}
          {isDemoMode && (
            <TouchableOpacity style={[p.row, p.rowLine]} onPress={() => { haptic.peak(); setShowHeatLevelUp(true); }} activeOpacity={0.8}
              accessibilityRole="button" accessibilityLabel="Preview the level-up moment">
              <Ionicons name="sparkles-outline" size={20} color={ed.inkSoft} />
              <Text style={[edType.bodyStrong, { flex: 1 }]}>Preview the level-up moment</Text>
              <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
            </TouchableOpacity>
          )}
        </View>

        {/* Switch floor: only for people with the permission */}
        {(user?.is_merchant || user?.is_super_admin) && (
          <>
            <Text style={p.sectionTitle}>Switch floor</Text>
            <View style={p.group}>
              {user?.is_merchant && (
                // haptic: none (navigation)
                <TouchableOpacity style={p.row} onPress={() => router.replace('/(merchant)')}
                  accessibilityRole="button" accessibilityLabel="Merchant floor">
                  <Ionicons name="storefront-outline" size={20} color={ed.inkSoft} />
                  <View style={{ flex: 1 }}>
                    <Text style={edType.bodyStrong}>Merchant floor</Text>
                    <Text style={edType.caption}>Business dashboard, wallet and Pulse Drop controls</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
                </TouchableOpacity>
              )}
              {user?.is_super_admin && (
                <TouchableOpacity style={[p.row, user?.is_merchant && p.rowLine]} onPress={() => router.replace('/(admin)')}
                  accessibilityRole="button" accessibilityLabel="Admin floor">
                  <Ionicons name="shield-checkmark-outline" size={20} color={ed.inkSoft} />
                  <View style={{ flex: 1 }}>
                    <Text style={edType.bodyStrong}>Admin floor</Text>
                    <Text style={edType.caption}>Treasury, venue management, system logs</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
                </TouchableOpacity>
              )}
            </View>
          </>
        )}

        {/* How levels work (the same rule the server applies) */}
        <View style={[p.card, { marginTop: 28 }]}>
          <Text style={edType.label}>How to level up</Text>
          <Text style={[edType.caption, { marginTop: 6, fontSize: 13, lineHeight: 19 }]}>
            Read the rooms you are in. 10 readings make you a Regular; 20 at 70% accuracy, a Scout; 50 at 80%, Elite.
            Accurate readings also earn more clout.
          </Text>
        </View>
      </ScrollView>

      <AvatarBuilder
        visible={showAvatarBuilder}
        onClose={() => setShowAvatarBuilder(false)}
        onSave={(config) => updateAvatar(config)}
        initialConfig={avatarConfig}
      />

      <VibePlusModal
        visible={showVibePlus}
        onClose={() => setShowVibePlus(false)}
        onSuccess={() => setShowVibePlus(false)}
      />

      {/* ── Call name edit ── */}
      <Modal visible={showCallNameEdit} transparent animationType="fade" onRequestClose={() => setShowCallNameEdit(false)}>
        <View style={profileCallNameStyles.modalOverlay}>
          <View style={profileCallNameStyles.modalCard}>
            <Text style={profileCallNameStyles.modalTitle}>Your name in the scene</Text>
            <Text style={profileCallNameStyles.modalSub}>Shown on your passport, the leaderboard and the surge feed.</Text>
            <TextInput
              style={profileCallNameStyles.modalInput}
              placeholder="e.g. The Don, Yori, King Push"
              placeholderTextColor={ed.inkFaint}
              value={callNameDraft}
              onChangeText={t => setCallNameDraft(t.slice(0, 30))}
              autoFocus
              returnKeyType="done"
              selectionColor={ed.ink}
              onSubmitEditing={async () => {
                setSavingCallName(true);
                await updateCallName(callNameDraft.trim() || null);
                setSavingCallName(false);
                haptic.success();
                setShowCallNameEdit(false);
              }}
            />
            {callNameDraft.length > 0 && (
              <Text style={profileCallNameStyles.charCount}>{callNameDraft.length}/30</Text>
            )}
            <View style={profileCallNameStyles.modalActions}>
              <TouchableOpacity
                style={profileCallNameStyles.cancelBtn}
                onPress={() => setShowCallNameEdit(false)}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                <Text style={profileCallNameStyles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              {/* haptic: success when saved */}
              <TouchableOpacity
                style={profileCallNameStyles.saveBtn}
                activeOpacity={0.8}
                disabled={savingCallName}
                accessibilityRole="button"
                onPress={async () => {
                  setSavingCallName(true);
                  await updateCallName(callNameDraft.trim() || null);
                  setSavingCallName(false);
                  haptic.success();
                  setShowCallNameEdit(false);
                }}
              >
                <Text style={profileCallNameStyles.saveText}>
                  {savingCallName ? 'Saving' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <VibePassport
        visible={showPassport}
        onClose={() => setShowPassport(false)}
        isDemoMode={isDemoMode}
      />

      <AfterHours
        visible={showAfterParty}
        onClose={() => setShowAfterParty(false)}
        isDemoMode={isDemoMode}
      />

      {/* Heat Level Up ceremony */}
      <HeatLevelUp
        visible={showHeatLevelUp}
        newLevel={SCOUT_STATUS_CONFIG[user?.scout_status ?? 'newbie']?.level ?? 'rising'}
        newLabel={SCOUT_STATUS_CONFIG[user?.scout_status ?? 'newbie']?.label ?? 'Rising'}
        color={SCOUT_STATUS_CONFIG[user?.scout_status ?? 'newbie']?.color ?? '#9933FF'}
        perks={SCOUT_STATUS_CONFIG[user?.scout_status ?? 'newbie']?.perks ?? []}
        onDismiss={() => setShowHeatLevelUp(false)}
      />

      {/* Night debrief, full screen */}
      <Modal
        visible={showNightSummary}
        transparent
        animationType="slide"
        onRequestClose={() => setShowNightSummary(false)}
        statusBarTranslucent
      >
        <View style={p.modalRoot}>
          <View style={p.modalHead}>
            <View style={{ flex: 1 }}>
              <Text style={edType.kicker}>Night debrief</Text>
              {debrief?.night_title && <Text style={[edType.headline, { marginTop: 6 }]}>{debrief.night_title}</Text>}
            </View>
            <TouchableOpacity style={p.iconBtn} onPress={() => setShowNightSummary(false)} activeOpacity={0.8}
              accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={ed.ink} />
            </TouchableOpacity>
          </View>

          {debrief?.stats && (
            <View style={p.modalStats}>
              {[
                { val: debrief.stats.spots_visited, lbl: 'Spots' },
                { val: debrief.stats.ratings_dropped, lbl: 'Ratings' },
                { val: debrief.stats.avg_vibe_given > 0 ? debrief.stats.avg_vibe_given : '-', lbl: 'Avg Viibe' },
              ].map((s, i) => (
                <View key={i} style={p.modalStat}>
                  <Text style={p.modalStatVal}>{s.val}</Text>
                  <Text style={edType.caption}>{s.lbl}</Text>
                </View>
              ))}
            </View>
          )}

          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            <Text style={[edType.body, { fontSize: 17, lineHeight: 27 }]}>{debrief?.debrief}</Text>
            <View style={{ height: 60 }} />
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0F',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    marginTop: 12,
  },
  welcomeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  logoContainer: {
    marginBottom: 24,
  },
  logo: {
    fontSize: 64,
    fontWeight: '900',
    color: '#FF3366',
    letterSpacing: 8,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 40,
    textAlign: 'center',
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4285F4',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    gap: 12,
    width: '100%',
    justifyContent: 'center',
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
    width: '100%',
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#333',
  },
  dividerText: {
    color: '#666',
    marginHorizontal: 16,
    fontSize: 14,
  },
  localButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    gap: 12,
    width: '100%',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FF3366',
  },
  localButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3366',
  },
  demoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    paddingVertical: 10,
  },
  demoButtonText: {
    fontSize: 14,
    color: '#888',
  },
  termsText: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  signupContainer: {
    padding: 24,
  },
  backButton: {
    marginBottom: 24,
  },
  signupTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 8,
  },
  signupSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 32,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#888',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#151520',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#FFF',
    borderWidth: 1,
    borderColor: '#252530',
  },
  signupButton: {
    backgroundColor: '#FF3366',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  signupButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
  },
  userCard: {
    alignItems: 'center',
    backgroundColor: '#151520',
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
  },
  editAvatarBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#252535',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0A0A0F',
  },
  statusBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#151520',
  },
  userName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
  },
  userEmail: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  authBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#252530',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },
  authText: {
    fontSize: 12,
    color: '#888',
  },
  userStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF3366',
    marginTop: 8,
    letterSpacing: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  statCard: {
    width: '50%',
    padding: 8,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  fastPassSection: {
    marginHorizontal: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 12,
  },
  fastPassCard: {
    backgroundColor: '#151520',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FFD70040',
  },
  fastPassHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  fastPassVenue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  qrContainer: {
    alignItems: 'center',
    backgroundColor: '#0A0A0F',
    borderRadius: 12,
    padding: 16,
  },
  qrCode: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF3366',
    marginTop: 8,
    letterSpacing: 2,
  },
  fastLaneCard: {
    backgroundColor: '#151520',
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FFD70040',
  },
  fastLaneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  fastLaneTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFD700',
  },
  fastLaneDesc: {
    fontSize: 14,
    color: '#888',
    marginBottom: 16,
  },
  qrPlaceholder: {
    alignItems: 'center',
    backgroundColor: '#0A0A0F',
    borderRadius: 16,
    padding: 24,
  },
  qrText: {
    fontSize: 14,
    color: '#666',
    marginTop: 12,
  },
  progressCard: {
    backgroundColor: '#151520',
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  progressTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 20,
  },
  progressLevels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressLevel: {
    alignItems: 'center',
  },
  progressDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLevelText: {
    fontSize: 11,
    color: '#666',
    textTransform: 'capitalize',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#252530',
    borderRadius: 3,
    marginTop: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FF3366',
    borderRadius: 3,
  },
  infoSection: {
    paddingHorizontal: 16,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#151520',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    alignItems: 'flex-start',
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    color: '#888',
    lineHeight: 20,
  },
  dashboardSection: {
    marginHorizontal: 16,
    marginBottom: 20,
  },
  dashboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#151520',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  dashboardIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  dashboardContent: {
    flex: 1,
  },
  dashboardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 4,
  },
  dashboardDesc: {
    fontSize: 13,
    color: '#888',
  },
  zodiacBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
    borderWidth: 0.5,
  },
  zodiacSymbol: {
    fontSize: 13,
  },
  zodiacName: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  zodiacAdd: {
    marginTop: 8,
    paddingVertical: 3,
  },
  zodiacAddText: {
    fontSize: 11,
    color: '#333',
    letterSpacing: 0.5,
  },
  vibePlusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  vibePlusBadgeText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  vibePlusUpgrade: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,215,0,0.07)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.22)',
  },
  vibePlusUpgradeText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '700',
  },
  // Night Summary card
  nightSummaryCard: { marginHorizontal: 16, marginBottom: 16 },
  nightSummaryInner: {
    borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,153,51,0.25)',
    padding: 16, gap: 10,
  },
  nightSummaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nightSummaryLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nightSummaryDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF9933' },
  nightSummaryLabel: { color: '#FF9933', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  nightSummaryTitle: { color: '#FF9933', fontSize: 12, fontWeight: '700' },
  nightSummaryStats: { flexDirection: 'row', gap: 20 },
  nightSummaryStat: { alignItems: 'center', gap: 2 },
  nightSummaryStatVal: { color: '#FFF', fontSize: 22, fontWeight: '900' },
  nightSummaryStatLbl: { color: '#666', fontSize: 11, fontWeight: '600', letterSpacing: 0.5 },
  nightSummaryFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nightSummaryPreview: { flex: 1, color: '#666', fontSize: 12, fontStyle: 'italic' },
  // Replay tutorial
  replayTutorialBtn: {
    marginHorizontal: 16, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#3399FF11', borderRadius: 10, borderWidth: 1,
    borderColor: '#3399FF33', paddingHorizontal: 14, paddingVertical: 10,
  },
  replayTutorialText: { color: '#3399FF', fontSize: 12, fontWeight: '600' },
  // Demo trigger
  demoTriggerBtn: {
    marginHorizontal: 16, marginBottom: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#9933FF11', borderRadius: 10, borderWidth: 1,
    borderColor: '#9933FF33', paddingHorizontal: 14, paddingVertical: 10,
  },
  demoTriggerText: { color: '#9933FF', fontSize: 12, fontWeight: '600' },

  // ── Reactor Skin section ──────────────────────────────────────────────────
  skinSection: {
    marginHorizontal: 16,
    marginBottom: 20,
    backgroundColor: '#0E0E1C',
    borderRadius: 16,
    padding: 16,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  skinSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  skinSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A8A99',
    letterSpacing: 2,
  },
  skinSectionSub: {
    fontSize: 12,
    color: '#333',
    marginTop: 3,
  },
  skinChangeBtn: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  skinChangeBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#888',
    letterSpacing: 1.5,
  },
  skinPreviewCard: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  skinPaletteRow: {
    flexDirection: 'row',
    height: 10,
  },
  skinPaletteBlock: {
    flex: 1,
  },
  skinPreviewInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  skinDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  skinPreviewName: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
  },
  skinPreviewHex: {
    fontSize: 11,
    color: '#8A8A99',
    letterSpacing: 1,
    marginLeft: 4,
  },
  // Night Summary modal
  nightModalRoot: { flex: 1 },
  nightModalBg: { flex: 1, paddingTop: 60, paddingHorizontal: 20 },
  nightModalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: 28,
  },
  nightModalLabel: { color: '#FF9933', fontSize: 11, fontWeight: '800', letterSpacing: 2, marginBottom: 4 },
  nightModalNightTitle: { color: '#FFF', fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  nightModalStats: {
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: '#111108', borderRadius: 16,
    borderWidth: 1, borderColor: '#FF993322', padding: 20, marginBottom: 20,
  },
  nightModalStat: { alignItems: 'center', gap: 6 },
  nightModalStatVal: { fontSize: 32, fontWeight: '900' },
  nightModalStatLbl: { color: '#8A8A99', fontSize: 11, fontWeight: '600', letterSpacing: 0.5 },
  nightModalDivider: { height: 1, backgroundColor: '#1A1A1A', marginBottom: 20 },
  nightModalScroll: { flex: 1 },
  nightModalDebrief: { color: '#CCC', fontSize: 16, lineHeight: 26, fontStyle: 'italic' },

  debriefLocked: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: 'rgba(255,153,51,0.05)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,153,51,0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  debriefLockedLeft: {
    flex: 1,
    gap: 6,
  },
  debriefLockedLabel: {
    color: '#FF9933',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  debriefLockedDesc: {
    color: 'rgba(238,238,238,0.45)',
    fontSize: 12,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  debriefLockedRight: {
    alignItems: 'center',
    gap: 4,
  },
  debriefLockedChip: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  crewLink: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 16, padding: 16,
    borderRadius: 16, backgroundColor: '#141218', borderWidth: 1, borderColor: 'rgba(255,245,222,0.10)',
  },
  crewLinkTitle: { color: '#FFF5DE', fontSize: 15, fontWeight: '600' },
  crewLinkSub: { color: '#8F889E', fontSize: 12, marginTop: 2 },
  settingsLabel: {
    color: '#8F889E', fontSize: 11, fontWeight: '700', letterSpacing: 1.6, marginHorizontal: 20, marginTop: 32, marginBottom: 4,
  },
  crewSection: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  crewSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8E8AA3',
    letterSpacing: 2,
    marginBottom: 8,
  },
});

// G8 Editorial Night styles for Profile. The old `styles` object above is
// kept only for keys other code may still reference.
const p = StyleSheet.create({
  container: { flex: 1, backgroundColor: ed.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },

  // Signed out
  welcome: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  wordmark: { fontSize: 22, fontWeight: '700', letterSpacing: 6, color: ed.ink },
  primary: { height: 52, borderRadius: edRadius.pill, backgroundColor: ed.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { fontSize: 16, fontWeight: '700', color: ed.bg },
  ghost: { height: 52, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ghostText: { fontSize: 16, fontWeight: '600', color: ed.ink },
  textBtn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  textBtnText: { fontSize: 15, fontWeight: '600', color: ed.inkSoft },
  terms: { ...edType.caption, textAlign: 'center', marginTop: 20 },
  form: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 48 },
  back: { width: 44, height: 44, marginLeft: -10, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  inputLabel: { ...edType.label, color: ed.inkSoft, marginBottom: 8 },
  input: { height: 52, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, paddingHorizontal: 16, fontSize: 16, color: ed.ink },
  switchRow: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 16 },

  // Header
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 10, paddingTop: 8 },
  headerBtns: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  // Who you are
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  editBadge: { position: 'absolute', right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: ed.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: ed.bg },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  name: { ...edType.headline, flexShrink: 1 },
  namePlaceholder: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: ed.inkSoft, flexShrink: 1 },
  markRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: edRadius.pill, backgroundColor: ed.raised },
  markText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },
  upgrade: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 8, paddingHorizontal: 16, minHeight: 48, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface },
  upgradeText: { flex: 1, fontSize: 14, fontWeight: '600', color: ed.ink },

  // Sections and rows
  sectionTitle: { ...edType.title, marginHorizontal: 16, marginTop: 32, marginBottom: 12 },
  group: { marginHorizontal: 16, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 },
  rowLine: { borderTopWidth: 1, borderTopColor: ed.line },

  // Cards (night debrief, how to level up)
  card: { marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitleRight: { fontSize: 13, fontWeight: '600', color: ed.inkSoft, flexShrink: 1 },
  statRow: { flexDirection: 'row', gap: 18, marginTop: 12 },
  stat: { fontSize: 13, color: ed.inkFaint },
  statNum: { fontSize: 20, fontWeight: '700', color: ed.ink },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: ed.line },

  // Night debrief modal
  modalRoot: { flex: 1, backgroundColor: ed.bg, paddingTop: 56, paddingHorizontal: 20 },
  modalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 24 },
  modalStats: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  modalStat: { flex: 1, padding: 14, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, gap: 2 },
  modalStatVal: { fontSize: 28, lineHeight: 32, fontWeight: '700', color: ed.ink },
});
