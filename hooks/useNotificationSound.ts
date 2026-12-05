import { useCallback, useEffect } from 'react';
import { Platform, Vibration } from 'react-native';

const BROADCAST_SOUND_ASSET = require('../assets/sounds/broadcast_alert.mp3');
const MESSAGE_SOUND_ASSET = require('../assets/sounds/message_ping.mp3');

type SoundPlayerHandle = {
  playFromStart: () => Promise<void>;
};

let broadcastPlayer: SoundPlayerHandle | null = null;
let messagePlayer: SoundPlayerHandle | null = null;
let playersInitialized = false;
let initPromise: Promise<void> | null = null;

// Deduplicate sound playback when both global polling & Alerts screen detect the same item
const recentlyPlayedKeys = new Map<string, number>();
const lastTypePlayTime: Record<'broadcast' | 'message', number> = {
  broadcast: 0,
  message: 0,
};

const shouldPlayEvent = (type: 'broadcast' | 'message', eventKey?: string | number): boolean => {
  const now = Date.now();

  // Prune old keys (> 60s)
  for (const [k, ts] of recentlyPlayedKeys.entries()) {
    if (now - ts > 60000) {
      recentlyPlayedKeys.delete(k);
    }
  }

  if (eventKey !== undefined && eventKey !== null && String(eventKey).trim() !== '') {
    const key = `${type}:${String(eventKey).trim()}`;
    if (recentlyPlayedKeys.has(key)) {
      return false;
    }
    recentlyPlayedKeys.set(key, now);
    lastTypePlayTime[type] = now;
    return true;
  }

  // Fallback cooldown if called without an event key
  if (now - lastTypePlayTime[type] < 1200) {
    return false;
  }
  lastTypePlayTime[type] = now;
  return true;
};

/**
 * Creates a native audio player using `expo-video` (works in both Expo Go SDK 58+ and production builds),
 * with automatic fallback to `expo-av` if available.
 */
const createNativeSoundPlayer = async (asset: number): Promise<SoundPlayerHandle | null> => {
  // 1. Primary: expo-video's createVideoPlayer (works reliably inside Expo Go & native builds)
  try {
    const expoVideo = require('expo-video');
    if (typeof expoVideo?.createVideoPlayer === 'function') {
      const player = expoVideo.createVideoPlayer(asset);
      player.loop = false;
      player.muted = false;
      player.volume = 1.0;
      try {
        player.audioMixingMode = 'mixWithOthers';
      } catch {}

      return {
        playFromStart: async () => {
          try {
            player.muted = false;
            player.volume = 1.0;
            player.currentTime = 0;
            player.replay();
            player.play();
          } catch (err) {
            console.warn('[useNotificationSound] expo-video replay failed:', err);
          }
        },
      };
    }
  } catch (err) {
    console.warn('[useNotificationSound] expo-video init skipped:', err);
  }

  // 2. Fallback: expo-av (for standalone builds where ExponentAV is linked)
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core');
    if (requireOptionalNativeModule('ExponentAV')) {
      const { Audio } = require('expo-av');
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
        });
      } catch {}
      const { sound } = await Audio.Sound.createAsync(asset, { shouldPlay: false });
      return {
        playFromStart: async () => {
          try {
            await sound.replayAsync();
          } catch (err) {
            console.warn('[useNotificationSound] expo-av replay failed:', err);
          }
        },
      };
    }
  } catch {}

  return null;
};

const ensurePlayersReady = async (): Promise<void> => {
  if (playersInitialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const [bs, ms] = await Promise.all([
      createNativeSoundPlayer(BROADCAST_SOUND_ASSET),
      createNativeSoundPlayer(MESSAGE_SOUND_ASSET),
    ]);
    broadcastPlayer = bs;
    messagePlayer = ms;
    playersInitialized = true;
  })();

  await initPromise;
};

/**
 * Plays the broadcast alert chime + vibration immediately.
 * Pass `eventKey` (e.g. notification ID) to prevent duplicate playback across screens.
 */
export const playBroadcastAlertSound = async (eventKey?: string | number) => {
  if (!shouldPlayEvent('broadcast', eventKey)) return;

  if (Platform.OS !== 'web') {
    Vibration.vibrate([0, 500, 150, 500]);
  }

  await ensurePlayersReady();
  if (broadcastPlayer) {
    await broadcastPlayer.playFromStart();
  }
};

/**
 * Plays the direct message ping sound + vibration immediately.
 * Pass `eventKey` (e.g. message ID) to prevent duplicate playback across screens.
 */
export const playMessageAlertSound = async (eventKey?: string | number) => {
  if (!shouldPlayEvent('message', eventKey)) return;

  if (Platform.OS !== 'web') {
    Vibration.vibrate([0, 220]);
  }

  await ensurePlayersReady();
  if (messagePlayer) {
    await messagePlayer.playFromStart();
  }
};

/**
 * Hook that preloads both notification sounds and exposes deduped playback helpers:
 *  - `playBroadcastSound(eventKey?)` — strong chime for Admin campus broadcasts
 *  - `playMessageSound(eventKey?)`   — crisp ping for Admin direct messages
 */
export const useNotificationSound = () => {
  useEffect(() => {
    void ensurePlayersReady();
  }, []);

  const playBroadcastSound = useCallback(async (eventKey?: string | number) => {
    await playBroadcastAlertSound(eventKey);
  }, []);

  const playMessageSound = useCallback(async (eventKey?: string | number) => {
    await playMessageAlertSound(eventKey);
  }, []);

  return { playBroadcastSound, playMessageSound };
};
