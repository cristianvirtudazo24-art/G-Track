import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Safely determine if the expo-notifications native module is available.
 *
 * In SDK 53+, `Constants.appOwnership` may be null even in Expo Go, so we
 * probe the native side directly via requireOptionalNativeModule instead.
 */
const isNotificationsAvailable = (): boolean => {
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core');
    const appModule = requireOptionalNativeModule('ExpoApplication');
    if (!appModule) return false;
    return true;
  } catch {
    return false;
  }
};

/** Cached once at startup. */
const notificationsAvailable = isNotificationsAvailable();

/**
 * Lazy-load expo-notifications only when the native side is confirmed present.
 * Returns null in Expo Go or any environment without the native module.
 */
const getNotifications = () => {
  if (!notificationsAvailable) return null;
  try {
    return require('expo-notifications');
  } catch {
    return null;
  }
};

/** Notification type — drives which Android channel (and sound) is used. */
export type NotificationType = 'broadcast' | 'message';

/**
 * Ensure both Android notification channels are registered.
 * Each channel has a distinct sound name that matches a file in
 * android/app/src/main/res/raw/ (for production builds).
 */
async function ensureChannels(Notifications: any) {
  if (Platform.OS !== 'android') return;

  // Broadcast channel — high importance, loud chime
  await Notifications.setNotificationChannelAsync('broadcast-channel', {
    name: 'Campus Broadcasts',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 500, 150, 500],
    lightColor: '#1E2F97',
    sound: 'broadcast_alert', // matches assets/sounds/broadcast_alert.mp3 in prod builds
  });

  // Message channel — max importance, soft ping
  await Notifications.setNotificationChannelAsync('message-channel', {
    name: 'Admin Messages',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 150],
    lightColor: '#10B981',
    sound: 'message_ping', // matches assets/sounds/message_ping.mp3 in prod builds
  });
}

/**
 * Schedule a local notification immediately.
 * Pass `type` to route it through the correct Android channel.
 */
export async function scheduleLocalNotification(
  title: string,
  previewText: string,
  data: Record<string, any> = {},
  type: NotificationType = 'broadcast'
) {
  try {
    const Notifications = getNotifications();
    if (!Notifications) return;

    const channelId = type === 'message' ? 'message-channel' : 'broadcast-channel';

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: previewText,
        data,
        sound: true,
        priority: 'high',
        ...(Platform.OS === 'android' ? { channelId } : {}),
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('[notifications] Local notification suppressed (native module unavailable):', e);
  }
}

export async function registerForPushNotificationsAsync() {
  if (!notificationsAvailable) return null;

  try {
    const Notifications = getNotifications();
    if (!Notifications) return null;

    await ensureChannels(Notifications);

    let token: string | undefined;

    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') return null;

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        (Constants as any)?.easConfig?.projectId;

      try {
        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      } catch (e) {
        console.error('❌ Error getting Expo Push Token:', e);
      }
    }

    return token ?? null;
  } catch (e) {
    console.warn('[notifications] Push notification registration suppressed (native module unavailable)');
    return null;
  }
}

export function setupNotificationListeners(
  onNotificationReceived: (notification: any) => void,
  onNotificationResponse: (response: any) => void
) {
  if (!notificationsAvailable) return () => {};

  try {
    const Notifications = getNotifications();
    if (!Notifications) return () => {};

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    const notificationListener =
      Notifications.addNotificationReceivedListener(onNotificationReceived);
    const responseListener =
      Notifications.addNotificationResponseReceivedListener(onNotificationResponse);

    return () => {
      notificationListener?.remove?.();
      responseListener?.remove?.();
    };
  } catch (e) {
    console.warn('[notifications] Push notification listeners suppressed (native module unavailable)');
    return () => {};
  }
}
