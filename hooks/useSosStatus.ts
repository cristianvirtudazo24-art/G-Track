import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { storageService } from '../services/StorageService';

/**
 * Subscribes to the student's active SOS status ('safe' | 'help') across tabs.
 * Synchronizes immediately via DeviceEventEmitter when status changes and
 * refreshes on screen focus.
 */
export function useSosStatus() {
  const [sosStatus, setSosStatus] = useState<'safe' | 'help'>('safe');

  const refreshSosStatus = useCallback(async () => {
    try {
      const saved = await storageService.getSosStatus();
      setSosStatus(saved);
    } catch {
      // Keep current state if storage read fails
    }
  }, []);

  useEffect(() => {
    refreshSosStatus();

    const sub = DeviceEventEmitter.addListener(
      'sosStatusChanged',
      (nextStatus: 'safe' | 'help') => {
        setSosStatus(nextStatus === 'help' ? 'help' : 'safe');
      },
    );

    return () => {
      sub.remove();
    };
  }, [refreshSosStatus]);

  useFocusEffect(
    useCallback(() => {
      refreshSosStatus();
    }, [refreshSosStatus]),
  );

  return {
    sosStatus,
    isEmergency: sosStatus === 'help',
  };
}
