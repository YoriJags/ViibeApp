/**
 * hapticVibe — energy-level-aware haptic signatures.
 * Peak venues hit different. So should the feedback.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { hapticsEnabled } from './haptics';

export async function hapticVibe(energyLevel: string): Promise<void> {
  if (!hapticsEnabled() || Platform.OS === 'web') return;   // the Settings switch (utils/haptics.ts)
  try {
    switch (energyLevel) {
      case 'peak':
        // Heavy + success notification — the full hit
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'lit':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'charged':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'warming':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'chill':
        await Haptics.selectionAsync();
        break;
      case 'quiet':
      default:
        // No haptic — quiet venues don't demand attention
        break;
    }
  } catch {
    // Haptics not available on this device — fail silently
  }
}
