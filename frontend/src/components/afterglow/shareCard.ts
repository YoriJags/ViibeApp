/**
 * Share a Wrapped card as an image (Instagram stories and the rest).
 * The card view is captured at its on-screen size, at 3x for a crisp story.
 */
import { Platform, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import haptic from '../../utils/haptics';

export async function shareCard(ref: React.RefObject<any>, fallbackText: string): Promise<boolean> {
  haptic.tap();
  try {
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
      await Share.share({ message: fallbackText });
      return true;
    }
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080 });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your night' });
    haptic.success();
    return true;
  } catch {
    haptic.error();
    return false;
  }
}
