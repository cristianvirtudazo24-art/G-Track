import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { syncStudentData } from '../services/api';
import { LocationTimelineEntry, storageService } from '../services/StorageService';

export { LocationTimelineEntry };

const LOCATION_TASK_NAME = 'background-location-task';
const FIFTEEN_MINUTES = 15 * 60 * 1000;

export const useLocation = () => {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [timeline, setTimeline] = useState<LocationTimelineEntry[]>([]);

  const lastSyncTime = useRef<number>(0);
  const dbIdRef = useRef<string | null>(null);
  const timelineRef = useRef<LocationTimelineEntry[]>([]);

  const startContinuousSharing = async (dbId: string) => {
    dbIdRef.current = dbId;
    setIsSharing(true);
    try {
      const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
      const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();

      if (fgStatus !== 'granted' || bgStatus !== 'granted') {
        setErrorMsg('Background location permissions are required.');
        return;
      }

      await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: FIFTEEN_MINUTES,
        distanceInterval: 10,
        foregroundService: {
          notificationTitle: 'G!Track Security Active',
          notificationBody: 'Sharing your location with campus admin.',
        },
      });
    } catch (err) {
      console.error('Failed to start continuous sharing:', err);
    }
  };

  const stopContinuousSharing = async () => {
    setIsSharing(false);
    try {
      const hasStarted = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
      if (hasStarted) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }
    } catch (err) {
      console.error('Failed to stop continuous sharing:', err);
    }
  };

  useEffect(() => {
    let watchSubscription: Location.LocationSubscription | null = null;

    (async () => {
      try {
        const [role, dbId] = await Promise.all([
          storageService.getUserRole(),
          storageService.getUserDbId(),
        ]);

        if (role !== 'student') return;
        if (dbId) {
          dbIdRef.current = dbId;
          const storedTimeline = await storageService.loadTimeline(dbId);
          timelineRef.current = storedTimeline;
          setTimeline(storedTimeline);
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setErrorMsg('Permission to access location was denied');
          return;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setLocation(current);

        if (dbId && current?.coords) {
          const updatedTimeline = await storageService.persistTimelineSnapshot(
            dbId,
            current.coords,
            timelineRef.current
          );
          timelineRef.current = updatedTimeline;
          setTimeline(updatedTimeline);
        }

        watchSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 10,
            timeInterval: 60000,
          },
          async (newLocation) => {
            setLocation(newLocation);
            const now = Date.now();

            if (now - lastSyncTime.current > FIFTEEN_MINUTES && dbIdRef.current) {
              const storedStatus = await storageService.getSosStatus();
              const formattedStatus = storedStatus === 'help' ? 'Help' : 'Safe';

              const success = await syncStudentData({
                studentId: dbIdRef.current,
                latitude: newLocation.coords.latitude,
                longitude: newLocation.coords.longitude,
                status: formattedStatus,
              });

              if (success) lastSyncTime.current = now;
            }

            if (dbIdRef.current) {
              const updatedTimeline = await storageService.persistTimelineSnapshot(
                dbIdRef.current,
                newLocation.coords,
                timelineRef.current
              );
              timelineRef.current = updatedTimeline;
              setTimeline(updatedTimeline);
            }
          }
        );
      } catch (err) {
        console.warn('Location Service Error:', err);
        setErrorMsg('Location service error.');
      }
    })();

    return () => {
      if (watchSubscription) watchSubscription.remove();
    };
  }, []);

  const refreshLocationAndTimeline = async () => {
    try {
      const dbId = dbIdRef.current || (await storageService.getUserDbId());
      if (dbId) {
        const storedTimeline = await storageService.loadTimeline(dbId);
        timelineRef.current = storedTimeline;
        setTimeline(storedTimeline);
      }

      const { status } = await Location.getForegroundPermissionsAsync();
      if (status === 'granted') {
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setLocation(current);
        setErrorMsg(null);

        if (dbId && current?.coords) {
          const updatedTimeline = await storageService.persistTimelineSnapshot(
            dbId,
            current.coords,
            timelineRef.current
          );
          timelineRef.current = updatedTimeline;
          setTimeline(updatedTimeline);
        }
      }
    } catch (err) {
      console.warn('Manual location refresh error:', err);
    }
  };

  return {
    location,
    errorMsg,
    isSharing,
    timeline,
    startContinuousSharing,
    stopContinuousSharing,
    refreshLocationAndTimeline,
  };
};
