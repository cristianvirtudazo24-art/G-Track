import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { AppState, Platform } from 'react-native';

/**
 * Safely determine if the expo-notifications native module is available.
 */
const isNotificationsAvailable = (): boolean => {
  if (Platform.OS === 'web') return false;
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core');
    const notifModule =
      requireOptionalNativeModule('ExpoNotifications') ||
      requireOptionalNativeModule('ExpoNotificationPresenter') ||
      requireOptionalNativeModule('ExpoApplication');
    return Boolean(notifModule);
  } catch {
    return false;
  }
};

const notificationsAvailable = isNotificationsAvailable();
let channelsReady = false;

const getNotifications = () => {
  if (!notificationsAvailable) return null;
  try {
    return require('expo-notifications');
  } catch {
    return null;
  }
};

/** Notification type — drives which Android channel is used. */
export type NotificationType = 'broadcast' | 'message';

const BROADCAST_CHANNEL_ID = 'gtrack-broadcast-v2';
const MESSAGE_CHANNEL_ID = 'gtrack-message-v2';

/**
 * Ensure high-priority Android notification channels exist so notifications
 * appear in the phone's notification bar & heads-up shade with sound & vibration.
 */
async function ensureChannels(Notifications: any) {
  if (Platform.OS !== 'android' || channelsReady) return;

  try {
    const publicVisibility = Notifications.AndroidNotificationVisibility?.PUBLIC;

    await Notifications.setNotificationChannelAsync(BROADCAST_CHANNEL_ID, {
      name: 'G!Track Campus Broadcasts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 150, 500],
      enableVibrate: true,
      lightColor: '#1E2F97',
      sound: 'default',
      ...(publicVisibility !== undefined ? { lockscreenVisibility: publicVisibility } : {}),
    });

    await Notifications.setNotificationChannelAsync(MESSAGE_CHANNEL_ID, {
      name: 'G!Track Admin Messages',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250],
      enableVibrate: true,
      lightColor: '#10B981',
      sound: 'default',
      ...(publicVisibility !== undefined ? { lockscreenVisibility: publicVisibility } : {}),
    });

    channelsReady = true;
  } catch (e) {
    console.warn('[notifications] Failed to initialize Android channels:', e);
  }
}

/**
 * Requests Android 13+ / iOS local notification permissions and configures channels.
 * Works inside both Expo Go and standalone APK builds.
 */
export async function ensureLocalNotificationPermission(): Promise<boolean> {
  if (!notificationsAvailable) return false;
  try {
    const Notifications = getNotifications();
    if (!Notifications) return false;

    await ensureChannels(Notifications);

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

/**
 * Posts a notification card to the mobile device's system notification bar.
 * Strictly ONLY fires when the user is OUTSIDE the app (`AppState.currentState !== 'active'`).
 */
export async function scheduleLocalNotification(
  title: string,
  previewText: string,
  data: Record<string, any> = {},
  type: NotificationType = 'broadcast'
) {
  // Strictly show in the OS notification bar ONLY when outside the app
  if (AppState.currentState === 'active') {
    return;
  }

  try {
    const Notifications = getNotifications();
    if (!Notifications) return;

    const granted = await ensureLocalNotificationPermission();
    if (!granted) return;

    const channelId = type === 'message' ? MESSAGE_CHANNEL_ID : BROADCAST_CHANNEL_ID;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: previewText,
        data: { ...data, type },
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority?.MAX ?? 'max',
        ...(Platform.OS === 'android' ? { channelId } : {}),
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('[notifications] Local notification failed:', e);
  }
}

export async function registerForPushNotificationsAsync() {
  if (!notificationsAvailable) return null;

  try {
    const Notifications = getNotifications();
    if (!Notifications) return null;

    const granted = await ensureLocalNotificationPermission();
    if (!granted) return null;

    let token: string | undefined;

    if (Device.isDevice) {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        (Constants as any)?.easConfig?.projectId;

      try {
        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      } catch {
        // Remote push tokens are unavailable inside Expo Go on Android SDK 53+;
        // local notification bar alerts continue to work normally.
      }
    }

    return token ?? null;
  } catch {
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
      handleNotification: async () => {
        // Only display system notification bar banners when the user is outside the app
        const isOutsideApp = AppState.currentState !== 'active';
        return {
          shouldShowAlert: isOutsideApp,
          shouldShowBanner: isOutsideApp,
          shouldShowList: isOutsideApp,
          shouldPlaySound: isOutsideApp,
          shouldSetBadge: isOutsideApp,
        };
      },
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
    console.warn('[notifications] Notification listeners suppressed:', e);
    return () => {};
  }
}
