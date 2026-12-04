/**
 * The public floor's bottom tab bar, Editorial Night (G8).
 *
 * It should disappear: a fade from transparent into the warm black, outline
 * icons, sentence-case labels. The active tab is the only accent, a pink icon
 * and an ink label. No blur, glow, sliding pill or scaling.
 *
 * `glowColor` is still accepted so another floor can tint its active icon.
 */
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVibeStore } from '../store/vibeStore';
import { ed } from '../theme/editorial';

interface TabItem {
  name: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconFocused: keyof typeof Ionicons.glyphMap;
}

interface AnimatedTabBarProps {
  state: any;
  descriptors: any;
  navigation: any;
  glowColor: string;
  backgroundColor?: string;
  inactiveColor?: string;
  tabs: TabItem[];
}

export const AnimatedTabBar: React.FC<AnimatedTabBarProps> = ({
  state,
  navigation,
  glowColor,
  tabs,
}) => {
  const setTabBarHidden = useVibeStore(s => s.setTabBarHidden);
  // Sit above the phone's own navigation bar (three-button or gesture), never under it.
  const insets = useSafeAreaInsets();
  const bottomPad = insets.bottom > 0 ? insets.bottom + 4 : 12;

  // Always ensure tab bar is visible on mount
  useEffect(() => {
    setTabBarHidden(false);
  }, []);

  // `tabs` may be a filtered subset of the navigator's screens (launch mode
  // hides Crew and Intel), so it is NOT positionally aligned with state.routes.
  // Everything below resolves by route name instead of index.
  const focusedRouteName = state.routes[state.index]?.name;
  const accent = glowColor || ed.pink;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <LinearGradient
        colors={['rgba(10,9,13,0)', 'rgba(10,9,13,0.92)', ed.bg]}
        locations={[0, 0.28, 0.6]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={[styles.row, { paddingBottom: bottomPad }]} accessibilityRole="tablist">
        {tabs.map((tab) => {
          const route = state.routes.find((r: any) => r.name === tab.name);
          const isFocused = focusedRouteName === tab.name;

          const onPress = () => {
            if (!route) return;
            // haptic: none (navigation). Existing call kept for the helper pass to remove.
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(tab.name);
            }
          };

          return (
            <TouchableOpacity
              key={tab.name}
              onPress={onPress}
              style={styles.tab}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={tab.label}
            >
              <Ionicons name={tab.icon} size={24} color={isFocused ? accent : ed.inkFaint} />
              <Text style={[styles.label, isFocused && styles.labelOn]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  row: {
    flexDirection: 'row',
    paddingTop: 22,
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: ed.inkFaint,
  },
  labelOn: {
    color: ed.ink,
  },
});

export default AnimatedTabBar;
