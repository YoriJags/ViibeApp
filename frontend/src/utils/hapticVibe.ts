/**
 * hapticVibe — energy-level-aware haptic signatures.
 * Peak venues hit different. So should the feedback.
 */
import haptic from './haptics';
import { Platform } from 'react-native';
import { hapticsEnabled } from './haptics';

export async function hapticVibe(energyLevel: string): Promise<void> {
  if (!hapticsEnabled() || Platform.OS === 'web') return;   // the Settings switch (utils/haptics.ts)
  try {
    switch (energyLevel) {
      case 'peak':
        // Heavy + success notification — the full hit
        haptic.success();
        break;
      case 'lit':
        haptic.strong();
        break;
      case 'charged':
        haptic.toggle();
        break;
      case 'warming':
        haptic.tap();
        break;
      case 'chill':
        haptic.select();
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
