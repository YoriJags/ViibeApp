/**
 * AppTutorial: the four-card how-to, story style (G8, Editorial Night; I17).
 *
 * Shown once after onboarding (new users) or on first launch for existing users
 * who have not seen it. Replay from Profile.
 *
 * 4 cards: Energy, The map, Add a reading, Build your record.
 *
 * Look: same system as OnboardingFlow. Warm black, the headline in hero type is the
 * one bold thing, plain outline icons, no gradients, glows or emoji. The progress
 * bars and the button are ink; the first card shows the energy ladder, because that
 * is what "how alive" means everywhere else in the app.
 *
 * UX: tap the right of the screen for next, the left third for back; Next and Skip
 * are explicit too. Fades out on completion.
 */
import React, { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableWithoutFeedback,
  TouchableOpacity,
  Animated,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import haptic from '../utils/haptics';
import { ed, edType, edRadius } from '../theme/editorial';
import { energy, EnergyState } from '../theme/tokens';

const { width: W } = Dimensions.get('window');

interface Slide {
  id:       string;
  icon:     keyof typeof Ionicons.glyphMap;
  label:    string;
  headline: string;
  body:     string;
}

const SLIDES: Slide[] = [
  {
    id:       'energy',
    icon:     'pulse-outline',
    label:    'Energy',
    headline: 'The city, by how alive it is.',
    body:     'Not how busy a place is. How alive it is. A packed room can be dead and twenty people can be electric, and only someone standing inside can tell you which.',
  },
  {
    id:       'map',
    icon:     'map-outline',
    label:    'The map',
    headline: 'Open it. See where the night is.',
    body:     'Every gathering glows by how alive it is right now, gold for a room at its peak, violet for one that is quiet. Readings expire in minutes, because the feeling does.',
  },
  {
    id:       'reading',
    icon:     'radio-button-on-outline',
    label:    'Add a reading',
    headline: 'Three seconds, from inside.',
    body:     'Energy, how full, the door. That is the whole thing. Your phone confirms you are actually there, which is the only reason anyone can trust what you say.',
  },
  {
    id:       'clout',
    icon:     'ribbon-outline',
    label:    'Build your record',
    headline: 'Being right is the whole game.',
    body:     'Every reading you give builds your clout, and clout decides how much your next reading counts. It cannot be bought. Nobody can pay to look alive here.',
  },
];

const LADDER: EnergyState[] = ['quiet', 'chill', 'warming', 'charged', 'lit', 'peak'];

interface Props {
  visible:    boolean;
  onComplete: () => void;
}

export default function AppTutorial({ visible, onComplete }: Props) {
  const [index, setIndex] = useState(0);
  const fadeAnim          = useRef(new Animated.Value(1)).current;

  // haptic: none between cards (navigation); tap on the final button
  const goTo = useCallback((next: number) => {
    if (next >= SLIDES.length) {
      haptic.tap();
      Animated.timing(fadeAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => {
        setIndex(0);
        fadeAnim.setValue(1);
        onComplete();
      });
      return;
    }
    if (next < 0) return;
    setIndex(next);
  }, [onComplete, fadeAnim]);

  const handleScreenTap = useCallback((evt: any) => {
    const x = evt.nativeEvent.locationX;
    goTo(x < W * 0.3 ? index - 1 : index + 1);
  }, [index, goTo]);

  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  return (
    <Modal visible={visible} transparent={false} animationType="fade" statusBarTranslucent>
      <Animated.View style={[styles.root, { opacity: fadeAnim }]}>
        {/* Progress: ink for seen and current, faint for ahead */}
        <View style={styles.progressRow}>
          {SLIDES.map((s, i) => (
            <View key={s.id} style={[styles.progressTrack, i <= index && { backgroundColor: ed.ink }]} />
          ))}
        </View>

        <TouchableOpacity style={styles.skipBtn} onPress={onComplete} activeOpacity={0.7}
          accessibilityRole="button" accessibilityLabel="Skip the tour">
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>

        <TouchableWithoutFeedback onPress={handleScreenTap} accessibilityLabel="Next card">
          <View style={styles.content}>
            <Ionicons name={slide.icon} size={36} color={ed.inkSoft} />
            <Text style={[edType.caption, { marginTop: 24 }]}>
              {index + 1} of {SLIDES.length}, {slide.label}
            </Text>
            <Text style={[edType.hero, { marginTop: 8 }]}>{slide.headline}</Text>

            {slide.id === 'energy' && (
              <View style={styles.ladder} accessibilityLabel="The energy ladder, from Quiet to Peak">
                {LADDER.map((k) => (
                  <View key={k} style={styles.rung}>
                    <View style={[styles.rungBar, { backgroundColor: energy[k].fill }]} />
                    <Text style={[styles.rungLabel, { color: energy[k].ink }]}>{energy[k].label}</Text>
                  </View>
                ))}
              </View>
            )}

            <Text style={[edType.body, { marginTop: 16 }]}>{slide.body}</Text>
          </View>
        </TouchableWithoutFeedback>

        <View style={styles.bottom}>
          <TouchableOpacity style={styles.nextBtn} onPress={() => goTo(index + 1)} activeOpacity={0.85}
            accessibilityRole="button" accessibilityLabel={last ? 'Start' : 'Next'}>
            <Text style={styles.nextText}>{last ? 'Start' : 'Next'}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ed.bg },
  progressRow: { flexDirection: 'row', gap: 4, paddingHorizontal: 16, paddingTop: 56 },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: ed.line },
  skipBtn: {
    position: 'absolute', top: 68, right: 12, zIndex: 10,
    minHeight: 44, paddingHorizontal: 12, justifyContent: 'center',
  },
  skipText: { fontSize: 15, fontWeight: '600', color: ed.inkSoft },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 96 },
  ladder: { flexDirection: 'row', gap: 4, marginTop: 20 },
  rung: { flex: 1, gap: 6 },
  rungBar: { height: 6, borderRadius: 3 },
  rungLabel: { fontSize: 11, fontWeight: '600' },
  bottom: { position: 'absolute', bottom: 44, left: 24, right: 24 },
  nextBtn: {
    height: 52, borderRadius: edRadius.pill, backgroundColor: ed.ink,
    alignItems: 'center', justifyContent: 'center',
  },
  nextText: { fontSize: 16, fontWeight: '700', color: ed.bg },
});
