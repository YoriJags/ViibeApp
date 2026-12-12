/**
 * Haptics: one vocabulary for the whole app (founder, 4 Dec 2026: "let the app
 * be haptic friendly").
 *
 * Rules
 *   - Feel follows meaning, not the size of the button. Each kind below is
 *     used for one job only, so the hand learns what a buzz means.
 *   - Sparing: the result of an action gets a haptic; scrolling, typing and
 *     screen changes do not. Success is for the moment something is saved or
 *     won, not for every tap.
 *   - The person can turn haptics off (setHapticsEnabled, Settings). Web and
 *     devices without a motor stay silent; a failure never surfaces.
 *
 *   select()   picking one of several options (a chip, a segment, an answer)
 *   tap()      a primary button press that starts something
 *   toggle()   switching something on or off
 *   success()  something saved, sent or confirmed (a verdict, a check-in)
 *   warn()     a blocked action the person can fix (missing field, not eligible)
 *   error()    something failed (network, server)
 *   strong()   a firm single hit for a physical moment (reactor tap, SOS)
 *   peak()     reaching Peak energy, or a reveal moment (the verdict result)
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'viibe.haptics.enabled';
let enabled = true;
let loaded = false;

AsyncStorage.getItem(KEY)
  .then((v) => { if (v === 'false') enabled = false; })
  .catch(() => {})
  .finally(() => { loaded = true; });

export function hapticsEnabled(): boolean {
  return enabled;
}

export async function setHapticsEnabled(on: boolean): Promise<void> {
  enabled = on;
  try { await AsyncStorage.setItem(KEY, on ? 'true' : 'false'); } catch { /* kept in memory */ }
  if (on) select();
}

function run(fn: () => Promise<void>): void {
  if (!enabled || Platform.OS === 'web') return;
  fn().catch(() => { /* no motor, or not allowed: stay silent */ });
}

export const select = () => run(() => Haptics.selectionAsync());
export const tap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const toggle = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
export const success = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const warn = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
export const error = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
/** A firm single hit for physical moments: the reactor tap, an SOS, a burst. */
export const strong = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));

/** The reveal: a firm hit, then the success pattern a beat later. */
export const peak = () => run(async () => {
  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  await new Promise((r) => setTimeout(r, 120));
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
});

export const haptic = { select, tap, toggle, success, warn, error, strong, peak };
export default haptic;

/** For tests and the settings screen: whether the stored preference has loaded. */
export const hapticsLoaded = () => loaded;
