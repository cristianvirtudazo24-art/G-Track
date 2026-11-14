import { LocationService, locationService } from './LocationService';
import { NotificationService, notificationService } from './NotificationService';

export { LocationService, locationService, NotificationService, notificationService };

// ─── Location & Telemetry Facade Exports ─────────────────────────────────────
export const getRecentLocations = locationService.getRecentLocations.bind(locationService);
export const getStudentStatus = locationService.getStudentStatus.bind(locationService);
export const syncStudentData = locationService.syncStudentData.bind(locationService);
export const sendSOS = locationService.sendSOS.bind(locationService);
export const resolveSOSAlert = locationService.resolveSOSAlert.bind(locationService);
export const getAlerts = locationService.getAlerts.bind(locationService);
export const getDashboardStats = locationService.getDashboardStats.bind(locationService);

// ─── Notification, Media & Messaging Facade Exports ──────────────────────────
export const getStudents = notificationService.getStudents.bind(notificationService);
export const getAdmins = notificationService.getAdmins.bind(notificationService);
export const uploadProfilePicture = notificationService.uploadProfilePicture.bind(notificationService);
export const uploadEmergencyVideo = notificationService.uploadEmergencyVideo.bind(notificationService);
export const sendAnnouncement = notificationService.sendAnnouncement.bind(notificationService);
export const sendStudentMessage = notificationService.sendStudentMessage.bind(notificationService);
export const updatePushToken = notificationService.updatePushToken.bind(notificationService);
export const getLatestStudentSosNotification = notificationService.getLatestStudentSosNotification.bind(notificationService);
export const getStudentNotifications = notificationService.getStudentNotifications.bind(notificationService);
export const getChatMessages = notificationService.getChatMessages.bind(notificationService);
export const sendChatMessage = notificationService.sendChatMessage.bind(notificationService);
export const getSosAlerts = notificationService.getSosAlerts.bind(notificationService);
export const updateNotificationStatus = notificationService.updateNotificationStatus.bind(notificationService);
export const getBroadcastNotifications = notificationService.getBroadcastNotifications.bind(notificationService);
