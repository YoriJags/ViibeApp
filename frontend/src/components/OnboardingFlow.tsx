/**
 * OnboardingFlow: fastest path to the reactor (G8, Editorial Night).
 *
 * 2 info slides, then mode pick, then call name, then done.
 * Target: new user hits "Locked In" within 90 seconds of completing onboarding.
 *
 * Removed: persona picker (moved to profile settings, not needed at the door).
 * Cut: 4 info slides to 2 (one concept per slide, no padding).
 *
 * Look: the headline in the hero type is the one bold thing on each slide.
 * Plain outline icons, no halos or emoji. One exception: slide 1's glow line, the curve
 * of a night in the energy ladder colours (I7). Buttons are 52px
 * pills: the solid ink pill steps forward, Skip stays quiet.
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Animated,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import haptic from '../utils/haptics';
import GlowLine from './GlowLine';
import { ed, edType, edRadius } from '../theme/editorial';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OnboardingFlowProps {
  onComplete: () => void;
}

interface OnboardingPage {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  headline: string;
  body: string;
  glow?: boolean; // the night's curve draws in under the headline
}

const pages: OnboardingPage[] = [
  {
    id: '1',
    icon: 'map-outline',
    headline: 'Every room has a viibe. Find yours.',
    glow: true,
    body: "Every room rises, peaks and fades. VIIBE reads it live, so you know when it's on, not just where.\n\nClubs, lounges, concerts, restaurants: anywhere people gather.",
  },
  {
    id: '2',
    icon: 'flash-outline',
    headline: 'Tap. Feel the vibe. Own the night.',
    body: "Step inside a venue and tap to power its live energy. The reactor ring responds to your rhythm, solo or with a crowd.\n\nBuild your scout rank, earn clout, and rise through the city.",
  },
];

type UserMode = 'scout' | 'insider';

const MODES: {
  key: UserMode;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle: string;
  description: string;
}[] = [
  {
    key: 'scout',
    icon: 'radio-outline',
    label: 'Scout',
    subtitle: 'Rate. Earn. Lead.',
    description: 'You step into venues and call the vibe. Build clout, earn multipliers, and rank among the city\'s most trusted voices.',
  },
  {
    key: 'insider',
    icon: 'telescope-outline',
    label: 'Insider',
    subtitle: 'Know before you go.',
    description: 'You consume intel. Get scene reports, arrival windows, and demand signals, so you always pick the right move.',
  },
];

export default function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showModeSelect, setShowModeSelect] = useState(false);
  const [showCallName, setShowCallName] = useState(false);
  const [selectedMode, setSelectedMode] = useState<UserMode | null>(null);
  const [callNameInput, setCallNameInput] = useState('');
  const [savingCallName, setSavingCallName] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const { setUserMode, updateCallName } = require('../store/vibeStore').useVibeStore.getState();

  // haptic: none (navigation between slides)
  const handleNext = () => {
    if (currentIndex < pages.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
      setCurrentIndex(currentIndex + 1);
    } else {
      setShowModeSelect(true);
    }
  };

  // haptic: tap
  const handleModeConfirm = () => {
    haptic.tap();
    const mode = selectedMode ?? 'scout';
    setUserMode(mode);
    setShowModeSelect(false);
    setShowCallName(true);
  };

  // haptic: success when a name is saved
  const handleCallNameConfirm = async () => {
    const name = callNameInput.trim();
    if (name.length > 0) {
      setSavingCallName(true);
      await updateCallName(name);
      setSavingCallName(false);
      haptic.success();
    }
    onComplete();
  };

  const renderPage = ({ item }: { item: OnboardingPage }) => (
    <View style={styles.page}>
      <Ionicons name={item.icon} size={36} color={ed.inkSoft} />
      <Text style={[edType.hero, { marginTop: 24 }]}>{item.headline}</Text>
      {item.glow && (
        <View style={{ marginTop: 20 }}>
          <GlowLine width={Math.min(SCREEN_WIDTH - 48, 340)} play={currentIndex === 0} />
        </View>
      )}
      <Text style={[edType.body, { marginTop: 16 }]}>{item.body}</Text>
    </View>
  );

  // Call name
  if (showCallName) {
    const hasName = callNameInput.trim().length > 0;
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.screen}>
          <Ionicons name="person-circle-outline" size={36} color={ed.inkSoft} />
          <Text style={[edType.hero, { marginTop: 20 }]}>What do we call you?</Text>
          <Text style={[edType.body, { marginTop: 10 }]}>
            Your name in the scene. Shown on your passport and the surge feed.
          </Text>

          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="e.g. The Don, Yori, King Push"
              placeholderTextColor={ed.inkFaint}
              value={callNameInput}
              onChangeText={t => setCallNameInput(t.slice(0, 30))}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCallNameConfirm}
              selectionColor={ed.ink}
              accessibilityLabel="Your name in the scene, up to 30 characters"
            />
            {callNameInput.length > 0 && (
              <Text style={styles.charCount}>{callNameInput.length}/30</Text>
            )}
          </View>

          <View style={{ flex: 1 }} />

          <TouchableOpacity
            onPress={handleCallNameConfirm}
            activeOpacity={0.85}
            style={hasName ? styles.primary : styles.quiet}
            disabled={savingCallName}
            accessibilityRole="button"
            accessibilityLabel={hasName ? `Enter as ${callNameInput.trim()}` : 'Skip for now'}
          >
            <Text style={hasName ? styles.primaryText : styles.quietText} numberOfLines={1}>
              {savingCallName ? 'Saving' : hasName ? `Enter as ${callNameInput.trim()}` : 'Skip for now'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Mode picker
  if (showModeSelect) {
    const chosen = MODES.find(m => m.key === selectedMode);
    return (
      <View style={styles.container}>
        <View style={styles.screen}>
          <Text style={edType.hero}>How do you roll tonight?</Text>
          <Text style={[edType.body, { marginTop: 10 }]}>This shapes your home screen. Switch any time.</Text>

          <View style={{ gap: 12, marginTop: 28 }}>
            {MODES.map((m) => {
              const isSelected = selectedMode === m.key;
              return (
                // haptic: select
                <TouchableOpacity
                  key={m.key}
                  style={[styles.modeCard, isSelected && styles.modeCardOn]}
                  onPress={() => { haptic.select(); setSelectedMode(m.key); }}
                  activeOpacity={0.85}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${m.label}. ${m.subtitle} ${m.description}`}
                >
                  <View style={[styles.modeIcon, isSelected && { backgroundColor: ed.ink }]}>
                    <Ionicons name={m.icon} size={22} color={isSelected ? ed.bg : ed.inkSoft} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.labelRow}>
                      <Text style={edType.title}>{m.label}</Text>
                      <Text style={styles.modeSub}>{m.subtitle}</Text>
                    </View>
                    <Text style={[edType.caption, { marginTop: 4, lineHeight: 18 }]}>{m.description}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={isSelected ? ed.ink : ed.inkFaint}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flex: 1 }} />

          <TouchableOpacity
            onPress={handleModeConfirm}
            activeOpacity={0.85}
            style={chosen ? styles.primary : styles.quiet}
            accessibilityRole="button"
            accessibilityLabel={chosen ? `Enter as ${chosen.label}` : 'Skip for now'}
          >
            <Text style={chosen ? styles.primaryText : styles.quietText}>
              {chosen ? `Enter as ${chosen.label}` : 'Skip for now'}
            </Text>
            {chosen && <Ionicons name="arrow-forward" size={20} color={ed.bg} />}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Info slides
  const isLastPage = currentIndex === pages.length - 1;

  return (
    <View style={styles.container}>
      {/* haptic: none (navigation) */}
      <TouchableOpacity style={styles.skipButton} onPress={() => setShowModeSelect(true)}
        accessibilityRole="button" accessibilityLabel="Skip the intro">
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      <FlatList
        ref={flatListRef}
        data={pages}
        renderItem={renderPage}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        // Every page is one screen wide, so "Next" can jump straight to it
        // without the list having measured pages it has not drawn yet.
        getItemLayout={(_, index) => ({ length: SCREEN_WIDTH, offset: SCREEN_WIDTH * index, index })}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          setCurrentIndex(index);
        }}
      />

      <View style={styles.bottomSection}>
        <View style={styles.dotsContainer}>
          {pages.map((page, index) => {
            const inputRange = [
              (index - 1) * SCREEN_WIDTH,
              index * SCREEN_WIDTH,
              (index + 1) * SCREEN_WIDTH,
            ];
            const dotWidth   = scrollX.interpolate({ inputRange, outputRange: [8, 24, 8], extrapolate: 'clamp' });
            const dotOpacity = scrollX.interpolate({ inputRange, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
            return (
              <Animated.View
                key={page.id}
                style={[styles.dot, { width: dotWidth, opacity: dotOpacity }]}
              />
            );
          })}
        </View>

        <TouchableOpacity style={isLastPage ? styles.primary : styles.quiet} onPress={handleNext} activeOpacity={0.85}
          accessibilityRole="button" accessibilityLabel={isLastPage ? 'Choose your role' : 'Next'}>
          <Text style={isLastPage ? styles.primaryText : styles.quietText}>{isLastPage ? 'Choose your role' : 'Next'}</Text>
          <Ionicons name="arrow-forward" size={18} color={isLastPage ? ed.bg : ed.ink} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ed.bg },
  skipButton: {
    position: 'absolute', top: 52, right: 12, zIndex: 10,
    minWidth: 64, height: 44, alignItems: 'center', justifyContent: 'center',
  },
  skipText: { fontSize: 15, fontWeight: '600', color: ed.inkSoft },
  page: {
    width: SCREEN_WIDTH,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 108, // always clears Skip, even when the slide cannot centre
    paddingBottom: 140,
  },
  bottomSection: { position: 'absolute', bottom: 40, left: 0, right: 0, paddingHorizontal: 24 },
  dotsContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 8 },
  dot: { height: 6, borderRadius: 3, backgroundColor: ed.ink },

  primary: {
    height: 52, borderRadius: edRadius.pill, backgroundColor: ed.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24,
  },
  primaryText: { fontSize: 16, fontWeight: '700', color: ed.bg },
  quiet: {
    height: 52, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.lineStrong,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24,
  },
  quietText: { fontSize: 16, fontWeight: '600', color: ed.ink },

  screen: { flex: 1, paddingHorizontal: 24, paddingTop: 72, paddingBottom: 40 },

  modeCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16,
    borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface,
  },
  modeCardOn: { borderColor: ed.ink },
  modeIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  modeSub: { fontSize: 13, fontWeight: '600', color: ed.inkSoft },

  inputWrap: { width: '100%', marginTop: 28 },
  input: {
    height: 60, backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.lineStrong,
    paddingHorizontal: 20, fontSize: 20, fontWeight: '700', color: ed.ink, textAlign: 'center',
  },
  charCount: { ...edType.caption, textAlign: 'right', marginTop: 6 },
});
