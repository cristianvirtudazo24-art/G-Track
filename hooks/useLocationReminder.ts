import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Linking, Vibration } from 'react-native';
import * as Location from 'expo-location';
import * as IntentLauncher from 'expo-intent-launcher';

/**
 * Hook that monitors whether the device's location services are enabled.
 * When they are disabled it exposes `showModal` (to render a warning) and
 * triggers a vibration pattern to alert the user.
 *
 * NOTE: expo-av is intentionally NOT used here because ExponentAV is a
 * native module that is unavailable in Expo Go. Vibration is a built-in
 * React Native API that works everywhere.
 */
export const useLocationReminder = () => {
  const [showModal, setShowModal] = useState(false);
  // Track whether the modal was already visible to avoid re-vibrating unnecessarily.
  const wasShownRef = useRef(false);

  // Check if location services are enabled.
  const checkLocation = async () => {
    try {
      let enabled = false;
      if (Platform.OS === 'android') {
        enabled = await Location.hasServicesEnabledAsync();
      } else {
        const status = await Location.getProviderStatusAsync();
        enabled = status.locationServicesEnabled;
      }

      const shouldShow = !enabled;
      setShowModal(shouldShow);

      // Vibrate only when the modal first becomes visible (not on every poll).
      if (shouldShow && !wasShownRef.current) {
        // Two short pulses – a gentle but noticeable alert pattern.
        Vibration.vibrate([0, 400, 200, 400]);
      }
      wasShownRef.current = shouldShow;
    } catch (e) {
      console.warn('Location check failed', e);
    }
  };

  // Initial check + re-check whenever the app returns to the foreground.
  useEffect(() => {
    checkLocation();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkLocation();
      }
    });
    return () => sub.remove();
  }, []);

  // Open OS location settings.
  const openLocationSettings = () => {
    if (Platform.OS === 'android') {
      IntentLauncher.startActivityAsync(
        'android.settings.LOCATION_SOURCE_SETTINGS'
      );
    } else {
      Linking.openSettings();
    }
  };

  return { showModal, openLocationSettings };
};
