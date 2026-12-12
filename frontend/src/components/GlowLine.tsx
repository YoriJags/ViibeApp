/**
 * GlowLine: the curve of one night, drawn in under the onboarding headline (I7).
 *
 * The shape is the product: quiet early, a rise, a peak, a long tail. The stroke
 * climbs the energy ladder left to right (chill, warming, lit, peak), so the colour
 * means what it means everywhere else in the app. A dot settles on the peak.
 * Draws once, about 1.6 s; reduce motion shows it finished.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, AccessibilityInfo, Easing } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { energy } from '../theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// 10 pm to 4 am across a 300 x 64 box; peak at about 1:30 am.
const CURVE = 'M4 56 C 40 56, 60 52, 90 44 S 140 10, 180 10 S 235 38, 262 48 S 288 56, 296 56';
const LENGTH = 360; // a little over the path's length, so the dash fully hides it
const PEAK = { x: 180, y: 10 };

export default function GlowLine({ width = 300, play = true }: { width?: number; play?: boolean }) {
  const draw = useRef(new Animated.Value(0)).current;
  const [reduce, setReduce] = useState(false);

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {}); }, []);

  useEffect(() => {
    if (!play) return;
    if (reduce) { draw.setValue(1); return; }
    draw.setValue(0);
    Animated.timing(draw, {
      toValue: 1, duration: 1600, delay: 250,
      easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false,
    }).start();
  }, [play, reduce, draw]);

  const offset = draw.interpolate({ inputRange: [0, 1], outputRange: [LENGTH, 0] });
  const dot = draw.interpolate({ inputRange: [0, 0.7, 0.85, 1], outputRange: [0, 0, 1, 1] });

  return (
    <Svg width={width} height={(width * 64) / 300} viewBox="0 0 300 64"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="night" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={energy.chill.ink} />
          <Stop offset="0.35" stopColor={energy.warming.ink} />
          <Stop offset="0.5" stopColor={energy.lit.ink} />
          <Stop offset="0.6" stopColor={energy.peak.ink} />
          <Stop offset="1" stopColor={energy.warming.ink} />
        </LinearGradient>
      </Defs>
      {/* Soft glow underneath, then the line itself */}
      <AnimatedPath d={CURVE} fill="none" stroke="url(#night)" strokeOpacity={0.25} strokeWidth={8}
        strokeLinecap="round" strokeDasharray={`${LENGTH} ${LENGTH}`} strokeDashoffset={offset} />
      <AnimatedPath d={CURVE} fill="none" stroke="url(#night)" strokeWidth={2.5}
        strokeLinecap="round" strokeDasharray={`${LENGTH} ${LENGTH}`} strokeDashoffset={offset} />
      <AnimatedCircle cx={PEAK.x} cy={PEAK.y} r={4} fill={energy.peak.fill} opacity={dot} />
    </Svg>
  );
}
