import * as IntentLauncher from 'expo-intent-launcher';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Vibration } from 'react-native';

const ALERT_SOUND_ASSET = require('../assets/sounds/broadcast_alert.mp3');
const LOCATION_POLL_MS = 1000;

type LoopingAlarmHandle = {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  release: () => void;
};

/**
 * Creates a dedicated looping audio alarm player using `expo-video` (works in Expo Go & native builds),
 * falling back to `expo-av` if available.
 */
const createLoopingAlarmPlayer = async (): Promise<LoopingAlarmHandle | null> => {
  // 1. Primary: expo-video's createVideoPlayer with loop = true
  try {
    const expoVideo = require('expo-video');
    if (typeof expoVideo?.createVideoPlayer === 'function') {
      const player = expoVideo.createVideoPlayer(ALERT_SOUND_ASSET);
      player.loop = true;
      player.muted = false;
      player.volume = 1.0;
      try {
        player.audioMixingMode = 'mixWithOthers';
      } catch {}

      return {
        start: async () => {
          try {
            player.loop = true;
            player.muted = false;
            player.volume = 1.0;
            player.currentTime = 0;
            player.replay();
            player.play();
          } catch (err) {
            console.warn('[useLocationReminder] expo-video alarm start failed:', err);
          }
        },
        stop: async () => {
          try {
            player.pause();
            player.currentTime = 0;
          } catch {}
        },
        release: () => {
          try {
            player.pause();
            player.release?.();
          } catch {}
        },
      };
    }
  } catch (err) {
    console.warn('[useLocationReminder] expo-video alarm init skipped:', err);
  }

  // 2. Fallback: expo-av looping sound (standalone builds)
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
      const { sound } = await Audio.Sound.createAsync(ALERT_SOUND_ASSET, {
        shouldPlay: false,
        isLooping: true,
        volume: 1.0,
      });

      return {
        start: async () => {
          try {
            await sound.setIsLoopingAsync(true);
            await sound.setPositionAsync(0);
            await sound.playAsync();
          } catch {}
        },
        stop: async () => {
          try {
            await sound.stopAsync();
          } catch {}
        },
        release: () => {
          void sound.unloadAsync().catch(() => {});
        },
      };
    }
  } catch {}

  return null;
};

/**
 * Monitors device Location Services in real time (every 1s + AppState foreground changes).
 * Whenever location is turned OFF:
 *  - Shows the blocking LocationDisabledModal immediately
 *  - Plays a continuous looping alarm sound + continuous vibration
 * Stops sound, vibration, and hides the modal only when location is turned back ON.
 * Re-triggers every time location is turned OFF again.
 */
export const useLocationReminder = () => {
  const [showModal, setShowModal] = useState(false);

  const isAlertingRef = useRef(false);
  const alarmPlayerRef = useRef<LoopingAlarmHandle | null>(null);
  const alarmInitPromiseRef = useRef<Promise<LoopingAlarmHandle | null> | null>(null);
  const iosVibrationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isCheckingRef = useRef(false);

  const ensureAlarmPlayer = async (): Promise<LoopingAlarmHandle | null> => {
    if (alarmPlayerRef.current) return alarmPlayerRef.current;
    if (!alarmInitPromiseRef.current) {
      alarmInitPromiseRef.current = createLoopingAlarmPlayer().then((handle) => {
        alarmPlayerRef.current = handle;
        return handle;
      });
    }
    return alarmInitPromiseRef.current;
  };

  const startContinuousAlert = async () => {
    if (isAlertingRef.current) return;
    isAlertingRef.current = true;

    // 1. Start continuous vibration
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 600, 350], true);
    } else if (Platform.OS === 'ios') {
      Vibration.vibrate();
      if (iosVibrationIntervalRef.current) {
        clearInterval(iosVibrationIntervalRef.current);
      }
      iosVibrationIntervalRef.current = setInterval(() => {
        if (isAlertingRef.current) {
          Vibration.vibrate();
        }
      }, 1000);
    }

    // 2. Start continuous looping alarm sound
    const player = await ensureAlarmPlayer();
    // Guard against location having been turned back on while player finished initializing
    if (isAlertingRef.current && player) {
      await player.start();
    }
  };

  const stopContinuousAlert = async () => {
    if (!isAlertingRef.current) return;
    isAlertingRef.current = false;

    // 1. Stop continuous vibration
    if (iosVibrationIntervalRef.current) {
      clearInterval(iosVibrationIntervalRef.current);
      iosVibrationIntervalRef.current = null;
    }
    if (Platform.OS !== 'web') {
      Vibration.cancel();
    }

    // 2. Stop continuous looping alarm sound
    if (alarmPlayerRef.current) {
      await alarmPlayerRef.current.stop();
    }
  };

  useEffect(() => {
    if (Platform.OS === 'web') return;

    let mounted = true;
    // Preload the alarm player at startup so audio starts with 0ms delay when location turns off
    void ensureAlarmPlayer();

    const checkLocation = async () => {
      if (isCheckingRef.current || !mounted) return;
      isCheckingRef.current = true;
      try {
        let enabled = true;
        if (Platform.OS === 'android') {
          enabled = await Location.hasServicesEnabledAsync();
        } else {
          const status = await Location.getProviderStatusAsync();
          enabled = status.locationServicesEnabled;
        }

        if (!mounted) return;

        if (!enabled) {
          setShowModal(true);
          if (!isAlertingRef.current) {
            void startContinuousAlert();
          }
        } else {
          setShowModal(false);
          if (isAlertingRef.current) {
            void stopContinuousAlert();
          }
        }
      } catch (e) {
        console.warn('Location check failed', e);
      } finally {
        isCheckingRef.current = false;
      }
    };

    // Check immediately, poll every 1s in real time, and re-check on foreground return
    void checkLocation();
    const pollInterval = setInterval(checkLocation, LOCATION_POLL_MS);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkLocation();
      }
    });

    return () => {
      mounted = false;
      clearInterval(pollInterval);
      appStateSub.remove();
      void stopContinuousAlert();
      alarmPlayerRef.current?.release();
      alarmPlayerRef.current = null;
      alarmInitPromiseRef.current = null;
    };
  }, []);

  const openLocationSettings = () => {
    if (Platform.OS === 'android') {
      void IntentLauncher.startActivityAsync(
        'android.settings.LOCATION_SOURCE_SETTINGS'
      );
    } else {
      void Linking.openSettings();
    }
  };

  return { showModal, openLocationSettings };
};
