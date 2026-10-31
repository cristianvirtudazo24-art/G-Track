import { useEffect, useRef } from 'react';
import { Vibration } from 'react-native';

/**
 * Checks at runtime whether expo-av's native module is linked.
 * Returns false in Expo Go (where ExponentAV is unavailable).
 */
const isAVAvailable = (): boolean => {
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return !!requireOptionalNativeModule('ExponentAV');
  } catch {
    return false;
  }
};

const avAvailable = isAVAvailable();

/**
 * Lazily loads an expo-av Sound object from the given asset require.
 * Returns null silently when expo-av is unavailable (e.g. Expo Go).
 */
const loadSound = async (asset: number): Promise<any | null> => {
  if (!avAvailable) return null;
  try {
    const { Audio } = require('expo-av');
    const { sound } = await Audio.Sound.createAsync(asset, { shouldPlay: false });
    return sound;
  } catch (e) {
    console.warn('[useNotificationSound] Failed to load sound:', e);
    return null;
  }
};

/**
 * Hook that provides two notification sound players:
 *  - `playBroadcastSound()` — strong attention chime for admin broadcasts
 *  - `playMessageSound()`   — short soft ping for admin direct messages
 *
 * Both functions ALWAYS vibrate AND play the sound (when expo-av is available).
 * Vibration serves as the sole feedback in Expo Go where expo-av is unavailable.
 */
export const useNotificationSound = () => {
  const broadcastSoundRef = useRef<any | null>(null);
  const messageSoundRef = useRef<any | null>(null);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const [bs, ms] = await Promise.all([
        loadSound(require('../assets/sounds/broadcast_alert.mp3')),
        loadSound(require('../assets/sounds/message_ping.mp3')),
      ]);
      if (!mounted) {
        bs?.unloadAsync();
        ms?.unloadAsync();
        return;
      }
      broadcastSoundRef.current = bs;
      messageSoundRef.current = ms;
    };

    init();

    return () => {
      mounted = false;
      broadcastSoundRef.current?.unloadAsync();
      messageSoundRef.current?.unloadAsync();
    };
  }, []);

  /**
   * Play the broadcast alert sound + vibrate.
   * Pattern: two long pulses separated by a short gap (announcement feel).
   */
  const playBroadcastSound = async () => {
    // Always vibrate — works in both Expo Go and production builds
    Vibration.vibrate([0, 500, 150, 500]);
    // Also play the audio when expo-av is available (production / dev builds)
    if (broadcastSoundRef.current) {
      try {
        await broadcastSoundRef.current.replayAsync();
      } catch (e) {
        console.warn('[useNotificationSound] Broadcast sound replay failed:', e);
      }
    }
  };

  /**
   * Play the message ping sound + vibrate.
   * Pattern: one short pulse (chat ping feel).
   */
  const playMessageSound = async () => {
    // Always vibrate — works in both Expo Go and production builds
    Vibration.vibrate([0, 200]);
    // Also play the audio when expo-av is available (production / dev builds)
    if (messageSoundRef.current) {
      try {
        await messageSoundRef.current.replayAsync();
      } catch (e) {
        console.warn('[useNotificationSound] Message sound replay failed:', e);
      }
    }
  };

  return { playBroadcastSound, playMessageSound };
};

