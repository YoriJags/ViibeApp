import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Linking,
  Platform,
  Image,
  Dimensions,
  Share,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { getBoltCoordinates } from '../../src/utils/boltLocation';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useVibeStore } from '../../src/store/vibeStore';
import WhenToLeaveCard from '../../src/components/WhenToLeaveCard';
import { usePlacePhoto } from '../../src/services/usePlacePhoto';
import EventDetails, { eventCoverUrl } from '../../src/components/EventDetails';
import { CertifiedPill, venueIsCertified } from '../../src/components/CertifiedMark';
import SceneModule from '../../src/components/SceneModule';
import { sampleArrivalSound } from '../../src/services/arrivalSample';
import { calculateDistance } from '../../src/utils/geo';
import RateVibeModal from '../../src/components/RateVibeModal';
import ErrorBoundary from '../../src/components/ErrorBoundary';
import { SkeletonLoader } from '../../src/components/SkeletonLoader';
import VibeSuccessAnimation from '../../src/components/VibeSuccessAnimation';
import StoryBubble from '../../src/components/StoryBubble';
import StoryViewer from '../../src/components/StoryViewer';
import VibeTimeline from '../../src/components/VibeTimeline';
import VibeForecast from '../../src/components/VibeForecast';
import CampaignBadge from '../../src/components/CampaignBadge';
import CheckInCelebration from '../../src/components/CheckInCelebration';
import CertifiedBadge from '../../src/components/CertifiedBadge';
import TopScoutsCard from '../../src/components/TopScoutsCard';
import VibePlusModal from '../../src/components/VibePlusModal';
import VenueAlertModal, { VenueAlert } from '../../src/components/VenueAlertModal';
import EnergyMeter from '../../src/components/EnergyMeter';
import { PeakCountdown, FreshnessCountdown } from '../../src/components/VenueTimers';
import VenueIntentBar from '../../src/components/VenueIntentBar';
import ArrivalIntelCard from '../../src/components/ArrivalIntelCard';
import CrowdCompositionBar from '../../src/components/CrowdCompositionBar';
import BookingModal from '../../src/components/BookingModal';
import VibeReactor from '../../src/components/VibeReactor';
import PulseCheckCard from '../../src/components/PulseCheckCard';
import SurgeCelebration from '../../src/components/SurgeCelebration';
import FirstScoutCelebration from '../../src/components/FirstScoutCelebration';
import ResonancePrompt from '../../src/components/ResonancePrompt';
import EmojiPulse from '../../src/components/EmojiPulse';
import VenueInsiderPanel from '../../src/components/VenueInsiderPanel';
import ScoutPressureChip from '../../src/components/ScoutPressureChip';
import VibeMomentum from '../../src/components/VibeMomentum';
import analytics, { EVENT } from '../../src/services/analytics';
import { useDwellTracker } from '../../src/hooks/useDwellTracker';
import { useAudioSensor } from '../../src/hooks/useAudioSensor';
import AmbientOptInModal from '../../src/components/AmbientOptInModal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENERGY_COLORS, ENERGY_LABELS, ENERGY_ORDER, energyStateFor } from '../../src/theme/energy';
import { ed, edType, edRadius, edScene } from '../../src/theme/editorial';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// Placeholder club interior images (high-quality Lagos club vibes)
const CLUB_PLACEHOLDERS = [
  'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=400&q=80',
  'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&q=80',
  'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=400&q=80',
  'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400&q=80',
];

export default function VenueDetailScreen() {
  const { id, openRateModal, arrival } = useLocalSearchParams<{ id: string; openRateModal?: string; arrival?: string }>();
  const router = useRouter();
  // Keeps the Check In / Rate footer above the phone's navigation bar.
  const insets = useSafeAreaInsets();

  // Opened from the arrival prompt: take its one ten-second sound sample.
  // Only if the scout opted into ambient sound, and only once per opening.
  const sampledArrival = useRef(false);
  useEffect(() => {
    if (arrival !== '1' || !id || sampledArrival.current) return;
    sampledArrival.current = true;
    const state = useVibeStore.getState() as any;
    sampleArrivalSound(String(id), state.sessionToken ?? null, !!state.sensorPrefs?.ambientSound);
  }, [arrival, id]);
  const vibePersona = useVibeStore(s => s.vibePersona);

  const {
    fetchVenue,
    getUserRatingStatus,
    user,
    recordDirectionClick,
    gpsLocked,
    setGpsLocked,
    setLastRatedVenueId,
    updateUserClout,
    addToLobby,
    removeFromLobby,
    isInLobby,
    isAuthenticated,
    ghostCheckIn,
    ghostCheckOut,
    fetchActiveCheckin,
    fetchVenueCheckins,
    fetchStories,
    fetchTimeline,
    activeCheckin,
    venueStories,
    venueTimeline,
    timelinePeakHour,
    venueCheckinCount,
    isDemoMode,
    cooldownSkip,
    isFeatureEnabled,
    socket,
    getAuthHeaders,
    setVenueGeofence,
    isInsideVenue,
  } = useVibeStore();
  const [venue, setVenue] = useState<any>(null);
  // A scout's live snapshot beats a Google photo, so only fetch when there is none.
  const placePhoto = usePlacePhoto(id, !!venue && !venue.last_snapshot_url);
  // Where the hero's number comes from. Fails closed: an unlabelled score with
  // a value counts as demo, an unlabelled zero as no reading.
  const heroSource: 'scouts' | 'demo' | 'none' =
    venue?.energy_source === 'scouts' ? 'scouts'
    : venue?.energy_source === 'demo' ? 'demo'
    : venue?.energy_source === 'none' ? 'none'
    : (venue?.current_vibe_score ?? 0) > 0 ? 'demo' : 'none';
  const [ratingStatus, setRatingStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isWithinGeofence, setIsWithinGeofence] = useState(false);
  useDwellTracker(id as string, isWithinGeofence);

  const [ambientOptedIn, setAmbientOptedIn]       = useState(false);
  const [showAmbientModal, setShowAmbientModal]   = useState(false);
  // Loudness AND tempo. The simpler dB-only meter was what ran before; this
  // one adds music BPM, which is a different signal from volume. A lounge at
  // 90bpm and a room at 128bpm can be equally loud and are not the same energy.
  const audio = useAudioSensor(id as string, isWithinGeofence, ambientOptedIn);

  // Show opt-in prompt once when scout first enters geofence
  // ── Orbit heartbeat: tell the venue someone is watching its energy ──────────
  useEffect(() => {
    if (!id) return;
    let alive = true;
    const ping = async () => {
      try {
        const coordinates = await getBoltCoordinates();
        if (!alive) return;
        await fetch(`${API_URL}/api/venues/${id}/orbit/ping`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({ coordinates }),
        });
      } catch {}
    };
    ping();
    const t = setInterval(ping, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [id]);

  useEffect(() => {
    if (!isWithinGeofence) return;
    AsyncStorage.getItem('ambient_opt_in').then(val => {
      if (val === 'true')  { setAmbientOptedIn(true); return; }
      if (val === 'false') return; // declined before — respect it
      setShowAmbientModal(true);   // first time — ask
    });
  }, [isWithinGeofence]);

  const handleAmbientAccept = async () => {
    await AsyncStorage.setItem('ambient_opt_in', 'true');
    setAmbientOptedIn(true);
    setShowAmbientModal(false);
  };

  const handleAmbientDecline = async () => {
    await AsyncStorage.setItem('ambient_opt_in', 'false');
    setShowAmbientModal(false);
  };

  const [checkingLocation, setCheckingLocation] = useState(false);
  const [showGeofenceTooltip, setShowGeofenceTooltip] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [lastCloutEarned, setLastCloutEarned] = useState(10);
  const [lastHadPhoto, setLastHadPhoto] = useState(false);
  const [inLobby, setInLobby] = useState(false);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [selectedStoryIndex, setSelectedStoryIndex] = useState(0);
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showVibePlusModal, setShowVibePlusModal] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [venueAlerts, setVenueAlerts] = useState<VenueAlert[]>([]);
  const [checkinEnteredAt, setCheckinEnteredAt] = useState<number | null>(null);
  const [checkinMinutes, setCheckinMinutes] = useState(0);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showSurgeCelebration, setShowSurgeCelebration] = useState(false);
  const [surgeTapCount, setSurgeTapCount] = useState(0);
  const [personaToast, setPersonaToast] = useState<string | null>(null);
  const personaToastAnim = useRef(new Animated.Value(0)).current;
  const [showFirstScout, setShowFirstScout] = useState(false);
  const [showResonance, setShowResonance] = useState(false);
  const [sessionBoltCount, setSessionBoltCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'now' | 'intel' | 'crew' | 'info'>('now');

  // ── AI-04: Comparative framing ────────────────────────────────────────────
  const [comparative, setComparative] = useState<{
    label: 'hotter' | 'cooler' | 'similar' | 'no_history';
    framing: string | null;
    diff?: number;
  } | null>(null);

  // ── Reactor auto-scroll refs ─────────────────────────────────────────────
  const scrollViewRef    = useRef<any>(null);
  const reactorLayoutY   = useRef<number>(0);

  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(100)).current;
  const tooltipAnim = useRef(new Animated.Value(0)).current;
  const checkinBannerAnim = useRef(new Animated.Value(0)).current;
  const checkinDotAnim = useRef(new Animated.Value(1)).current;
  const readyBannerAnim = useRef(new Animated.Value(0)).current;
  const readyDotAnim = useRef(new Animated.Value(1)).current;
  // The reactor is optional now, not the thing that greets you in a venue.
  const [showReactor, setShowReactor] = useState(false);
  const pulseLayoutY = useRef(0);

  // ── Auto-scroll on entering the geofence: bring the refresh prompt up, not
  //    the reactor. What we want from someone who just walked in is a reading.
  useEffect(() => {
    if (isInsideVenue && activeTab === 'now' && pulseLayoutY.current > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: pulseLayoutY.current - 12, animated: true });
      }, 400); // brief delay lets spring animation settle
    }
  }, [isInsideVenue]);

  // ── Check-in mode: triggers when geofence confirmed ──────────────────────
  useEffect(() => {
    if (isWithinGeofence && checkinEnteredAt === null) {
      const enteredAt = Date.now();
      setCheckinEnteredAt(enteredAt);
      // Slide banner down
      Animated.spring(checkinBannerAnim, {
        toValue: 1,
        tension: 60,
        friction: 10,
        useNativeDriver: true,
      }).start();
      // Pulse the green dot continuously
      Animated.loop(
        Animated.sequence([
          Animated.timing(checkinDotAnim, { toValue: 0.3, duration: 900, useNativeDriver: true }),
          Animated.timing(checkinDotAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      ).start();
      // Ready to rate banner — slide up from bottom
      Animated.spring(readyBannerAnim, { toValue: 1, tension: 60, friction: 10, useNativeDriver: true }).start();
      Animated.loop(Animated.sequence([
        Animated.timing(readyDotAnim, { toValue: 0.2, duration: 600, useNativeDriver: true }),
        Animated.timing(readyDotAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])).start();
    }
    if (!isWithinGeofence && checkinEnteredAt !== null) {
      setCheckinEnteredAt(null);
      checkinBannerAnim.setValue(0);
    }
  }, [isWithinGeofence]);

  // ── Live "time here" counter ─────────────────────────────────────────────
  useEffect(() => {
    if (!checkinEnteredAt) return;
    const interval = setInterval(() => {
      setCheckinMinutes(Math.floor((Date.now() - checkinEnteredAt) / 60000));
    }, 30000);
    return () => clearInterval(interval);
  }, [checkinEnteredAt]);

  // The inside-the-venue check needs the venue's coordinates, so it runs once
  // the venue has loaded. Run alongside the load, it always saw no venue and
  // concluded "outside": the arrival prompt never opened the rating and the
  // dwell tracker never started. Leaving the screen clears the "inside" state.
  useEffect(() => {
    if (!venue?.id) return;
    checkUserLocation();
    return () => setVenueGeofence(null, null, null, false);
  }, [venue?.id]);

  useEffect(() => {
    loadVenueData();
    if (id) {
      setInLobby(isInLobby(id));
      fetchStories(id);
      fetchVenueCheckins(id);
      fetchTimeline(id);
      analytics.track(EVENT.VENUE_VIEWED, { venue_id: id });
    }
    if (isAuthenticated) fetchActiveCheckin();

    // Slide in animation
    Animated.spring(slideAnim, {
      toValue: 0,
      tension: 50,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, [id]);

  // Auto-open rate modal when navigated with ?openRateModal=true
  useEffect(() => {
    if (openRateModal === 'true' && venue && (isWithinGeofence || isDemoMode)) {
      setShowRateModal(true);
    }
  }, [openRateModal, venue, isWithinGeofence, isDemoMode]);

  const handleShare = async () => {
    if (!venue) return;
    const deepLink = `https://vibe-app-hc83.vercel.app/venue/${venue.id}`;
    try {
      await Share.share({
        message: `${venue.name} is ${venue.energy_level?.toUpperCase() ?? 'LIVE'} right now 🔥 Check the viibe on Viibe: ${deepLink}`,
        url: deepLink,
      });
    } catch {
      // user cancelled
    }
  };

  const handleToggleLobby = async () => {
    if (!isAuthenticated || !id) return;
    if (inLobby) {
      const removed = await removeFromLobby(id);
      if (removed) {
        setInLobby(false);
        analytics.track(EVENT.VENUE_LOBBY_REMOVE, { venue_id: id, venue_name: venue?.name });
      }
    } else {
      const added = await addToLobby(id);
      if (added) {
        setInLobby(true);
        analytics.track(EVENT.VENUE_LOBBY_ADD, { venue_id: id, venue_name: venue?.name, energy_level: venue?.energy_level, vibe_score: venue?.current_vibe_score });
      }
    }
  };

  const handleGhostCheckin = async () => {
    if (!user || !venue || !userLocation || !isWithinGeofence) return;
    setCheckinLoading(true);
    try {
      if (activeCheckin && activeCheckin.venue_id === venue.id) {
        await ghostCheckOut(venue.id);
        analytics.track(EVENT.CHECKIN_END, { venue_id: venue.id, venue_name: venue.name });
      } else {
        const result = await ghostCheckIn(venue.id, userLocation.lat, userLocation.lng);
        analytics.track(EVENT.CHECKIN_START, { venue_id: venue.id, venue_name: venue.name, venue_type: (venue as any).venue_type, area: (venue as any).area, energy_level: venue.energy_level, vibe_score: venue.current_vibe_score });
        setShowCelebration(true);
        if (result?.is_first_tonight || isDemoMode) setShowFirstScout(true);
      }
      fetchVenueCheckins(venue.id);
    } catch (e) {
      // silently fail
    }
    setCheckinLoading(false);
  };

  useEffect(() => {
    if (isWithinGeofence) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
      
      Animated.timing(glowAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      }).start();
    }
  }, [isWithinGeofence]);

  const loadVenueData = async () => {
    setLoading(true);
    if (isDemoMode) {
      const { DEMO_VENUES } = require('../../src/data/demoData');
      const demoVenue = DEMO_VENUES.find((v: any) => v.id === id);
      if (demoVenue) {
        setVenue(demoVenue);
        setLoading(false);
        return;
      }
      // Real venue ID accessed in demo mode — fall through to API
    }
    const venueData = await fetchVenue(id || '');
    setVenue(venueData);

    if (user) {
      const status = await getUserRatingStatus(id || '');
      setRatingStatus(status);
    }

    // AI-04: Comparative framing — fire-and-forget, non-blocking
    fetch(`${API_URL}/api/venues/${id}/comparative`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.framing || data?.label) setComparative(data); })
      .catch(() => {});

    setLoading(false);
  };

  // Socket.IO — join room + live venue_update → patch local state
  useEffect(() => {
    if (!socket || !venue?.id) return;
    socket.emit('join_venue', { venue_id: venue.id });

    const handleVenueUpdate = (updated: any) => {
      if (updated?.id === venue.id) {
        setVenue((prev: any) => prev ? { ...prev, ...updated } : updated);
      }
    };
    socket.on('venue_update', handleVenueUpdate);

    return () => {
      socket.off('venue_update', handleVenueUpdate);
    };
  }, [socket, venue?.id, user?.id]);

  const handleReact = async () => {
    if (!user || !venue) return;
    fetch(`${API_URL}/api/venues/${venue.id}/react`, {
      method: 'POST', headers: getAuthHeaders(),
    }).catch(() => {});
  };

  const checkUserLocation = async () => {
    // Demo mode: bypass GPS, always in geofence
    if (isDemoMode) {
      setIsWithinGeofence(true);
      setGpsLocked(true);
      setUserLocation({ lat: 6.4316, lng: 3.4223 });
      setVenueGeofence(id ?? null, venue?.name ?? null, venue?.coordinates ?? null, true);
      return;
    }

    setCheckingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setCheckingLocation(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const coords = {
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      };
      setUserLocation(coords);

      if (venue) {
        const distance = calculateDistance(
          coords.lat, coords.lng,
          venue.coordinates.lat, venue.coordinates.lng
        );
        const venueRadius = venue.geofence_radius_m || 100;
        const within = distance <= venueRadius;
        setIsWithinGeofence(within);
        setGpsLocked(within);
        setVenueGeofence(venue.id, venue.name, venue.coordinates, within);
      }
    } catch (error) {
      console.error('Error getting location:', error);
    }
    setCheckingLocation(false);
  };

  const handleGetDirections = () => {
    if (!venue) return;
    recordDirectionClick(venue.id);
    analytics.track(EVENT.VENUE_DIRECTIONS, { venue_id: venue.id, venue_name: venue.name, area: (venue as any).area });
    
    const { lat, lng } = venue.coordinates;
    const label = encodeURIComponent(venue.name);
    
    // Native deep links for map apps
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=${label}`,
    });
    
    Linking.openURL(url as string);
  };

  // Persona identity reinforcement — fires after a successful rating
  const PERSONA_MESSAGES: Record<string, Record<string, string>> = {
    turn_up:    { club: 'Turn Up certified', bar: 'The scene knows you', concert: 'You caught the wave', default: 'Turn Up sensor on' },
    grown_sexy: { lounge: 'Classic Luxe taste', restaurant: 'Refined as always', bar: "Curated. That's the Luxe way", default: 'The Luxe eye never misses' },
    culture:    { concert: 'Pure culture alignment', default: 'Culture documented' },
    chill_set:  { restaurant: 'Smooth operator', lounge: 'Easy living', default: 'Low-key, high taste' },
  };
  const showPersonaToast = (persona: string | null, venueType: string | null) => {
    const map = persona ? PERSONA_MESSAGES[persona] : null;
    const msg = map ? (map[venueType ?? ''] ?? map['default'] ?? null) : 'Your signal is live';
    if (!msg) return;
    setPersonaToast(msg);
    personaToastAnim.setValue(0);
    Animated.sequence([
      Animated.timing(personaToastAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(2000),
      Animated.timing(personaToastAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => setPersonaToast(null));
  };

  // The Call: how many conviction stakes this scout has left tonight.
  const [callsRemaining, setCallsRemaining] = useState(0);
  const refreshCalls = React.useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/me/calls`, { headers: getAuthHeaders() });
      if (!r.ok) return;
      const d = await r.json();
      setCallsRemaining(d.remaining ?? 0);
    } catch {
      // Not knowing means we simply do not offer the Call. Never guess a budget.
      setCallsRemaining(0);
    }
  }, []);
  useEffect(() => { refreshCalls(); }, [refreshCalls]);

  // Prompt cadence: the app asks on the scout's chosen rhythm instead of
  // asking them to remember. All the guards are applied server side.
  const [promptPlan, setPromptPlan] = useState<any>(null);
  useEffect(() => {
    if (!venue?.id) return;
    let cancelled = false;
    const load = async () => {
      try {
        const r = await fetch(`${API_URL}/api/venues/${venue.id}/prompt-plan`, {
          headers: getAuthHeaders(),
        });
        if (!r.ok || cancelled) return;
        const plan = await r.json();
        if (!cancelled) setPromptPlan(plan);
      } catch {
        // Leave it null: the card falls back to its own timing rather than
        // showing nothing.
      }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [venue?.id]);

  const handleSubmitRating = async (data: {
    energy: 'quiet' | 'chill' | 'warming' | 'lit' | 'peak';
    capacity: 'sparse' | 'vibrant' | 'full';
    gate: 'clear' | 'slow' | 'blocked';
    venueSpecific?: string;
    photoBase64?: string;
    staked?: boolean;
  }) => {
    if (!user || !venue) return;

    try {
      let cloutEarned = 10;

      if (isDemoMode) {
        // Use store's submitRating so demo cooldown is tracked
        const { submitRating } = useVibeStore.getState();
        const result = await submitRating(
          venue.id, data.energy as any, data.capacity, data.gate,
          { lat: userLocation?.lat || 0, lng: userLocation?.lng || 0 },
          data.photoBase64,
          data.staked,
        );
        cloutEarned = result.clout_earned || 15;
      } else {
        // A reading needs a real position. Sending 0,0 in its place claimed a
        // location the phone never had.
        if (!userLocation) {
          throw new Error('Turn on location to rate. A reading has to come from inside the venue.');
        }
        const response = await fetch(`${API_URL}/api/ratings`, {
          method: 'POST',
          headers: useVibeStore.getState().getAuthHeaders(),
          body: JSON.stringify({
            user_id: user.id,
            venue_id: venue.id,
            energy: data.energy,
            capacity: data.capacity,
            gate: data.gate,
            venue_specific: data.venueSpecific,
            photo_base64: data.photoBase64,
            coordinates: { lat: userLocation.lat, lng: userLocation.lng },
            staked: !!data.staked,
          }),
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.detail || 'Failed to submit rating');
        }
        const result = await response.json();
        cloutEarned = result.clout_earned || 10;
      }

      const hasPhoto = !!data.photoBase64;
      updateUserClout(hasPhoto ? cloutEarned + 5 : cloutEarned);
      setLastRatedVenueId(venue.id);
      setLastCloutEarned(cloutEarned);
      setLastHadPhoto(hasPhoto);
      setShowRateModal(false);
      setShowSuccessAnimation(true);
      setSessionBoltCount(prev => prev + 1);
      // Persona identity reinforcement
      showPersonaToast(vibePersona, venue?.venue_type ?? null);
      // Show ResonancePrompt 2s after success animation clears
      setTimeout(() => setShowResonance(true), 2000);

      // Refresh rating status so modal shows cooldown next open
      const updatedStatus = await getUserRatingStatus(venue.id);
      setRatingStatus(updatedStatus);
      refreshCalls();

    } catch (error: any) {
      console.error('Rating error:', error);
      throw error;
    }
  };

  const handleSuccessAnimationComplete = () => {
    setShowSuccessAnimation(false);
    // Navigate back to map with venue highlighted
    router.push({
      pathname: '/',
      params: { 
        highlightVenue: venue?.id,
        showRatedGlow: 'true',
      }
    });
  };

  const getVibeState = (score: number, capacity: string): string =>
    ENERGY_LABELS[energyStateFor(score, capacity)];

  const now = new Date();
  const isVibePlus = !!(
    user?.is_vibe_plus &&
    (!user?.vibe_plus_expires_at || new Date(user.vibe_plus_expires_at) > now)
  );

const getVibeColor = (score: number, capacity = 'sparse') =>
    ENERGY_COLORS[energyStateFor(score, capacity)];

  // When a scout last confirmed the room with a photo. Only said when there is
  // one: the demo has no snapshot time, so it says nothing rather than invent one.
  const getSnapshotTimeAgo = () => {
    if (!venue?.last_snapshot_time) return '';
    const diffMins = Math.floor((Date.now() - new Date(venue.last_snapshot_time).getTime()) / 60000);
    if (diffMins < 1) return 'Scout photo just now';
    if (diffMins < 60) return `Scout photo ${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Scout photo ${diffHours}h ago`;
    return `Scout photo ${Math.floor(diffHours / 24)} days ago`;
  };

  const getPlaceholderImage = () => {
    // Consistent image per venue based on id
    const hash = venue?.id?.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0) || 0;
    return CLUB_PLACEHOLDERS[hash % CLUB_PLACEHOLDERS.length];
  };

  const showTooltip = () => {
    setShowGeofenceTooltip(true);
    Animated.sequence([
      Animated.timing(tooltipAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(3000),
      Animated.timing(tooltipAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => setShowGeofenceTooltip(false));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {/* Back button row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>
          <SkeletonLoader width={36} height={36} borderRadius={18} />
        </View>
        {/* Hero block */}
        <SkeletonLoader width="100%" height={220} borderRadius={0} />
        <View style={{ paddingHorizontal: 16, paddingTop: 16, gap: 10 }}>
          {/* Venue name + score */}
          <SkeletonLoader width="65%" height={22} borderRadius={6} />
          <SkeletonLoader width="40%" height={14} borderRadius={4} />
          {/* Action chips row */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <SkeletonLoader width={80} height={32} borderRadius={16} />
            <SkeletonLoader width={80} height={32} borderRadius={16} />
            <SkeletonLoader width={80} height={32} borderRadius={16} />
          </View>
          {/* Cards */}
          <SkeletonLoader width="100%" height={110} borderRadius={14} style={{ marginTop: 8 }} />
          <SkeletonLoader width="100%" height={90} borderRadius={14} />
          <SkeletonLoader width="100%" height={90} borderRadius={14} />
        </View>
      </SafeAreaView>
    );
  }

  if (!venue) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={ed.inkFaint} />
          <Text style={styles.errorText}>Venue not found</Text>
          <TouchableOpacity style={styles.backButtonLarge} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
            <Text style={styles.backButtonText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const vibeColor = getVibeColor(venue.current_vibe_score, venue.capacity_level ?? 'sparse');
  const vibeStateLabel = getVibeState(venue.current_vibe_score, venue.capacity_level ?? 'sparse');
  // `!= null`: a venue without the field has no pulse drop (undefined used to count as one).
  const hasPulseDrop = venue.active_pulse_tier != null;
  // A reading backs the number, the crowd, the door and the trend. The demo
  // walks a fully read city; live with no scout reading shows none of them.
  const hasReading = isDemoMode || heroSource !== 'none';
  const scene = edScene[(venue as any).venue_type] ?? edScene[(venue as any).kind] ?? null;
  const velocityWord = venue.vibe_velocity === 'heating_up' ? 'Heating up'
    : venue.vibe_velocity === 'cooling_down' ? 'Cooling down' : 'Steady';
  const crowdWord = venue.capacity_level === 'full' ? 'Packed' : venue.capacity_level === 'vibrant' ? 'Filling up' : 'Plenty of room';
  const doorWord = venue.gate_level === 'blocked' ? 'Long queue' : venue.gate_level === 'slow' ? 'Short wait' : 'Walk in';
  const snapshotAgo = getSnapshotTimeAgo();
  const canRateNow = !!user && (isWithinGeofence || isDemoMode) && (ratingStatus?.can_rate || isDemoMode);
  const showCheckin = (isWithinGeofence || isDemoMode) && !!user;
  const checkedInHere = activeCheckin?.venue_id === venue?.id;

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >

        {/* ====== HERO: photo, scene, name, the reading ====== */}
        <View style={styles.heroContainer}>
          <Image
            source={{ uri: eventCoverUrl((venue as any).cover_image_url) || venue.last_snapshot_url || placePhoto?.url || getPlaceholderImage() }}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(10,9,13,0.35)', 'rgba(10,9,13,0)', 'rgba(10,9,13,0.75)', ed.bg]}
            locations={[0, 0.25, 0.7, 1]}
            style={StyleSheet.absoluteFillObject}
          />

          {/* Google requires its photos to carry the author's name. */}
          {!venue.last_snapshot_url && placePhoto && (
            <Text style={styles.heroPhotoCredit} numberOfLines={1}>
              Photo{placePhoto.attributions.length
                ? `: ${placePhoto.attributions.map((a) => a.name).join(', ')}`
                : ''} · Google
            </Text>
          )}

          {/* Top row: back on the left, share, save and alerts on the right */}
          <View style={styles.heroTopRow}>
            <TouchableOpacity style={styles.heroIconBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={22} color={ed.ink} />
            </TouchableOpacity>
            <View style={styles.heroActionsRow}>
              <TouchableOpacity style={styles.heroIconBtn} onPress={handleShare} accessibilityRole="button" accessibilityLabel="Share venue">
                <Ionicons name="share-outline" size={20} color={ed.ink} />
              </TouchableOpacity>
              {isAuthenticated && (
                <TouchableOpacity style={styles.heroIconBtn} onPress={handleToggleLobby} accessibilityRole="button" accessibilityLabel={inLobby ? 'Remove from your lobby' : 'Save to your lobby'}>
                  <Ionicons name={inLobby ? 'bookmark' : 'bookmark-outline'} size={20} color={inLobby ? ed.gold : ed.ink} />
                </TouchableOpacity>
              )}
              {isAuthenticated && (
                <TouchableOpacity style={styles.heroIconBtn} onPress={() => setShowAlertModal(true)} accessibilityRole="button" accessibilityLabel="Venue alerts">
                  <Ionicons name={venueAlerts.length > 0 ? 'notifications' : 'notifications-outline'} size={20} color={venueAlerts.length > 0 ? ed.gold : ed.ink} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        <View style={styles.head}>
          {/* Scene, area and the marks a person or the signal has earned */}
          <View style={styles.tagRow}>
            {scene && (
              <View style={styles.sceneTag}>
                <Ionicons name={scene.icon as any} size={13} color={scene.accent} />
                <Text style={[styles.sceneTagText, { color: scene.accent }]}>{scene.label}</Text>
              </View>
            )}
            {!!venue.area && <Text style={styles.areaText} numberOfLines={1}>{venue.area}</Text>}
            {venueIsCertified(venue) && <CertifiedPill />}
            {venue.vibe_certified && <CertifiedBadge compact />}
            {venue.is_verified && (
              <View style={styles.verifiedPill}>
                <Ionicons name="checkmark-circle-outline" size={13} color={ed.inkSoft} />
                <Text style={styles.verifiedText}>Verified venue</Text>
              </View>
            )}
          </View>

          <Text style={[styles.heroVenueName, venue.name?.length > 18 && { fontSize: 34, lineHeight: 38 }]} numberOfLines={2}>
            {venue.name}
          </Text>

          {/* The reading. Only a scouts' reading is the energy; the demo's
              sample says so quietly; no reading says so plainly. */}
          {hasReading && heroSource !== 'none' ? (
            <View style={styles.scoreRow}>
              <Text style={[styles.scoreNumber, { color: vibeColor }]}>{Math.round(venue.current_vibe_score)}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.statePill}>
                  <View style={[styles.stateDot, { backgroundColor: vibeColor }]} />
                  <Text style={[styles.stateText, { color: vibeColor }]} numberOfLines={1}>
                    {vibeStateLabel} · {velocityWord}
                  </Text>
                </View>
                <Text style={styles.scoreCaption} numberOfLines={1}>
                  {heroSource === 'demo'
                    ? 'Sample reading'
                    : (venue.active_scouts ?? 0) > 0
                      ? `${venue.active_scouts} scout${venue.active_scouts !== 1 ? 's' : ''}${venue.last_rated_mins_ago != null ? ` · ${venue.last_rated_mins_ago <= 1 ? 'just now' : `${venue.last_rated_mins_ago}m ago`}` : ''}`
                      : 'From scouts inside'}
                </Text>
              </View>
              {venueCheckinCount > 0 && (
                <>
                  <View style={styles.vline} />
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.hereNumber}>{venueCheckinCount}</Text>
                    <Text style={styles.scoreCaption}>here now</Text>
                  </View>
                </>
              )}
            </View>
          ) : (
            <View style={styles.scoreRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.noReadingTitle}>No reading yet</Text>
                <Text style={styles.scoreCaption}>A score appears the moment a scout inside taps in.</Text>
              </View>
              {venueCheckinCount > 0 && (
                <>
                  <View style={styles.vline} />
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.hereNumber}>{venueCheckinCount}</Text>
                    <Text style={styles.scoreCaption}>here now</Text>
                  </View>
                </>
              )}
            </View>
          )}

          {snapshotAgo ? <Text style={styles.snapshotText}>{snapshotAgo}</Text> : null}

          {/* Pulse drop: a promoted night, marked quietly in gold */}
          {hasPulseDrop && (
            <View style={styles.pulseDropRow}>
              <Ionicons name="sparkles-outline" size={13} color={ed.gold} />
              <Text style={styles.pulseDropText}>Pulse drop running tonight</Text>
            </View>
          )}
        </View>

        {/* ====== AFTERGLOW SLOT (reserved, SCREEN_MAP.md problem 5) ======
            Once an event has ended, "How it went" and "Give verdict" sit here,
            straight under the hero and above the scene module. Added after the
            G8 merge; keep this spot free when restyling. */}

        {/* ====== SCENE MODULE: the set, the service, the crowd (G5) ====== */}
        <ErrorBoundary label="Scene module">
          <SceneModule venue={venue} isDemoMode={isDemoMode} hasReading={hasReading} />
        </ErrorBoundary>

        {/* ====== EVENT DETAILS (what the host added) ====== */}
        {(venue as any).kind === 'event' && (
          <ErrorBoundary label="Event details">
            <EventDetails event={venue as any} />
          </ErrorBoundary>
        )}

        {/* ====== WHEN TO LEAVE (ticketed events) ======
            The ticket holder has already decided to go, so the first thing they
            need is timing. Door-entry events skip this and show the reading. */}
        {(venue as any)?.event?.promise === 'timing' && (
          <ErrorBoundary label="When to leave">
            <WhenToLeaveCard venueId={venue.id} />
          </ErrorBoundary>
        )}

        {/* ====== YOU'RE IN ====== */}
        {isWithinGeofence && (
          <Animated.View style={[styles.checkinBanner, {
            opacity: checkinBannerAnim,
            transform: [{ translateY: checkinBannerAnim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
          }]}>
            <Animated.View style={[styles.checkinBannerDot, { opacity: checkinDotAnim }]} />
            <Text style={styles.checkinBannerText}>
              You're in
              {checkinMinutes > 0 ? ` · ${checkinMinutes} min` : ' · just arrived'}
              {venueCheckinCount > 0 ? ` · ${venueCheckinCount} here` : ''}
            </Text>
          </Animated.View>
        )}

        {/* ====== STORIES ====== */}
        {venueStories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.storyScroll}
            style={{ marginTop: 16 }}
          >
            {venueStories.map((story, i) => (
              <StoryBubble
                key={story.id}
                username={story.username}
                onPress={() => {
                  setSelectedStoryIndex(i);
                  setShowStoryViewer(true);
                }}
              />
            ))}
          </ScrollView>
        )}

        {/* ====== AT A GLANCE: crowd, door, entry, tables ====== */}
        <View style={styles.tileGrid}>
          <TouchableOpacity style={styles.tile} activeOpacity={0.8} onPress={() => setActiveTab('intel')} accessibilityRole="button" accessibilityLabel={`Crowd: ${hasReading ? crowdWord : 'no reading yet'}. Open Intel`}>
            <View style={styles.tileHead}>
              <Ionicons name="people-outline" size={14} color={ed.inkFaint} />
              <Text style={styles.tileKicker}>Crowd</Text>
            </View>
            <Text style={[styles.tileValue, !hasReading && styles.tileValueMuted]}>{hasReading ? crowdWord : 'No reading yet'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tile} activeOpacity={0.8} onPress={() => setActiveTab('intel')} accessibilityRole="button" accessibilityLabel={`Door: ${hasReading ? doorWord : 'no reading yet'}. Open Intel`}>
            <View style={styles.tileHead}>
              <Ionicons name="enter-outline" size={14} color={ed.inkFaint} />
              <Text style={styles.tileKicker}>Door</Text>
            </View>
            <Text style={[styles.tileValue, !hasReading && styles.tileValueMuted]}>{hasReading ? doorWord : 'No reading yet'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tile} activeOpacity={0.8} onPress={() => setShowBookingModal(true)} accessibilityRole="button" accessibilityLabel={`Entry ${venue.entry_fee || 'free'}. Open booking`}>
            <View style={styles.tileHead}>
              <Ionicons name="ticket-outline" size={14} color={ed.inkFaint} />
              <Text style={styles.tileKicker}>Entry</Text>
            </View>
            <Text style={styles.tileValue} numberOfLines={1}>{venue.entry_fee || 'Free'}</Text>
            <Text style={styles.tileSub}>Book or reserve</Text>
          </TouchableOpacity>
          <View style={styles.tile}>
            <View style={styles.tileHead}>
              <Ionicons name="restaurant-outline" size={14} color={ed.inkFaint} />
              <Text style={styles.tileKicker}>Tables</Text>
            </View>
            <Text style={styles.tileValue}>{venue.tables_available ? 'Available' : 'Full tonight'}</Text>
          </View>
        </View>

        {/* ====== VIIBE CERTIFIED (the automatic energy mark) ====== */}
        {venue.viibe_certified && (
          <View style={styles.viibeBar}>
            <Ionicons name="ribbon-outline" size={14} color={ed.gold} />
            <Text style={styles.viibeBarText}>Viibe Certified: peak energy, saturated signal</Text>
          </View>
        )}

        {/* ====== TABS ====== */}
        <View style={styles.tabBar} accessibilityRole="tablist">
          {([
            { key: 'now',   label: 'Now' },
            { key: 'intel', label: 'Intel' },
            { key: 'crew',  label: 'Crew' },
            { key: 'info',  label: 'Info' },
          ] as const).map(tab => {
            const on = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabItem}
                // haptic: none (navigation within the page)
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.7}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={tab.label}
              >
                <Text style={[styles.tabLabel, on && styles.tabLabelActive]}>{tab.label}</Text>
                <View style={[styles.tabUnderline, !on && { backgroundColor: 'transparent' }]} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ====== TAB CONTENT ====== */}
        <View style={styles.tabContent}>

          {/* NOW TAB */}
          {activeTab === 'now' && (
            <>
              {/* The reading, in full: where it sits on the ladder and what backs it */}
              {(() => {
                const state = energyStateFor(venue.current_vibe_score, venue.capacity_level ?? 'sparse');
                const at = ENERGY_ORDER.indexOf(state);
                return (
                  <TouchableOpacity
                    style={styles.readingCard}
                    onPress={() => setShowRateModal(true)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={hasReading ? `Reading ${Math.round(venue.current_vibe_score)}, ${vibeStateLabel}. Rate the Viibe` : 'No reading yet. Rate the Viibe'}
                  >
                    <View style={styles.readingHead}>
                      <Text style={styles.sectionKicker}>The reading</Text>
                      <Text style={styles.readingHint}>Tap to rate</Text>
                    </View>

                    {hasReading ? (
                      <>
                        <View style={styles.ladder}>
                          {ENERGY_ORDER.map((s, i) => (
                            <View key={s} style={styles.ladderCol}>
                              <View style={[styles.ladderSeg, i <= at && { backgroundColor: ENERGY_COLORS[s] }]} />
                              <Text style={[styles.ladderLabel, i === at && { color: ENERGY_COLORS[s], fontWeight: '700' }]}>
                                {ENERGY_LABELS[s].charAt(0) + ENERGY_LABELS[s].slice(1).toLowerCase()}
                              </Text>
                            </View>
                          ))}
                        </View>

                        {/* Score transparency */}
                        {(() => {
                          const scouts = venue.active_scouts ?? 0;
                          const minsAgo = venue.last_rated_mins_ago;
                          const conf = venue.score_confidence ?? 'low';
                          if (scouts === 0) return null;
                          const confColor = conf === 'high' ? ed.success : conf === 'medium' ? ed.gold : ed.inkFaint;
                          const confLabel = conf === 'high' ? 'High confidence' : conf === 'medium' ? 'Mid confidence' : 'Low confidence';
                          const minsLabel = minsAgo != null ? (minsAgo <= 1 ? 'just now' : `${minsAgo}m ago`) : '';
                          return (
                            <View style={styles.factLine}>
                              <View style={[styles.factDot, { backgroundColor: confColor }]} />
                              <Text style={styles.factText}>
                                {scouts} scout{scouts !== 1 ? 's' : ''}{minsLabel ? ` · ${minsLabel}` : ''}{' · '}
                                <Text style={{ color: confColor }}>{confLabel}</Text>
                              </Text>
                            </View>
                          );
                        })()}
                      </>
                    ) : (
                      <Text style={styles.readingEmpty}>
                        Nobody inside has rated it yet tonight. Be the first: a reading needs you at the venue.
                      </Text>
                    )}

                    {/* Reading expiry countdown: decay honesty, made visible.
                        With no reading, the empty line above already says so. */}
                    {hasReading && <FreshnessCountdown lastRatedMinsAgo={venue.last_rated_mins_ago} />}

                    {/* Peak countdown: when should I actually be here */}
                    <View style={{ marginTop: 12 }}>
                      <PeakCountdown forecast={(venue as any).peak_forecast} />
                    </View>

                    {/* AI-04: Comparative framing */}
                    {comparative && comparative.label !== 'no_history' && comparative.framing && (
                      <View style={styles.factLine}>
                        <Ionicons
                          name={comparative.label === 'hotter' ? 'trending-up' : comparative.label === 'cooler' ? 'trending-down' : 'remove'}
                          size={14}
                          color={comparative.label === 'hotter' ? ENERGY_COLORS.lit : comparative.label === 'cooler' ? ENERGY_COLORS.chill : ed.inkFaint}
                        />
                        <Text style={styles.factText}>{comparative.framing}</Text>
                      </View>
                    )}

                    {/* Scout consensus */}
                    {(venue.consensus_count ?? 0) >= 2 && venue.consensus_label !== 'insufficient' && (
                      <View style={styles.factLine}>
                        <Ionicons name={venue.consensus_label === 'mixed' ? 'git-compare-outline' : 'checkmark-done-outline'} size={14} color={ed.inkSoft} />
                        <Text style={styles.factText}>
                          {venue.consensus_label === 'mixed'
                            ? `${venue.consensus_count} scouts, mixed reads right now`
                            : `${venue.consensus_count} scouts agree: ${venue.consensus_label}`}
                        </Text>
                      </View>
                    )}

                    {/* Scouts still here */}
                    {(venue.long_dwell_count ?? 0) > 0 && (
                      <View style={styles.factLine}>
                        <Ionicons name="time-outline" size={14} color={ed.inkSoft} />
                        <Text style={styles.factText}>
                          {venue.long_dwell_count} scout{(venue.long_dwell_count ?? 0) !== 1 ? 's' : ''} still here after 30 min
                        </Text>
                      </View>
                    )}

                    {/* The last 20 minutes, in words. Only said over a reading. */}
                    {hasReading && venue.venue_narrative ? (
                      <View style={styles.narrative}>
                        <Text style={styles.narrativeKicker}>Last 20 min</Text>
                        <Text style={styles.narrativeText}>{venue.venue_narrative}</Text>
                      </View>
                    ) : venueCheckinCount > 0 ? (
                      <Text style={[styles.factText, { marginTop: 12 }]}>
                        {venueCheckinCount} scouts here tonight
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })()}

              {/* Emoji Pulse and Vibe Momentum carry the page's 20px gutter
                  themselves; wrapping them in contentPad as well put them
                  40px in, narrower than every card around them. */}
              <ErrorBoundary label="Emoji Pulse">
                <EmojiPulse
                  venueId={venue.id}
                  isDemoMode={isDemoMode}
                />
              </ErrorBoundary>

              <ErrorBoundary label="Viibe Momentum">
                <VibeMomentum
                  venueId={venue.id}
                  isDemoMode={isDemoMode}
                />
              </ErrorBoundary>

              {/* Scout Pressure Chip */}
              <ErrorBoundary label="Scout Pressure">
                <ScoutPressureChip
                  venueId={venue.id}
                  isDemoMode={isDemoMode}
                  style={{ marginHorizontal: 20, marginBottom: 10 }}
                />
              </ErrorBoundary>

              {/* Venue Intent Bar */}
              {id && <VenueIntentBar venueId={id} venueName={venue?.name} />}
            </>
          )}

          {/* INTEL TAB */}
          {activeTab === 'intel' && (
            <View style={styles.contentPad}>
              {id && (
                <ErrorBoundary label="Arrival Intel">
                  <ArrivalIntelCard venueId={id} isDemoMode={isDemoMode} />
                </ErrorBoundary>
              )}
              {id && (
                <ErrorBoundary label="Crowd">
                  <CrowdCompositionBar venueId={id} isDemoMode={isDemoMode} />
                </ErrorBoundary>
              )}
              {venueTimeline.length > 0 && (
                <ErrorBoundary label="Timeline">
                  <VibeTimeline timeline={venueTimeline} peakHour={timelinePeakHour} />
                </ErrorBoundary>
              )}
              {id && (
                <ErrorBoundary label="Forecast">
                  <VibeForecast venueId={id} />
                </ErrorBoundary>
              )}
            </View>
          )}

          {/* CREW TAB */}
          {activeTab === 'crew' && (
            <View style={styles.contentPad}>
              {id && isFeatureEnabled('top_scouts') && (
                <ErrorBoundary label="Top Scouts">
                  <TopScoutsCard venueId={id} />
                </ErrorBoundary>
              )}
            </View>
          )}

          {/* INFO TAB */}
          {activeTab === 'info' && (
            <>
              {venue.active_campaign_multiplier && (
                <View style={styles.contentPad}>
                  <CampaignBadge multiplier={venue.active_campaign_multiplier} expiresAt={venue.active_campaign_expires} />
                </View>
              )}
              {venue.vibe_certified && (
                <View style={styles.contentPad}>
                  <CertifiedBadge score={venue.certification_score} />
                </View>
              )}

              {/* Actions */}
              <View style={styles.listBlock}>
                <TouchableOpacity style={styles.listRow} onPress={handleGetDirections} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Get directions">
                  <View style={styles.listIcon}><Ionicons name="navigate-outline" size={18} color={ed.ink} /></View>
                  <Text style={styles.listTitle}>Get directions</Text>
                  <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
                </TouchableOpacity>
                {isAuthenticated && (
                  <TouchableOpacity style={styles.listRow} onPress={() => setShowBookingModal(true)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Reserve a table">
                    <View style={styles.listIcon}><Ionicons name="calendar-outline" size={18} color={ed.ink} /></View>
                    <Text style={styles.listTitle}>Reserve a table</Text>
                    <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Venue details */}
              <Text style={styles.sectionTitle}>Venue details</Text>
              <View style={styles.listBlock}>
                {([
                  { icon: 'location-outline', label: 'Address', value: venue.address },
                  { icon: 'map-outline', label: 'Area', value: [venue.area, venue.city ? venue.city.charAt(0).toUpperCase() + venue.city.slice(1) : null].filter(Boolean).join(' · ') },
                  { icon: 'ticket-outline', label: 'Entry', value: venue.entry_fee || 'Free' },
                  { icon: 'musical-notes-outline', label: 'Music', value: venue.music_genre || 'Mixed' },
                  { icon: 'restaurant-outline', label: 'Tables', value: venue.tables_available ? 'Available' : 'Full tonight' },
                  { icon: 'people-outline', label: 'Crowd', value: hasReading ? crowdWord : 'No reading yet' },
                  { icon: 'enter-outline', label: 'Entry queue', value: hasReading ? doorWord : 'No reading yet' },
                ] as const).map((r) => (
                  <View key={r.label} style={styles.listRow}>
                    <View style={styles.listIcon}><Ionicons name={r.icon} size={18} color={ed.inkSoft} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listLabel}>{r.label}</Text>
                      <Text style={styles.listValue} numberOfLines={2}>{r.value}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Your status */}
              <Text style={styles.sectionTitle}>Your status</Text>
              <View style={styles.listBlock}>
                <View style={styles.listRow}>
                  <Animated.View style={[styles.listIcon, { transform: [{ scale: isWithinGeofence ? pulseAnim : 1 }] }]}>
                    <Ionicons name={isWithinGeofence ? 'location' : 'location-outline'} size={18} color={isWithinGeofence ? ed.success : ed.inkSoft} />
                  </Animated.View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listLabel}>Location</Text>
                    <Text style={[styles.listValue, isWithinGeofence && { color: ed.success }]}>
                      {checkingLocation ? 'Checking where you are' : isWithinGeofence ? 'At the venue' : `Be within ${venue?.geofence_radius_m || 100}m to rate`}
                    </Text>
                  </View>
                  {checkingLocation && <ActivityIndicator size="small" color={ed.pink} />}
                </View>

                {user && ratingStatus && (
                  <View style={styles.listRow}>
                    <View style={styles.listIcon}>
                      <Ionicons name={ratingStatus.can_rate ? 'flash-outline' : 'time-outline'} size={18} color={ratingStatus.can_rate ? ed.pink : ed.inkSoft} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listLabel}>Rating</Text>
                      <Text style={styles.listValue}>
                        {ratingStatus.is_correction_available ? 'Correction available' : ratingStatus.can_rate ? 'Ready to rate' : 'Limit reached'}
                      </Text>
                    </View>
                    <View style={styles.countPill}>
                      <Text style={styles.countPillText}>{ratingStatus.ratings_count} of 2</Text>
                    </View>
                  </View>
                )}

                {user && isWithinGeofence && (
                  <TouchableOpacity
                    style={styles.listRow}
                    onPress={handleGhostCheckin}
                    disabled={checkinLoading}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={checkedInHere ? 'Checked in. Tap to check out' : 'Ghost check in'}
                  >
                    <View style={styles.listIcon}>
                      <Ionicons name={checkedInHere ? 'radio-button-on' : 'radio-button-off'} size={18} color={checkedInHere ? ed.success : ed.inkSoft} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listLabel}>Check-in</Text>
                      <Text style={[styles.listValue, checkedInHere && { color: ed.success }]}>
                        {checkinLoading ? 'Updating' : checkedInHere ? "You're here (ghost mode)" : 'Tap to ghost check in'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Geofence Tooltip */}
              {showGeofenceTooltip && (
                <Animated.View style={[styles.tooltip, { opacity: tooltipAnim }]}>
                  <Ionicons name="location-outline" size={16} color={ed.ink} />
                  <Text style={styles.tooltipText}>You must be at the venue to rate it</Text>
                </Animated.View>
              )}
            </>
          )}
        </View>

        {/* ====== SCOUT PULSE / NARRATIVE INDICATOR ====== */}
        {venue && hasReading && (venue.venue_narrative || venueCheckinCount > 1) && (
          <View style={styles.scoutPulseRow}>
            <Animated.View style={[styles.scoutPulseDot, {
              backgroundColor: vibeColor,
              opacity: pulseAnim.interpolate({ inputRange: [1, 1.3], outputRange: [0.5, 1] }),
            }]} />
            {venue.venue_narrative ? (
              <Text style={[styles.scoutPulseText, { flex: 1 }]} numberOfLines={1}>
                {venue.venue_narrative}
              </Text>
            ) : (
              <Text style={styles.scoutPulseText}>
                {venueCheckinCount} scouts pushing
                <Text style={styles.scoutPulseGap}>
                  {Math.round(venue.current_vibe_score) >= 85
                    ? ' · holding Peak'
                    : ` · ${85 - Math.round(venue.current_vibe_score)} pts to Peak`}
                </Text>
              </Text>
            )}
          </View>
        )}

        {/* ====== PERSONAL VENUE STATS (geofence only) ====== */}
        {(isWithinGeofence || isDemoMode) && id && venue && (
          <VenueInsiderPanel
            venueId={id}
            venueName={venue.name}
            vibeColor={vibeColor}
            isDemoMode={isDemoMode}
            authHeaders={getAuthHeaders()}
            userName={user?.call_name ?? user?.display_name ?? user?.username}
          />
        )}

        {/* ====== KEEP THE READING FRESH ====== */}
        {id && venue && (
          <View onLayout={e => { pulseLayoutY.current = e.nativeEvent.layout.y; }}>
            <ErrorBoundary label="Pulse Check">
              <PulseCheckCard
                venueId={id}
                cadenceMinutes={promptPlan?.cadence_minutes}
                promptDue={promptPlan?.due}
                energyLevel={venue.energy_level}
                lastRatedMinsAgo={(venue as any).last_rated_mins_ago}
                watchersNow={(venue as any).orbit?.watching_now}
                isInsideVenue={!!isInsideVenue}
                onRefreshed={() => { if (id) fetchVenue(id); }}
              />
            </ErrorBoundary>
          </View>
        )}

        {/* ====== VIBE REACTOR (optional) ====== */}
        {id && venue && (
          <>
            <TouchableOpacity
              style={styles.reactorToggle}
              onPress={() => setShowReactor(v => !v)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={showReactor ? 'Hide reactor' : 'Open reactor'}
            >
              <Ionicons name="flash-outline" size={16} color={ed.inkSoft} />
              <Text style={styles.reactorToggleText}>
                {showReactor ? 'Hide reactor' : 'Open reactor'}
              </Text>
              <Ionicons name={showReactor ? 'chevron-up' : 'chevron-down'} size={16} color={ed.inkFaint} />
            </TouchableOpacity>
            {showReactor && (
            <View style={styles.reactorWrap}>
              <ErrorBoundary label="Viibe Reactor">
                <View onLayout={e => { reactorLayoutY.current = e.nativeEvent.layout.y; }}>
                  <VibeReactor
                    venueId={id}
                    venueName={venue.name ?? ''}
                    venueCoordinates={venue.coordinates ?? null}
                    userLocation={userLocation}
                    isDemoMode={isDemoMode}
                    onElectric={(tc) => { setSurgeTapCount(tc); setShowSurgeCelebration(true); }}
                    onReact={handleReact}
                    onQuestSucceeded={(participants) => {
                      setSurgeTapCount(participants);
                      setShowSurgeCelebration(true);
                    }}
                  />
                </View>
              </ErrorBoundary>
            </View>
            )}
          </>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* ═══ GPS ready to rate ═══ */}
      {(isWithinGeofence || isDemoMode) && (
        <Animated.View style={[styles.readyToRateBanner, {
          opacity: readyBannerAnim,
          transform: [{ translateY: readyBannerAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
        }]}>
          <View style={styles.readyToRateRow}>
            <Animated.View style={[styles.readyToRateDot, { opacity: readyDotAnim }]} />
            <Text style={styles.readyToRateText}>Location confirmed. Ready to rate</Text>
          </View>
        </Animated.View>
      )}

      {/* ═══ Footer: one quiet action, one pink action ═══ */}
      <View style={[styles.stickyRateFooter, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
        {showCheckin ? (
          <TouchableOpacity
            style={[styles.footBtn, styles.footBtnGhost, checkedInHere && styles.footBtnChecked]}
            activeOpacity={0.8}
            // haptic: toggle (check in / out); success once the server confirms
            onPress={handleGhostCheckin}
            disabled={checkinLoading}
            accessibilityRole="button"
            accessibilityLabel={checkedInHere ? 'Checked in. Tap to check out' : 'Check in'}
          >
            <Ionicons name={checkedInHere ? 'checkmark-circle' : 'location-outline'} size={20} color={checkedInHere ? ed.success : ed.ink} />
            <Text style={styles.footBtnText}>
              {checkinLoading ? 'Updating' : checkedInHere ? 'Checked in' : 'Check in'}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.footBtn, styles.footBtnGhost]}
            activeOpacity={0.8}
            onPress={handleGetDirections}
            accessibilityRole="button"
            accessibilityLabel="Get directions"
          >
            <Ionicons name="navigate-outline" size={20} color={ed.ink} />
            <Text style={styles.footBtnText}>Directions</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.footBtn, canRateNow ? styles.footBtnPrimary : styles.footBtnGhost]}
          activeOpacity={0.8}
          onPress={() => {
            if (!user) { router.push('/profile'); }
            else if (!isWithinGeofence && !isDemoMode) {
              // haptic: warn (blocked: not at the venue yet)
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              checkUserLocation();
            } else {
              // haptic: tap (primary action)
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setShowRateModal(true);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={!user ? 'Sign in to rate' : !isWithinGeofence && !isDemoMode ? 'Get closer to rate' : canRateNow ? 'Rate the Viibe' : 'Rating limit reached'}
        >
          <Ionicons
            name={!user ? 'person-outline' : (!isWithinGeofence && !isDemoMode) ? 'location-outline' : 'flash-outline'}
            size={20}
            color={ed.ink}
          />
          <Text style={styles.footBtnText}>
            {!user ? 'Sign in to rate' : !isWithinGeofence && !isDemoMode ? 'Get closer' : ratingStatus?.can_rate || isDemoMode ? 'Rate the Viibe' : 'Limit reached'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Vibe+ Upgrade Modal */}
      <VibePlusModal
        visible={showVibePlusModal}
        onClose={() => setShowVibePlusModal(false)}
        onSuccess={() => {}}
      />

      <AmbientOptInModal
        visible={showAmbientModal}
        onAccept={handleAmbientAccept}
        onDecline={handleAmbientDecline}
      />

      {/* Booking Modal */}
      {venue && (
        <BookingModal
          visible={showBookingModal}
          onClose={() => setShowBookingModal(false)}
          venueId={venue.id}
          venueName={venue.name}
          authToken={user?.token ?? ''}
          isDemoMode={isDemoMode}
        />
      )}

      {/* Surge Celebration */}
      <SurgeCelebration
        visible={showSurgeCelebration}
        venueName={venue?.name ?? ''}
        tapCount={surgeTapCount}
        onDone={() => setShowSurgeCelebration(false)}
      />

      {/* First Scout Celebration */}
      <FirstScoutCelebration
        visible={showFirstScout}
        venueName={venue?.name ?? ''}
        onDismiss={() => setShowFirstScout(false)}
      />

      {/* Venue Energy Alert Modal */}
      <VenueAlertModal
        visible={showAlertModal}
        venueId={venue?.id ?? ''}
        venueName={venue?.name ?? ''}
        existingAlerts={venueAlerts}
        onClose={() => setShowAlertModal(false)}
        onSaved={(alert) => {
          setVenueAlerts(prev => {
            const idx = prev.findIndex(a => a.id === alert.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = alert;
              return next;
            }
            return [...prev, alert];
          });
        }}
        onDeleted={(id) => setVenueAlerts(prev => prev.filter(a => a.id !== id))}
      />

      {/* Resonance Prompt — post-rating quality annotation */}
      <ResonancePrompt
        visible={showResonance}
        venueName={venue?.name || ''}
        boltCount={sessionBoltCount}
        onSelect={(score) => {
          setShowResonance(false);
          if (!venue) return;
          fetch(`${API_URL}/api/venues/${venue.id}/resonance`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({
              score,
              bolt_count: sessionBoltCount,
              scene_mood: useVibeStore.getState().sceneMood ?? undefined,
            }),
          }).catch(() => {});
        }}
        onDismiss={() => setShowResonance(false)}
      />

      {/* Rate Vibe Modal */}
      <ErrorBoundary label="Rating">
        <RateVibeModal
          visible={showRateModal}
          onClose={() => setShowRateModal(false)}
          onSubmit={handleSubmitRating}
          venueName={venue?.name || ''}
          venueType={venue?.venue_type as any}
          isGpsVerified={isWithinGeofence || isDemoMode}
          callsRemaining={callsRemaining}
          geofenceRadius={venue?.geofence_radius_m || 100}
          cooldownRemainingSeconds={ratingStatus?.cooldown_remaining_seconds || 0}
          userClout={user?.clout_points || 0}
          onSkipCooldown={async (method) => {
            const result = await cooldownSkip(venue?.id || '', method);
            if (result.success) {
              const updatedStatus = await getUserRatingStatus(venue?.id || '');
              setRatingStatus(updatedStatus);
            }
            return result;
          }}
        />
      </ErrorBoundary>

      {/* Story Viewer Modal */}
      {venueStories.length > 0 && (
        <StoryViewer
          visible={showStoryViewer}
          stories={venueStories.map(s => ({
            id: s.id,
            username: s.username,
            scout_status: s.scout_status || 'regular',
            media_url: s.media_url || '',
            caption: s.caption || '',
            views: s.views || 0,
            created_at: s.created_at,
            venue_name: venue?.name || '',
          }))}
          initialIndex={selectedStoryIndex}
          onClose={() => setShowStoryViewer(false)}
        />
      )}

      {/* Success Animation */}
      <VibeSuccessAnimation
        visible={showSuccessAnimation}
        cloutEarned={lastCloutEarned}
        hasPhoto={lastHadPhoto}
        venueName={venue?.name || ''}
        onComplete={handleSuccessAnimationComplete}
      />

      {/* Check-in Celebration Overlay */}
      <CheckInCelebration
        visible={showCelebration}
        cloutEarned={20}
        emoji={'\u{1F525}'}
        onComplete={() => setShowCelebration(false)}
      />

      {/* Persona Identity Reinforcement Toast */}
      {personaToast && (
        <Animated.View
          style={[{
            position: 'absolute',
            bottom: 100,
            alignSelf: 'center',
            backgroundColor: ed.raised,
            borderWidth: 1,
            borderColor: ed.lineStrong,
            borderRadius: 24,
            paddingHorizontal: 20,
            paddingVertical: 10,
            opacity: personaToastAnim,
            transform: [{ translateY: personaToastAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
          }]}
          pointerEvents="none"
        >
          <Text style={{ color: ed.ink, fontSize: 15, fontWeight: '600' }}>{personaToast}</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // ====== BASE ======
  container: { flex: 1, backgroundColor: ed.bg },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 120 },

  // ====== ERROR / LOADING ======
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 32 },
  errorText: { ...edType.title },
  backButtonLarge: {
    height: 48, paddingHorizontal: 24, borderRadius: edRadius.pill,
    backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center',
  },
  backButtonText: { ...edType.bodyStrong },

  // ====== HERO ======
  heroContainer: { width: '100%', height: 300, position: 'relative', backgroundColor: ed.surface },
  heroImage: { width: '100%', height: '100%' },
  heroPhotoCredit: {
    position: 'absolute', top: 104, right: 16, maxWidth: '70%',
    fontSize: 11, color: ed.inkSoft, backgroundColor: 'rgba(10,9,13,0.55)',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden',
  },
  heroTopRow: {
    position: 'absolute', top: 48, left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  heroIconBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(10,9,13,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  heroActionsRow: { flexDirection: 'row', gap: 8 },

  // ====== HEAD (scene, name, reading) ======
  head: { paddingHorizontal: 20, marginTop: -56 },
  tagRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  sceneTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sceneTagText: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
  areaText: { fontSize: 13, color: ed.inkSoft, flexShrink: 1 },
  verifiedPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 9,
    borderRadius: edRadius.pill, backgroundColor: 'rgba(255,245,222,0.08)',
  },
  verifiedText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },
  heroVenueName: { ...edType.hero, marginTop: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  scoreNumber: { fontSize: 56, lineHeight: 58, fontWeight: '700', letterSpacing: -2 },
  statePill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stateDot: { width: 8, height: 8, borderRadius: 4 },
  stateText: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
  scoreCaption: { fontSize: 13, lineHeight: 18, color: ed.inkSoft, marginTop: 3 },
  vline: { width: 1, alignSelf: 'stretch', backgroundColor: ed.line },
  hereNumber: { fontSize: 20, lineHeight: 24, fontWeight: '700', color: ed.ink },
  noReadingTitle: { ...edType.title },
  snapshotText: { fontSize: 12, color: ed.inkFaint, marginTop: 10 },
  pulseDropRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  pulseDropText: { fontSize: 13, fontWeight: '600', color: ed.gold },

  // ====== YOU'RE IN ======
  checkinBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 16, paddingHorizontal: 16, height: 44,
    borderRadius: edRadius.md, backgroundColor: 'rgba(123,216,143,0.10)',
  },
  checkinBannerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ed.success },
  checkinBannerText: { fontSize: 13, fontWeight: '600', color: ed.success },

  // ====== STORIES ======
  storyScroll: { gap: 10, paddingHorizontal: 20 },

  // ====== AT A GLANCE TILES ======
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, marginTop: 16 },
  tile: {
    width: '48.5%', flexGrow: 1, flexBasis: '45%', minHeight: 84, padding: 14,
    borderRadius: edRadius.md, backgroundColor: ed.surface,
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileKicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', color: ed.inkFaint },
  tileValue: { fontSize: 20, lineHeight: 24, fontWeight: '700', color: ed.ink, marginTop: 8 },
  tileValueMuted: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: ed.inkSoft },
  tileSub: { fontSize: 12, color: ed.inkFaint, marginTop: 2 },

  // ====== VIIBE CERTIFIED (energy mark) ======
  viibeBar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 20, marginTop: 14 },
  viibeBarText: { fontSize: 13, fontWeight: '600', color: ed.gold },

  // ====== SECTION HEADINGS ======
  sectionKicker: { ...edType.kicker },
  sectionTitle: { ...edType.title, paddingHorizontal: 20, marginTop: 32, marginBottom: 4 },

  // ====== TABS ======
  tabBar: {
    flexDirection: 'row', gap: 24, marginTop: 28, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: ed.line,
  },
  tabItem: { minHeight: 44, paddingTop: 12, alignItems: 'stretch' },
  tabLabel: { fontSize: 15, fontWeight: '600', color: ed.inkFaint, textAlign: 'center' },
  tabLabelActive: { color: ed.ink },
  tabUnderline: { height: 2, borderRadius: 1, backgroundColor: ed.pink, marginTop: 11 },

  // ====== TAB CONTENT ======
  tabContent: { paddingTop: 8 },
  contentPad: { paddingHorizontal: 20 },

  // ====== THE READING (Now tab) ======
  readingCard: {
    marginHorizontal: 16, marginTop: 12, marginBottom: 16, padding: 18,
    borderRadius: edRadius.md, backgroundColor: ed.surface,
  },
  readingHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  readingHint: { fontSize: 13, fontWeight: '600', color: ed.inkFaint },
  readingEmpty: { ...edType.body, marginTop: 10 },
  ladder: { flexDirection: 'row', gap: 4, marginTop: 14 },
  ladderCol: { flex: 1 },
  ladderSeg: { height: 6, borderRadius: 3, backgroundColor: ed.raised },
  ladderLabel: { fontSize: 11, color: ed.inkFaint, marginTop: 6 },
  factLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  factDot: { width: 8, height: 8, borderRadius: 4 },
  factText: { fontSize: 13, lineHeight: 18, color: ed.inkSoft, flexShrink: 1 },
  narrative: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: ed.line },
  narrativeKicker: { ...edType.kicker, marginBottom: 4 },
  narrativeText: { ...edType.body, color: ed.ink },

  // ====== INFO TAB LISTS ======
  listBlock: { marginHorizontal: 20, marginTop: 8 },
  listRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: ed.line,
  },
  listIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: ed.raised,
    alignItems: 'center', justifyContent: 'center',
  },
  listTitle: { ...edType.bodyStrong, flex: 1 },
  listLabel: { fontSize: 13, color: ed.inkFaint },
  listValue: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: ed.ink, marginTop: 1 },
  countPill: { paddingHorizontal: 10, height: 26, borderRadius: edRadius.pill, backgroundColor: ed.raised, justifyContent: 'center' },
  countPillText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },

  // ====== REACTOR ======
  reactorToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 48, marginHorizontal: 16, marginBottom: 10,
    borderRadius: edRadius.pill, backgroundColor: ed.surface,
  },
  reactorToggleText: { color: ed.inkSoft, fontSize: 13, fontWeight: '600' },
  reactorWrap: { paddingHorizontal: 20 },

  // ====== TOOLTIP ======
  tooltip: {
    position: 'absolute', bottom: 180, left: 32, right: 32, zIndex: 100,
    backgroundColor: ed.raised, borderWidth: 1, borderColor: ed.lineStrong,
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: edRadius.md,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  tooltipText: { color: ed.ink, fontSize: 13, fontWeight: '500', flex: 1 },

  // ====== GPS READY BANNER ======
  readyToRateBanner: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: ed.bg, borderTopWidth: 1, borderTopColor: ed.line, padding: 16,
  },
  readyToRateRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  readyToRateDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ed.success },
  readyToRateText: { fontSize: 13, fontWeight: '600', color: ed.ink, flex: 1 },

  // ====== SCOUT PULSE ======
  scoutPulseRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 4, marginBottom: 12 },
  scoutPulseDot: { width: 8, height: 8, borderRadius: 4 },
  scoutPulseText: { fontSize: 13, fontWeight: '600', color: ed.ink },
  scoutPulseGap: { fontSize: 13, color: ed.inkFaint, fontWeight: '400' },

  // ====== FOOTER ======
  stickyRateFooter: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12,
    backgroundColor: ed.bg, borderTopWidth: 1, borderTopColor: ed.line,
  },
  footBtn: {
    flex: 1, height: 52, borderRadius: edRadius.pill,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  footBtnGhost: { backgroundColor: ed.raised },
  footBtnChecked: { backgroundColor: 'rgba(123,216,143,0.12)' },
  footBtnPrimary: { backgroundColor: ed.pink },
  footBtnText: { fontSize: 15, fontWeight: '700', color: ed.ink },
});
