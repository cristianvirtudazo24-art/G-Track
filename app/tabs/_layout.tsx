import { Stack, useRouter } from 'expo-router';
import * as TaskManager from 'expo-task-manager';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { AnnouncementModal } from '../../components/AnnouncementModal';
import { useNotificationSound } from '../../hooks/useNotificationSound';
import { getStudentNotifications, syncStudentData, updatePushToken } from '../../services/api';
import {
  ensureLocalNotificationPermission,
  registerForPushNotificationsAsync,
  scheduleLocalNotification,
  setupNotificationListeners,
} from '../../services/notifications';
import { storageService } from '../../services/StorageService';
import { parseBroadcastMessage } from '../../utils/helpers';

const LOCATION_TASK_NAME = 'background-location-task';
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const REALTIME_POLL_INTERVAL_MS = 2500;
let lastSyncTime = 0;
let isNotifCheckInFlight = false;

const getNotificationTimestamp = (item: any): number => {
  const raw = item?.created_at || item?.timestamp || item?.updated_at;
  if (raw) {
    const parsed = new Date(raw).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Number(item?.id || 0);
};

const sortNewestFirst = (items: any[]): any[] =>
  [...items].sort((a, b) => {
    const tDiff = getNotificationTimestamp(b) - getNotificationTimestamp(a);
    if (tDiff !== 0) return tDiff;
    return Number(b?.id || 0) - Number(a?.id || 0);
  });

const isSosNotification = (item: any): boolean => {
  const type = String(item?.type || '').toLowerCase().trim();
  const target = String(item?.target || '').toLowerCase().trim();
  return type === 'sos' || target === 'sos';
};

const isAdminDirectMessage = (item: any, currentDbId: string): boolean => {
  if (isSosNotification(item)) return false;
  const type = String(item?.type || '').toLowerCase().trim();
  const target = String(item?.target || '').toLowerCase().trim();
  const senderType = String(item?.sender_type || item?.sender || '').toLowerCase().trim();

  // Never notify the student about messages they sent themselves
  if (senderType === 'student' || type === 'student_message' || target === 'student_message') {
    return false;
  }

  // Must not be a campus broadcast
  if (type === 'broadcast' || type === 'announcement') {
    return false;
  }

  const itemStudentId =
    item?.student_id ??
    item?.studentId ??
    item?.user_id ??
    item?.receiver_id ??
    item?.recipient_id ??
    item?.student?.id;

  const isMessageType =
    type === 'admin_reply' ||
    type === 'two_way' ||
    type === 'personal' ||
    type === 'chat' ||
    type === 'message' ||
    senderType === 'admin' ||
    (itemStudentId !== undefined &&
      itemStudentId !== null &&
      String(itemStudentId).trim() !== '' &&
      type !== 'info' &&
      type !== 'warning' &&
      type !== 'danger');

  if (!isMessageType) return false;

  if (itemStudentId !== undefined && itemStudentId !== null && String(itemStudentId).trim() !== '') {
    return String(itemStudentId) === String(currentDbId);
  }
  return true;
};

const isAdminBroadcast = (item: any, currentDbId: string): boolean => {
  if (isSosNotification(item)) return false;
  if (isAdminDirectMessage(item, currentDbId)) return false;
  const type = String(item?.type || '').toLowerCase().trim();
  const target = String(item?.target || '').toLowerCase().trim();
  const senderType = String(item?.sender_type || item?.sender || '').toLowerCase().trim();

  if (senderType === 'student' || target === 'student_message' || target === 'admin') {
    return false;
  }

  return (
    type === 'broadcast' ||
    type === 'announcement' ||
    type === 'info' ||
    type === 'warning' ||
    type === 'danger' ||
    target === 'all' ||
    target === 'broadcast'
  );
};

type InAppHandlers = {
  onBroadcastInApp?: (payload: { key: string; subject: string; body: string }) => void;
  onMessageInApp?: (payload: { key: string; senderName: string; preview: string }) => void;
};

/**
 * Shared notification checker used by both the active/minimized timer AND the
 * background location foreground service.
 * - Outside the app (`AppState.currentState !== 'active'`): posts a system notification bar card.
 * - Inside the app (`AppState.currentState === 'active'`): triggers in-app sound & UI handlers only.
 */
async function checkIncomingAdminNotifications(handlers?: InAppHandlers) {
  if (isNotifCheckInFlight) return;
  isNotifCheckInFlight = true;

  try {
    const [role, dbId] = await Promise.all([
      storageService.getUserRole(),
      storageService.getUserDbId(),
    ]);

    if (role !== 'student' || !dbId) return;

    const res = await getStudentNotifications(dbId);
    const notifications = Array.isArray(res?.notifications) ? res.notifications : [];

    const broadcasts = sortNewestFirst(
      notifications.filter((n: any) => isAdminBroadcast(n, dbId))
    );
    const adminMessages = sortNewestFirst(
      notifications.filter((n: any) => isAdminDirectMessage(n, dbId))
    );

    const seenState = await storageService.getSeenNotifState(dbId);
    const seenBroadcastSet = new Set(seenState.broadcastIds);
    const seenMessageSet = new Set(seenState.messageIds);

    // First-ever poll for this student: save existing items as baseline without alerting
    if (!seenState.initialized) {
      await storageService.saveSeenNotifState(dbId, {
        initialized: true,
        broadcastIds: broadcasts.map((b: any) => String(b.id ?? b.created_at ?? b.message)),
        messageIds: adminMessages.map((m: any) => String(m.id ?? m.created_at ?? m.message)),
      });
      return;
    }

    const isOutsideApp = AppState.currentState !== 'active';
    let stateDirty = false;

    // 1. Check for newly sent Admin Broadcasts
    const newBroadcasts = broadcasts.filter((b: any) => {
      const key = String(b.id ?? b.created_at ?? b.message);
      return !seenBroadcastSet.has(key);
    });

    if (newBroadcasts.length > 0) {
      newBroadcasts.forEach((b: any) => {
        seenBroadcastSet.add(String(b.id ?? b.created_at ?? b.message));
      });
      stateDirty = true;

      const latestBroadcast = newBroadcasts[0];
      const broadcastKey = String(latestBroadcast.id ?? latestBroadcast.created_at ?? Date.now());
      const rawMessage = latestBroadcast.message || latestBroadcast.text || '';
      const parsed = parseBroadcastMessage(rawMessage);
      const subject = latestBroadcast.title || latestBroadcast.subject || parsed.subject;
      const body = parsed.body;

      if (isOutsideApp) {
        const preview = body && body !== subject ? `${subject} — ${body}` : subject;
        await scheduleLocalNotification(
          'G!Track • Campus Broadcast',
          preview,
          { id: broadcastKey, subject, body },
          'broadcast'
        );
      } else {
        handlers?.onBroadcastInApp?.({ key: broadcastKey, subject, body });
      }
      DeviceEventEmitter.emit('refreshAlerts');
    }

    // 2. Check for newly sent Admin Direct Messages
    const newAdminMessages = adminMessages.filter((m: any) => {
      const key = String(m.id ?? m.created_at ?? m.message);
      return !seenMessageSet.has(key);
    });

    if (newAdminMessages.length > 0) {
      newAdminMessages.forEach((m: any) => {
        seenMessageSet.add(String(m.id ?? m.created_at ?? m.message));
      });
      stateDirty = true;

      const latestMessage = newAdminMessages[0];
      const messageKey = String(latestMessage.id ?? latestMessage.created_at ?? Date.now());
      const senderName =
        latestMessage.admin_name ||
        latestMessage.sender_name ||
        latestMessage.sender?.name ||
        latestMessage.admin?.name ||
        'Campus Admin';
      const preview = String(latestMessage.message || latestMessage.text || 'New message received');

      if (isOutsideApp) {
        await scheduleLocalNotification(
          `G!Track • Message from ${senderName}`,
          preview,
          { id: messageKey, subject: senderName, body: preview },
          'message'
        );
      } else {
        handlers?.onMessageInApp?.({ key: messageKey, senderName, preview });
      }
      DeviceEventEmitter.emit('refreshAlerts');
    }

    if (stateDirty) {
      await storageService.saveSeenNotifState(dbId, {
        initialized: true,
        broadcastIds: Array.from(seenBroadcastSet),
        messageIds: Array.from(seenMessageSet),
      });
    }
  } catch {
    // Ignore transient offline/network errors; next tick retries automatically
  } finally {
    isNotifCheckInFlight = false;
  }
}

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: any) => {
  if (error) return;
  if (data) {
    try {
      const role = await storageService.getUserRole();
      if (role !== 'student') return;
      const dbId = await storageService.getUserDbId();
      if (!dbId) return;

      // Also check for incoming Admin broadcasts/messages while the app is backgrounded
      await checkIncomingAdminNotifications();

      const now = Date.now();
      if (now - lastSyncTime < FIFTEEN_MINUTES) return;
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
  const router = useRouter();
  const [announcement, setAnnouncement] = useState<AnnouncementPayload | null>(null);
  const pushRegisteredForRef = useRef<string | null>(null);

  // Preload notification sounds (broadcast chime + message ping)
  const { playBroadcastSound, playMessageSound } = useNotificationSound();

  useEffect(() => {
    let isMounted = true;

    // Request notification bar permission early so outside-app notifications work immediately
    void ensureLocalNotificationPermission();

    const ensurePushTokenRegistered = async (dbId: string) => {
      if (pushRegisteredForRef.current === dbId) return;
      pushRegisteredForRef.current = dbId;
      try {
        const token = await registerForPushNotificationsAsync();
        if (token && isMounted) {
          await updatePushToken(dbId, token);
        }
      } catch {}
    };

    const runPoll = async () => {
      if (!isMounted) return;
      const [role, dbId] = await Promise.all([
        storageService.getUserRole(),
        storageService.getUserDbId(),
      ]);
      if (role === 'student' && dbId) {
        void ensurePushTokenRegistered(dbId);
      }

      await checkIncomingAdminNotifications({
        onBroadcastInApp: ({ key, subject, body }) => {
          void playBroadcastSound(key);
          if (isMounted) {
            setAnnouncement({ title: 'Admin Broadcast', subject, body });
          }
        },
        onMessageInApp: ({ key }) => {
          void playMessageSound(key);
        },
      });
    };

    // Poll continuously (both in-app and while minimized/backgrounded)
    void runPoll();
    const interval = setInterval(runPoll, REALTIME_POLL_INTERVAL_MS);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' || nextState === 'background') {
        void runPoll();
      }
    });

    const cleanup = setupNotificationListeners(
      (notification) => {
        const { title, body, data } = notification.request.content;
        const payload = data ?? {};
        const notifType = String(payload.type ?? 'broadcast').toLowerCase();
        const notifStatus = String(payload.status ?? '').toLowerCase();
        const notifKey = payload.id ?? notification.request.identifier;

        if (
          notifType === 'sos_resolved' ||
          (notifType === 'sos' && notifStatus === 'resolved')
        ) {
          void storageService.setSosStatus('safe');
          DeviceEventEmitter.emit('sosResolvedByAdmin', payload);
          return;
        }

        // Only run in-app sound/modal when the user is actively inside the app
        if (AppState.currentState === 'active') {
          const parsed = parseBroadcastMessage(payload.body ?? payload.message ?? body ?? '');
          const subject = payload.subject ?? title ?? parsed.subject;
          const finalBody = payload.body ?? payload.message ?? parsed.body;
          if (notifType === 'message' || notifType === 'admin_reply' || notifType === 'chat') {
            void playMessageSound(notifKey);
          } else {
            void playBroadcastSound(notifKey);
            if (isMounted) {
              setAnnouncement({
                title: title ?? 'Admin Broadcast',
                subject,
                body: finalBody,
              });
            }
          }
          DeviceEventEmitter.emit('refreshAlerts');
        }
      },
      (response) => {
        const { data } = response.notification.request.content;
        const payload = data ?? {};
        const notifType = String(payload.type ?? 'broadcast').toLowerCase();
        const notifStatus = String(payload.status ?? '').toLowerCase();

        if (
          notifType === 'sos_resolved' ||
          (notifType === 'sos' && notifStatus === 'resolved')
        ) {
          void storageService.setSosStatus('safe');
          DeviceEventEmitter.emit('sosResolvedByAdmin', payload);
          return;
        }

        // User tapped the system notification bar card -> open Alerts & Messages tab
        DeviceEventEmitter.emit('refreshAlerts');
        try {
          router.push('/tabs/(tabs)/alerts' as any);
        } catch {}
      }
    );

    return () => {
      isMounted = false;
      clearInterval(interval);
      appStateSub.remove();
      cleanup();
    };
  }, [playBroadcastSound, playMessageSound, router]);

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
