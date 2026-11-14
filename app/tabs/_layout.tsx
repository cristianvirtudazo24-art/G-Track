import { Stack } from 'expo-router';
import * as TaskManager from 'expo-task-manager';
import React, { useEffect, useRef, useState } from 'react';
import { AnnouncementModal } from '../../components/AnnouncementModal';
import { useNotificationSound } from '../../hooks/useNotificationSound';
import { getStudentNotifications, syncStudentData, updatePushToken } from '../../services/api';
import { registerForPushNotificationsAsync, scheduleLocalNotification, setupNotificationListeners } from '../../services/notifications';
import { storageService } from '../../services/StorageService';
import { parseBroadcastMessage } from '../../utils/helpers';

const LOCATION_TASK_NAME = 'background-location-task';
const FIFTEEN_MINUTES = 15 * 60 * 1000;
let lastSyncTime = 0;

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: any) => {
  if (error) return;
  if (data) {
    try {
      const now = Date.now();
      if (now - lastSyncTime < FIFTEEN_MINUTES) return;
      const role = await storageService.getUserRole();
      if (role !== 'student') return;
      const dbId = await storageService.getUserDbId();
      if (!dbId) return;
      const { locations } = data;
      const location = locations[0];
      const storedStatus = await storageService.getSosStatus();
      const formattedStatus = storedStatus === 'help' ? 'Help' : 'Safe';

      await syncStudentData({
        studentId: dbId,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        status: formattedStatus,
        timestamp: new Date().toISOString(),
      });
      await storageService.persistTimelineSnapshot(dbId, location.coords);
      lastSyncTime = now;
    } catch {}
  }
});

type AnnouncementPayload = {
  title: string;
  subject?: string;
  body: string;
};

export default function RootLayout() {
  const [announcement, setAnnouncement] = useState<AnnouncementPayload | null>(null);
  const lastSeenIdRef = useRef<number | null>(null);

  // Load notification sounds (broadcast chime + message ping)
  const { playBroadcastSound, playMessageSound } = useNotificationSound();

  useEffect(() => {
    let isMounted = true;
    const initializeNotifications = async () => {
      const dbId = await storageService.getUserDbId();
      if (!dbId) return;
      const token = await registerForPushNotificationsAsync();
      if (token && isMounted) await updatePushToken(dbId, token);
    };

    const pollForAnnouncements = async () => {
      try {
        const dbId = await storageService.getUserDbId();
        if (!dbId || !isMounted) return;

        const res = await getStudentNotifications(dbId);
        const notifications = res?.notifications || [];
        const latest = notifications.filter((n: any) => n.type === 'broadcast')[0];

        if (latest && latest.id !== lastSeenIdRef.current) {
          if (lastSeenIdRef.current !== null) {
            const rawMessage = latest.message || latest.text || '';
            const parsed = parseBroadcastMessage(rawMessage);
            const subject = latest.title || parsed.subject;
            const body = parsed.body;
            playBroadcastSound();
            scheduleLocalNotification(
              'New Campus Announcement',
              subject,
              { subject, body },
              'broadcast'
            );
            setAnnouncement({ title: 'Admin Broadcast', subject, body });
            const { DeviceEventEmitter } = require('react-native');
            DeviceEventEmitter.emit('refreshAlerts');
          }
          lastSeenIdRef.current = latest.id;
        }
      } catch {}
    };

    initializeNotifications();
    const interval = setInterval(pollForAnnouncements, 30000);

    const cleanup = setupNotificationListeners(
      (notification) => {
        const { title, body, data } = notification.request.content;
        const payload = data ?? {};
        const notifType = String(payload.type ?? 'broadcast').toLowerCase();
        const notifStatus = String(payload.status ?? '').toLowerCase();

        if (
          notifType === 'sos_resolved' ||
          (notifType === 'sos' && notifStatus === 'resolved')
        ) {
          void storageService.setSosStatus('safe');
          const { DeviceEventEmitter } = require('react-native');
          DeviceEventEmitter.emit('sosResolvedByAdmin', payload);
          return;
        }

        const parsed = parseBroadcastMessage(payload.body ?? payload.message ?? body ?? '');
        const subject = payload.subject ?? title ?? parsed.subject;
        const finalBody = payload.body ?? payload.message ?? parsed.body;
        if (notifType === 'message') {
          playMessageSound();
        } else {
          playBroadcastSound();
        }
        if (isMounted) {
          setAnnouncement({
            title: title ?? 'Admin Broadcast',
            subject,
            body: finalBody,
          });
          const { DeviceEventEmitter } = require('react-native');
          DeviceEventEmitter.emit('refreshAlerts');
        }
      },
      (response) => {
        const { title, body, data } = response.notification.request.content;
        const payload = data ?? {};
        const notifType = String(payload.type ?? 'broadcast').toLowerCase();
        const notifStatus = String(payload.status ?? '').toLowerCase();

        if (
          notifType === 'sos_resolved' ||
          (notifType === 'sos' && notifStatus === 'resolved')
        ) {
          void storageService.setSosStatus('safe');
          const { DeviceEventEmitter } = require('react-native');
          DeviceEventEmitter.emit('sosResolvedByAdmin', payload);
          return;
        }

        const parsed = parseBroadcastMessage(payload.body ?? payload.message ?? body ?? '');
        const subject = payload.subject ?? title ?? parsed.subject;
        const finalBody = payload.body ?? payload.message ?? parsed.body;
        if (isMounted) {
          setAnnouncement({
            title: title ?? 'Admin Broadcast',
            subject,
            body: finalBody,
          });
          const { DeviceEventEmitter } = require('react-native');
          DeviceEventEmitter.emit('refreshAlerts');
        }
      }
    );

    return () => {
      isMounted = false;
      clearInterval(interval);
      cleanup();
    };
  }, []);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="(adminTabs)" options={{ animation: 'fade' }} />
      </Stack>
      <AnnouncementModal
        visible={!!announcement}
        title={announcement?.title ?? ''}
        subject={announcement?.subject}
        message={announcement?.body ?? ''}
        onClose={() => setAnnouncement(null)}
      />
    </>
  );
}
