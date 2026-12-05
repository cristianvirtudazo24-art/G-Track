import * as FileSystem from 'expo-file-system/legacy';
import { API_BASE_URL } from '../constants/Network';
import { ChatMessage, SOSAlertVideo } from '../types/index';
import { BaseApiService } from './BaseApiService';
import { normalizeHtml } from '../utils/helpers';
import {
  DEFAULT_ADMINS,
  MOCK_BROADCASTS,
  MOCK_CHAT_MESSAGES,
  MOCK_LOCATIONS,
  MOCK_STUDENTS,
} from './mockData';
import { StorageService, storageService } from './StorageService';

export class NotificationService extends BaseApiService {
  constructor(private readonly storage: StorageService) {
    super();
  }

  private resolveStudentName(raw: any): string {
    if (!raw || typeof raw !== 'object') return '';
    const nested = raw.student || raw.user || {};
    const joinedMain = [
      raw.first_name || raw.fname || raw.firstname,
      raw.middle_name || raw.mname,
      raw.last_name || raw.lname || raw.lastname,
    ]
      .filter((v) => typeof v === 'string' && v.trim() !== '')
      .join(' ')
      .trim();
    const joinedNested = [
      nested.first_name || nested.fname || nested.firstname,
      nested.middle_name || nested.mname,
      nested.last_name || nested.lname || nested.lastname,
    ]
      .filter((v) => typeof v === 'string' && v.trim() !== '')
      .join(' ')
      .trim();

    const candidates = [
      raw.name,
      raw.full_name,
      raw.fullname,
      raw.student_name,
      raw.studentName,
      joinedMain,
      nested.name,
      nested.full_name,
      nested.fullname,
      nested.student_name,
      nested.studentName,
      joinedNested,
    ];

    for (const c of candidates) {
      if (typeof c === 'string') {
        const trimmed = c.trim();
        if (trimmed && trimmed.toLowerCase() !== 'unknown student' && trimmed.toLowerCase() !== 'unknown') {
          return trimmed;
        }
      }
    }
    return '';
  }

  private resolveStudentClassYear(raw: any, studentCode?: string): string {
    const nested = raw?.student || raw?.user || {};
    const candidates = [
      raw?.class,
      raw?.class_year,
      raw?.batch,
      raw?.year,
      raw?.cohort,
      raw?.graduation_year,
      nested?.class,
      nested?.class_year,
      nested?.batch,
      nested?.year,
      nested?.cohort,
      nested?.graduation_year,
    ];

    for (const c of candidates) {
      if (c !== undefined && c !== null && String(c).trim() !== '' && String(c).trim() !== '—') {
        return String(c).replace(/^class\s*/i, '').trim();
      }
    }

    // Fallback: extract 4-digit cohort year from student_id code (e.g. STU2025001 -> 2025)
    const code = String(
      studentCode || raw?.student_id || nested?.student_id || ''
    ).trim();
    const yearMatch = code.match(/(?:^|[^\d])(20\d{2})(?:\d|$)/);
    if (yearMatch?.[1]) {
      return yearMatch[1];
    }

    return '';
  }

  public async getStudents(): Promise<any[]> {
    return this.executeWithFallback(
      async () => {
        const [statusRes, studentsRes, locationsRes, statsRes] = await Promise.all([
          this.client.get('/status/all').catch(() => null),
          this.client.get('/students').catch(() => null),
          this.client.get('/location/all').catch(() => null),
          this.client.get('/dashboard/stats').catch(() => null),
        ]);

        const extractArray = (res: any): any[] => {
          if (!res?.data) return [];
          const d = res.data;
          const arr = Array.isArray(d)
            ? d
            : d.students || d.locations || d.data || [];
          return Array.isArray(arr) ? arr : [];
        };

        const statusList = extractArray(statusRes);
        const directStudentsList = extractArray(studentsRes);
        const locationList = extractArray(locationsRes);
        const statsStudentsList = Array.isArray(statsRes?.data?.students)
          ? statsRes.data.students
          : [];

        // Index richer student profiles by both numeric DB id and student_id code
        const profileLookup = new Map<string, any>();
        const registerProfile = (entry: any) => {
          if (!entry || typeof entry !== 'object') return;
          const merged = entry.student ? { ...entry, ...entry.student } : entry;
          const keys = [
            merged.id !== undefined && merged.id !== null ? `id:${String(merged.id).trim()}` : '',
            merged.student_id ? `code:${String(merged.student_id).trim().toLowerCase()}` : '',
          ].filter(Boolean);

          keys.forEach((k) => {
            const existing = profileLookup.get(k) || {};
            const existingName = this.resolveStudentName(existing);
            const incomingName = this.resolveStudentName(merged);
            const existingClass = this.resolveStudentClassYear(existing);
            const incomingClass = this.resolveStudentClassYear(merged);
            profileLookup.set(k, {
              ...existing,
              ...merged,
              name: incomingName || existingName || merged.name || existing.name,
              class: incomingClass || existingClass || merged.class || existing.class,
            });
          });
        };

        // Feed enrichment sources (locations, dashboard stats, and /students)
        locationList.forEach(registerProfile);
        statsStudentsList.forEach(registerProfile);
        directStudentsList.forEach(registerProfile);

        const primaryList =
          statusList.length > 0
            ? statusList
            : directStudentsList.length > 0
              ? directStudentsList
              : statsStudentsList.length > 0
                ? statsStudentsList
                : locationList;

        if (!Array.isArray(primaryList) || primaryList.length === 0) {
          return this.isMockFallbackEnabled ? MOCK_STUDENTS : [];
        }

        return primaryList.map((raw: any) => {
          const nested = raw?.student || {};
          const rawDbId = nested.id ?? raw?.id;
          const rawCode = nested.student_id || raw?.student_id || '';
          const enriched =
            (rawDbId !== undefined && profileLookup.get(`id:${String(rawDbId).trim()}`)) ||
            (rawCode && profileLookup.get(`code:${String(rawCode).trim().toLowerCase()}`)) ||
            {};

          const combined = { ...enriched, ...nested, ...raw };
          const resolvedName =
            this.resolveStudentName(raw) ||
            this.resolveStudentName(nested) ||
            this.resolveStudentName(enriched) ||
            'Unknown Student';
          const resolvedClass =
            this.resolveStudentClassYear(combined, rawCode) || '';

          return {
            ...combined,
            id: rawDbId ?? enriched.id ?? rawCode,
            student_id: rawCode || enriched.student_id || String(rawDbId ?? ''),
            name: resolvedName,
            class: resolvedClass,
            status: raw?.status || enriched?.status || 'offline',
          };
        });
      },
      () => (this.isMockFallbackEnabled ? MOCK_STUDENTS : []),
      'getStudents'
    );
  }

  public async getAdmins(): Promise<any[]> {
    return this.executeWithFallback(
      async () => {
        const response = await this.client.get('/admins');
        const rawData = response.data?.admins || response.data?.data || response.data || [];
        if (Array.isArray(rawData) && rawData.length > 0) {
          return rawData.map((admin: any) => ({
            ...admin,
            id: String(admin.id ?? admin.admin_id ?? admin.staff_id),
            name: admin.name || admin.full_name || admin.admin_name || 'Admin',
          }));
        }
        return this.isMockFallbackEnabled ? DEFAULT_ADMINS : [];
      },
      () => (this.isMockFallbackEnabled ? DEFAULT_ADMINS : []),
      'getAdmins'
    );
  }

  public async uploadProfilePicture(studentId: string | number, imageUri: string): Promise<any> {
    try {
      const uploadUrl = `${API_BASE_URL}/student/upload-profile-picture`;
      const uploadType =
        (FileSystem as any).FileSystemUploadType?.MULTIPART ??
        (FileSystem as any).UploadType?.MULTIPART ??
        1;

      const uploadResult = await FileSystem.uploadAsync(uploadUrl, imageUri, {
        httpMethod: 'POST',
        uploadType,
        fieldName: 'profile_picture',
        parameters: {
          student_id: String(studentId),
        },
        headers: {
          Accept: 'application/json',
        },
      });

      let responseData: any;
      try {
        responseData = JSON.parse(uploadResult.body);
      } catch {
        responseData = uploadResult.body;
      }

      if (uploadResult.status >= 200 && uploadResult.status < 300) {
        return responseData;
      }
      return null;
    } catch (err) {
      console.error('❌ API Error: Profile picture upload failed', err);
      return null;
    }
  }

  public async uploadEmergencyVideo(payload: {
    videoUri: string;
    studentId: string;
    message?: string;
    latitude?: string | number;
    longitude?: string | number;
    isEmergency?: boolean;
  }): Promise<any> {
    const {
      videoUri,
      studentId,
      message,
      latitude,
      longitude,
      isEmergency = false,
    } = payload;

    if (!videoUri) {
      console.error('❌ API Error: Video Upload Failed - missing video URI');
      return null;
    }

    await this.storage.saveLatestEmergencyVideo({
      studentId: String(studentId),
      videoUri,
      timestamp: new Date().toISOString(),
    });

    if (!this.isRealApiEnabled) {
      console.log('📹 [DEV MOCK] Simulated video upload success for offline testing');
      return { success: true, message: 'Emergency Video Feed Uploaded' };
    }

    const uploadUrl = `${API_BASE_URL}/notifications/send`;
    const resolvedLat =
      latitude !== undefined && latitude !== null && String(latitude).trim() !== ''
        ? String(latitude)
        : '10.2952';
    const resolvedLon =
      longitude !== undefined && longitude !== null && String(longitude).trim() !== ''
        ? String(longitude)
        : '123.8955';

    const parameters: Record<string, string> = {
      student_id: String(studentId),
      target: isEmergency ? 'sos' : 'student_message',
      type: isEmergency ? 'sos' : 'student_message',
      sos_status: isEmergency ? 'help' : 'safe',
      message: message || 'Emergency - I Need Help',
      latitude: resolvedLat,
      longitude: resolvedLon,
    };

    try {
      const uploadType =
        (FileSystem as any).FileSystemUploadType?.MULTIPART ??
        (FileSystem as any).UploadType?.MULTIPART ??
        1;

      console.log(`📤 Uploading emergency video to ${uploadUrl} for student ${studentId}...`);
      const uploadResult = await FileSystem.uploadAsync(uploadUrl, videoUri, {
        httpMethod: 'POST',
        uploadType,
        fieldName: 'video',
        mimeType: 'video/mp4',
        parameters,
        headers: {
          Accept: 'application/json',
        },
      });
      console.log(`✅ Video upload HTTP status: ${uploadResult.status}`, uploadResult.body);

      let responseData: any;
      try {
        responseData = JSON.parse(uploadResult.body);
      } catch {
        responseData = uploadResult.body;
      }

      if (uploadResult.status >= 200 && uploadResult.status < 300) {
        return responseData || { success: true };
      }

      if (!this.isMockFallbackEnabled) {
        console.warn(
          `⚠️ Server rejected video upload (HTTP ${uploadResult.status}):`,
          uploadResult.body
        );
        return null;
      }

      return { success: true, message: 'Emergency Video Feed Uploaded' };
    } catch (err) {
      if (!this.isMockFallbackEnabled) {
        console.warn('⚠️ Video upload network/file error:', err);
        return null;
      }
      return { success: true, message: 'Emergency Video Feed Uploaded' };
    }
  }

  public async sendAnnouncement(payload: {
    message: string;
    title?: string;
    targetClass: string;
    adminId?: string | number;
    adminName?: string;
  }): Promise<any> {
    const createBroadcastRecord = (id?: string | number) => ({
      id: String(id || Math.random()),
      title: payload.title || 'Announcement',
      message: payload.message,
      sentBy: payload.adminName || 'Admin',
      sentByAdminId: payload.adminId || 1,
      timestamp: new Date().toISOString(),
      targetClass: payload.targetClass,
      targetClasses: payload.targetClass === 'all' ? ['All'] : [payload.targetClass],
      status: 'outbound' as const,
      type: 'broadcast' as const,
    });

    try {
      const requestPayload = {
        target: payload.targetClass,
        subject: payload.title || 'Announcement',
        message: payload.message,
        admin_name: payload.adminName || 'Admin',
      };

      const response = await this.client.post('/admin/broadcast', requestPayload);
      if (response.status === 200 || response.status === 201 || response.data) {
        const resultData = response.data?.data || response.data?.notification || response.data;
        const newBroadcast = createBroadcastRecord(resultData?.id);
        await this.storage.prependSentBroadcast(newBroadcast);
        return resultData || response.data;
      }
      return response.data;
    } catch {
      const fallbackBroadcast = createBroadcastRecord();
      MOCK_BROADCASTS.unshift(fallbackBroadcast);
      await this.storage.prependSentBroadcast(fallbackBroadcast);
      return fallbackBroadcast;
    }
  }

  public async sendStudentMessage(
    studentId: string | number,
    message: string,
    adminId?: string
  ): Promise<any> {
    const newMsgItem = {
      id: `local_m_${Date.now()}`,
      student_id: studentId,
      target: 'student_message',
      message,
      text: message,
      sender_type: 'student' as const,
      sender: 'student' as const,
      admin_id: adminId || '1',
      created_at: new Date().toISOString(),
      timestamp: new Date().toISOString(),
    };

    try {
      await this.storage.appendStudentLocalMessage(studentId, newMsgItem);

      if (!MOCK_CHAT_MESSAGES[String(studentId)]) {
        MOCK_CHAT_MESSAGES[String(studentId)] = [];
      }
      MOCK_CHAT_MESSAGES[String(studentId)].push({
        id: newMsgItem.id,
        sender: 'student',
        text: message,
        timestamp: newMsgItem.created_at,
        senderName: 'Student',
        adminId,
      });
    } catch {}

    return this.executeWithFallback(
      async () => {
        const payload: any = {
          student_id: studentId,
          target: 'student_message',
          message,
        };
        if (adminId) payload.admin_id = adminId;
        const response = await this.client.post('/notifications/send', payload);
        return response.data;
      },
      () => ({ success: true, message: 'Message stored locally', data: newMsgItem }),
      'sendStudentMessage'
    );
  }

  public async updatePushToken(studentId: string | number, token: string): Promise<any> {
    return this.executeWithFallback(
      async () => {
        const response = await this.client.post('/update-push-token', {
          student_id: studentId,
          push_token: token,
        });
        return response.data;
      },
      () => ({ success: true }),
      'updatePushToken'
    );
  }

  /**
   * Strictly fetches the student's notifications from GET /api/notifications/{student_id}
   * without offline fallback, returning the most recent item where type === 'sos'.
   * Returns `{ networkError: true, latestSos: null }` if the request fails or phone is offline.
   */
  public async getLatestStudentSosNotification(
    studentId: string | number
  ): Promise<{ networkError: boolean; latestSos: any | null; allSosIds: string[] }> {
    if (!this.isRealApiEnabled) {
      return { networkError: true, latestSos: null, allSosIds: [] };
    }

    try {
      const response = await this.client.get(`/notifications/${studentId}`);
      const list =
        response.data?.notifications ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : null);

      if (!Array.isArray(list)) {
        return { networkError: false, latestSos: null, allSosIds: [] };
      }

      const sosItems = list.filter(
        (item: any) => String(item?.type || '').toLowerCase().trim() === 'sos'
      );

      if (sosItems.length === 0) {
        return { networkError: false, latestSos: null, allSosIds: [] };
      }

      // Sort descending so index 0 is guaranteed to be the most recent SOS notification
      const sorted = [...sosItems].sort((a: any, b: any) => {
        const timeA = a?.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b?.created_at ? new Date(b.created_at).getTime() : 0;
        if (timeA !== timeB && !Number.isNaN(timeA) && !Number.isNaN(timeB)) {
          return timeB - timeA;
        }
        return Number(b?.id || 0) - Number(a?.id || 0);
      });

      const allSosIds = sorted
        .filter((item: any) => String(item?.status || '').toLowerCase().trim() === 'resolved')
        .map((item: any) => String(item.id));

      return {
        networkError: false,
        latestSos: sorted[0],
        allSosIds,
      };
    } catch {
      // Rule 4: If request fails or phone is offline, do NOT assume the alert was resolved
      return { networkError: true, latestSos: null, allSosIds: [] };
    }
  }

  public async getStudentNotifications(studentId: string | number): Promise<{ notifications: any[]; data: any[] }> {
    const [localMsgs, localBroadcasts] = await Promise.all([
      this.storage.getStudentLocalMessages(studentId),
      this.storage.getSentBroadcasts(),
    ]);
    const rawCombined = this.isMockFallbackEnabled
      ? [...localMsgs, ...localBroadcasts, ...MOCK_BROADCASTS]
      : [...localMsgs, ...localBroadcasts];
    const seenIds = new Set<string>();
    const localCombined = rawCombined.filter((item: any, idx: number) => {
      const key = String(item?.id ?? `fallback_${idx}`);
      if (seenIds.has(key)) return false;
      seenIds.add(key);
      return true;
    });

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get(`/notifications/${studentId}`);
        const serverNotifications = response.data?.notifications || response.data?.data || response.data || [];
        if (Array.isArray(serverNotifications)) {
          return { notifications: serverNotifications, data: serverNotifications };
        }
        return { notifications: localCombined, data: localCombined };
      },
      () => ({ notifications: localCombined, data: localCombined }),
      'getStudentNotifications'
    );
  }

  public async getChatMessages(studentId: string | number): Promise<ChatMessage[]> {
    const getFallbackMessages = (): ChatMessage[] =>
      this.isMockFallbackEnabled
        ? MOCK_CHAT_MESSAGES[String(studentId)] || [
            {
              id: 'm-default',
              sender: 'student',
              text: 'Hello admin!',
              timestamp: new Date().toISOString(),
              senderName: 'Student',
            },
          ]
        : [];

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get(`/notifications/${studentId}`);
        let notifications = response.data?.notifications || response.data?.data || response.data || [];
        if (!Array.isArray(notifications)) notifications = [];

        notifications = notifications.filter((msg: any) => {
          const rawType = String(msg.type || '').toLowerCase().trim();
          const rawTarget = String(msg.target || '').toLowerCase().trim();
          // Exclude SOS alerts and campus-wide broadcasts from 1-on-1 student chat
          if (
            rawType === 'sos' ||
            rawTarget === 'sos' ||
            rawType === 'broadcast' ||
            rawType === 'announcement'
          ) {
            return false;
          }
          const msgStudentId = msg.student_id || msg.studentId || msg.student?.id;
          return String(msgStudentId) === String(studentId);
        });

        const seenMsgIds = new Set<string>();
        return notifications
          .map((msg: any, idx: number) => {
            const adminId = msg.admin_id || msg.adminId || msg.admin?.id;
            const rawSender = String(msg.sender_type || msg.sender || '').toLowerCase().trim();
            const rawType = String(msg.type || '').toLowerCase().trim();
            const rawTarget = String(msg.target || '').toLowerCase().trim();
            const isStudentSender =
              rawSender === 'student' ||
              rawType === 'student_message' ||
              rawTarget === 'student_message';
            const sender: 'admin' | 'student' = isStudentSender ? 'student' : 'admin';
            const rawId = String(msg.id ?? msg.message_id ?? `msg_${idx}_${msg.created_at || ''}`);
            const cleanText = normalizeHtml(String(msg.message || msg.text || ''));
            return {
              id: rawId,
              sender,
              text: cleanText,
              timestamp: msg.created_at || msg.timestamp || new Date().toISOString(),
              senderName: msg.sender_name || (sender === 'admin' ? 'Admin' : 'Student'),
              adminId,
            } as ChatMessage;
          })
          .filter((msg: ChatMessage) => {
            if (!msg.text) return false;
            if (seenMsgIds.has(String(msg.id))) return false;
            seenMsgIds.add(String(msg.id));
            return true;
          })
          .sort(
            (a: ChatMessage, b: ChatMessage) =>
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          );
      },
      getFallbackMessages,
      'getChatMessages'
    );
  }

  public async sendChatMessage(
    studentId: string | number,
    message: string,
    adminId?: string,
    adminName?: string
  ): Promise<ChatMessage | null> {
    const chatMessage: ChatMessage = {
      id: `local_adm_${Date.now()}`,
      sender: 'admin',
      text: message,
      timestamp: new Date().toISOString(),
      senderName: adminName || 'Admin',
      adminId: adminId || '1',
    };

    try {
      if (!MOCK_CHAT_MESSAGES[String(studentId)]) {
        MOCK_CHAT_MESSAGES[String(studentId)] = [];
      }
      MOCK_CHAT_MESSAGES[String(studentId)].push(chatMessage);

      await this.storage.appendStudentLocalMessage(studentId, {
        id: chatMessage.id,
        student_id: studentId,
        type: 'admin_reply',
        sender_type: 'admin',
        sender: 'admin',
        admin_id: adminId || '1',
        admin_name: adminName || 'Admin',
        message,
        text: message,
        created_at: chatMessage.timestamp,
        timestamp: chatMessage.timestamp,
      });
    } catch {}

    return this.executeWithFallback<ChatMessage>(
      async () => {
        const payload = {
          message,
          admin_id: adminId ? Number(adminId) : 1,
          admin_name: adminName || 'Admin',
        };
        const response = await this.client.post(`/admin/message/send/${studentId}`, payload);
        const responseAdminId = response.data.admin_id || response.data.adminId || adminId;
        return {
          id: response.data.id || response.data.message_id || chatMessage.id,
          sender: 'admin' as const,
          text: message,
          timestamp: response.data.created_at || new Date().toISOString(),
          senderName: response.data.admin_name || adminName || 'Admin',
          adminId: responseAdminId,
        };
      },
      () => chatMessage,
      'sendChatMessage'
    );
  }

  public async getSosAlerts(): Promise<SOSAlertVideo[]> {
    const getFallbackSosAlerts = (): SOSAlertVideo[] =>
      this.isMockFallbackEnabled
        ? MOCK_LOCATIONS.filter((loc: any) => loc.sos_status === 'help').map((loc: any) => ({
            id: String(loc.id),
            studentId: loc.student?.id || loc.student_id || 'N/A',
            studentName: loc.student?.name || 'Unknown Student',
            videoUrl: '',
            latitude: parseFloat(loc.latitude as any) || 0,
            longitude: parseFloat(loc.longitude as any) || 0,
            timestamp: loc.recorded_at || loc.created_at || new Date().toISOString(),
            message: loc.message || 'SOS Alert Triggered',
          }))
        : [];

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get('/location/all');
        const locations = Array.isArray(response.data)
          ? response.data
          : response.data?.locations || response.data?.data || [];
        const sosLocations = locations.filter((loc: any) => {
          const st = String(loc.sos_status || '').toLowerCase().trim();
          return st === 'help' || st === 'danger' || st === 'sos';
        });

        const result = await Promise.all(
          sosLocations.map(async (loc: any) => {
            const studentDbId = loc.student?.id || loc.student_id || loc.student?.student_id;
            let videoUrl = '';
            let message = loc.message || 'SOS Alert Triggered';
            let notificationId = loc.id;
            let sosNotif: any = null;

            if (studentDbId) {
              try {
                const notifResponse = await this.client.get(`/notifications/${studentDbId}`);
                const notifications = notifResponse.data?.notifications || notifResponse.data || [];

                if (Array.isArray(notifications)) {
                  const sosCandidates = notifications
                    .filter(
                      (notif: any) =>
                        notif.type === 'sos' ||
                        notif.target === 'sos' ||
                        notif.video_url ||
                        notif.video_path ||
                        notif.video ||
                        (notif.media_url && !notif.media_url.match(/\.(mp3|wav)$/i)) ||
                        (notif.mediaUrl && !notif.mediaUrl.match(/\.(mp3|wav)$/i))
                    )
                    .sort((a: any, b: any) => {
                      const tA = a?.created_at ? new Date(a.created_at).getTime() : 0;
                      const tB = b?.created_at ? new Date(b.created_at).getTime() : 0;
                      if (tA !== tB && !Number.isNaN(tA) && !Number.isNaN(tB)) {
                        return tB - tA;
                      }
                      return Number(b?.id || 0) - Number(a?.id || 0);
                    });

                  // Inspect newest SOS notifications first to find the latest alert (and its video)
                  for (const candidate of sosCandidates.slice(0, 3)) {
                    const directUrl =
                      candidate.video_url ||
                      candidate.video_path ||
                      candidate.video ||
                      (candidate.media_url && !candidate.media_url.match(/\.(mp3|wav)$/i)
                        ? candidate.media_url
                        : '') ||
                      (candidate.mediaUrl && !candidate.mediaUrl.match(/\.(mp3|wav)$/i)
                        ? candidate.mediaUrl
                        : '') ||
                      '';

                    let fetchedUrl = directUrl;
                    if (!fetchedUrl && candidate.id) {
                      try {
                        const videoRes = await this.client.get(`/notification/${candidate.id}/video`);
                        const vData = videoRes.data;
                        fetchedUrl =
                          vData?.video_url ||
                          vData?.url ||
                          vData?.file_path ||
                          vData?.data?.video_url ||
                          vData?.data?.url ||
                          '';
                      } catch {}
                    }

                    if (!sosNotif) {
                      sosNotif = candidate;
                      notificationId = candidate.id;
                      message = candidate.message || message;
                    }

                    if (fetchedUrl) {
                      sosNotif = candidate;
                      notificationId = candidate.id;
                      message = candidate.message || message;
                      videoUrl = fetchedUrl;
                      break;
                    }
                  }
                }

                // Fallback: Check GET /api/student/{student_id}/latest-video if videoUrl is still empty
                if (!videoUrl) {
                  try {
                    const latestRes = await this.client.get(`/student/${studentDbId}/latest-video`);
                    const lData = latestRes.data;
                    videoUrl =
                      lData?.video_url ||
                      lData?.url ||
                      lData?.file_path ||
                      lData?.data?.video_url ||
                      lData?.data?.url ||
                      '';
                    if (lData?.emergency_alert_id || lData?.notification_id || lData?.id) {
                      notificationId =
                        lData.emergency_alert_id || lData.notification_id || lData.id;
                    }
                  } catch {}
                }
              } catch {}
            }

            return {
              id: String(notificationId),
              studentId: loc.student?.student_id || loc.student?.id || loc.student_id || 'N/A',
              studentName: loc.student?.name || 'Unknown Student',
              videoUrl,
              latitude: parseFloat(loc.latitude) || 0,
              longitude: parseFloat(loc.longitude) || 0,
              timestamp: loc.recorded_at || loc.created_at || new Date().toISOString(),
              message,
            };
          })
        );

        return result;
      },
      getFallbackSosAlerts,
      'getSosAlerts'
    );
  }

  public async updateNotificationStatus(
    alertId: string | number,
    status: 'acknowledged' | 'resolved'
  ): Promise<any> {
    return this.executeWithFallback(
      async () => {
        const response = await this.client.put(`/notifications/${alertId}`, { status });
        return response.data;
      },
      () => ({ success: true, status }),
      'updateNotificationStatus'
    );
  }

  public async getBroadcastNotifications(): Promise<any[]> {
    const localBroadcasts = await this.storage.getSentBroadcasts();

    const mergeAndSort = (serverOrMockList: any[]) => {
      const merged = [...localBroadcasts];
      serverOrMockList.forEach((b: any) => {
        if (!merged.some((item: any) => String(item.id) === String(b.id))) {
          merged.push(b);
        }
      });
      merged.sort(
        (a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      return merged;
    };

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get('/notifications');
        const notifications =
          response.data?.data || response.data?.notifications || response.data || [];

        const broadcastNotifications = (Array.isArray(notifications) ? notifications : []).filter(
          (notif: any) =>
            notif.type === 'broadcast' ||
            notif.type === 'announcement' ||
            notif.target === 'all' ||
            /^\d{4}$/.test(String(notif.target || '').trim()) ||
            (notif.sender_type === 'admin' &&
              (notif.target_all === true || notif.target_class || notif.target))
        );

        const mapped = broadcastNotifications.map((notif: any) => ({
          id: String(notif.id),
          title: normalizeHtml(String(notif.title || notif.subject || 'Announcement')),
          message: normalizeHtml(String(notif.message || notif.content || '')),
          sentBy: notif.sent_by || notif.admin?.name || notif.admin_name || 'Admin',
          sentByAdminId: notif.admin_id || notif.adminId || notif.admin?.id,
          timestamp: notif.created_at || notif.timestamp || new Date().toISOString(),
          targetClass: notif.target_class || notif.class || notif.target,
          targetClasses:
            notif.target_classes ||
            (notif.target === 'all' ? ['All'] : [notif.target || 'All']),
          status: 'outbound' as const,
          type: 'broadcast' as const,
        }));

        return mergeAndSort(mapped);
      },
      () => mergeAndSort(this.isMockFallbackEnabled ? MOCK_BROADCASTS : []),
      'getBroadcastNotifications'
    );
  }
}

export const notificationService = new NotificationService(storageService);

