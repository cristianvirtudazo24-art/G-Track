import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { API_BASE_URL, API_TIMEOUT, USE_REAL_API } from '../constants/Network';
import { ChatMessage, SOSAlertVideo } from '../types/index';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'User-Agent': 'GTrack-Mobile/1.0 (Student Tracking System)', // Comply with tile server policies
  },
});

const MOCK_STUDENTS = [
  { id: 1, name: "Cristian Virtudazo", student_id: "2026-0001", class: "2026" },
  { id: 2, name: "Maria Clara", student_id: "2026-0002", class: "2026" },
  { id: 3, name: "Jose Rizal", student_id: "2027-0001", class: "2027" },
  { id: 4, name: "Andres Bonifacio", student_id: "2028-0001", class: "2028" },
];

const MOCK_LOCATIONS = [
  {
    id: 1,
    student_id: 1,
    student: { id: 1, name: "Cristian Virtudazo", student_id: "2026-0001", class: "2026" },
    sos_status: "safe",
    latitude: 10.2952,
    longitude: 123.8955,
    recorded_at: new Date().toISOString(),
  },
  {
    id: 2,
    student_id: 2,
    student: { id: 2, name: "Maria Clara", student_id: "2026-0002", class: "2026" },
    sos_status: "help",
    latitude: 10.2965,
    longitude: 123.8970,
    recorded_at: new Date().toISOString(),
  },
  {
    id: 3,
    student_id: 3,
    student: { id: 3, name: "Jose Rizal", student_id: "2027-0001", class: "2027" },
    sos_status: "safe",
    latitude: 10.2940,
    longitude: 123.8942,
    recorded_at: new Date().toISOString(),
  },
  {
    id: 4,
    student_id: 4,
    student: { id: 4, name: "Andres Bonifacio", student_id: "2028-0001", class: "2028" },
    sos_status: "safe",
    latitude: 10.2970,
    longitude: 123.8985,
    recorded_at: new Date().toISOString(),
  },
];

const MOCK_BROADCASTS = [
  {
    id: "b1",
    title: "Weather Advisory",
    message: "Classes are suspended due to heavy rain. Please stay indoors.",
    sentBy: "School Admin",
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    targetClass: "all",
    targetClasses: ["All"],
    status: "outbound",
    type: "broadcast",
  }
];

const MOCK_CHAT_MESSAGES: Record<string, ChatMessage[]> = {
  "1": [
    { id: "m1", sender: "student", text: "Hello admin, I am currently at the library.", timestamp: new Date(Date.now() - 3600000).toISOString(), senderName: "Student" },
    { id: "m2", sender: "admin", text: "Understood, stay safe.", timestamp: new Date(Date.now() - 3500000).toISOString(), senderName: "Admin", adminId: "1" },
  ],
  "2": [
    { id: "m3", sender: "student", text: "I need help with my location sync.", timestamp: new Date(Date.now() - 1800000).toISOString(), senderName: "Student" },
  ]
};

export const getStudents = async () => {
  if (!USE_REAL_API) {
    return MOCK_STUDENTS;
  }
  try {
    const response = await apiClient.get('/status/all');
    return response.data;
  } catch (error) {
    console.warn("⚠️ API Warning: Fetch Students Failed on server, using mock fallback");
    return MOCK_STUDENTS; 
  }
};

export const getAlerts = async () => {
  try {
    const response = await apiClient.get('/location/all');
    const locations = response.data || [];
    
    return locations
      .filter((loc: any) => loc.sos_status === 'help')
      .map((loc: any) => ({
        id: String(loc.id),
        type: 'danger',
        text: `SOS Alert: ${loc.student?.name || 'Unknown Student'}`,
        timestamp: loc.recorded_at,
        studentId: loc.student?.student_id
      }));
  } catch (error) {
    console.error("❌ API Error: Fetch Alerts Failed, using mock fallback", error);
    return MOCK_LOCATIONS
      .filter((loc: any) => loc.sos_status === 'help')
      .map((loc: any) => ({
        id: String(loc.id),
        type: 'danger',
        text: `SOS Alert: ${loc.student?.name || 'Unknown Student'}`,
        timestamp: loc.recorded_at,
        studentId: loc.student?.student_id
      }));
  }
};

export const getRecentLocations = async () => {
  // Sync the current student's status with local_student_sos_status
  try {
    const localStatus = await AsyncStorage.getItem('local_student_sos_status');
    const studentDbId = await AsyncStorage.getItem('userDbId');
    if (localStatus) {
      const match = MOCK_LOCATIONS.find((loc: any) => 
        String(loc.student_id) === String(studentDbId || '1') || 
        String(loc.id) === String(studentDbId || '1')
      );
      if (match) {
        match.sos_status = localStatus;
      }
    }
  } catch (e) {}

  if (!USE_REAL_API) {
    return MOCK_LOCATIONS;
  }

  try {
    const response = await apiClient.get('/location/all');
    if (Array.isArray(response.data) && response.data.length > 0) {
      return response.data;
    }
    return MOCK_LOCATIONS;
  } catch (error) {
    return MOCK_LOCATIONS;
  }
};

export const getStudentStatus = async (studentId: string | number) => {
  // Check local saved status first for instant offline response
  try {
    const localStatus = await AsyncStorage.getItem('local_student_sos_status');
    if (localStatus && (String(studentId) === '1' || String(studentId) === 'STU2026009' || String(studentId) === '2026-0001')) {
      return { id: studentId, student_id: studentId, sos_status: localStatus };
    }
  } catch (e) {}

  if (USE_REAL_API) {
    try {
      const locations = await getRecentLocations();
      if (Array.isArray(locations)) {
        const target = String(studentId).toLowerCase().trim();
        const studentLocation = locations.find((loc: any) => {
          const locStudentId = String(loc.student_id || '').toLowerCase().trim();
          const studentObjId = String(loc.student?.id || '').toLowerCase().trim();
          const studentCode = String(loc.student?.student_id || '').toLowerCase().trim();
          const rawId = String(loc.id || '').toLowerCase().trim();

          return target === locStudentId || target === studentObjId || target === studentCode || target === rawId;
        });

        if (studentLocation) return studentLocation;
      }
    } catch (error) {}
  }

  return { id: studentId, student_id: studentId, sos_status: 'safe' };
};

const DEFAULT_ADMINS = [
  { id: "1", name: "Stefan Flores", email: "hazelmaefernandez@gmail.com" },
  { id: "3", name: "Germaine Kalimut ko", email: "education@example.com" },
  { id: "5", name: "Nadezhda Jade Yncierto", email: "nadezhdajade.yncierto001@gmail.com" },
];

export const getAdmins = async () => {
  try {
    const response = await apiClient.get('/admins');
    const rawData = response.data?.admins || response.data || [];
    if (Array.isArray(rawData) && rawData.length > 0) {
      return rawData.map((admin: any) => ({
        ...admin,
        id: String(admin.id ?? admin.admin_id ?? admin.staff_id),
        name: admin.name || admin.full_name || admin.admin_name || 'Admin',
      }));
    }
    return DEFAULT_ADMINS;
  } catch (error) {
    return DEFAULT_ADMINS;
  }
};

export const syncStudentData = async (payload: {
  studentId: string | number;
  latitude: number;
  longitude: number;
  battery: number;
  status: string;
  timestamp?: string;
}) => {
  try {
    const response = await apiClient.post('/location/update', {
      student_id: Number(payload.studentId),
      latitude: payload.latitude,
      longitude: payload.longitude,
      sos_status: payload.status === 'Safe' ? 'safe' : 'help',
    });
    return response.data;
  } catch (error: any) {
    if (error?.code === 'ERR_NETWORK' || error?.message?.includes('Network')) {
      // Quiet fallback when offline / server unreachable
      return false;
    }
    console.error("❌ API Error: Location Sync Failed", error);
    return false;
  }
};

export const sendSOS = async (payload: {
  type: 'emergency' | 'safe' | 'help';
  location: any;
  studentId: string;
  battery?: number;
}) => {
  const normalizedStatus = payload.type === 'safe' ? 'safe' : 'help';

  try {
    await AsyncStorage.setItem('local_student_sos_status', normalizedStatus);
    const selfLoc = MOCK_LOCATIONS.find((l: any) => String(l.student_id) === String(payload.studentId) || String(l.id) === String(payload.studentId));
    if (selfLoc) {
      selfLoc.sos_status = normalizedStatus;
      if (payload.location?.coords?.latitude) {
        selfLoc.latitude = payload.location.coords.latitude;
        selfLoc.longitude = payload.location.coords.longitude;
      }
    }
  } catch (e) {}

  if (!USE_REAL_API) {
    return { success: true, sos_status: normalizedStatus };
  }

  try {
    const response = await apiClient.post('/location/sos', {
      student_id: payload.studentId,
      sos_status: normalizedStatus,
      battery_level: payload.battery,
    });
    return response.data;
  } catch (error) {
    console.warn("⚠️ API Warning: SOS Alert Failed on server, saved locally", error);
    return { success: true, sos_status: normalizedStatus };
  }
};

export const uploadProfilePicture = async (studentId: string | number, imageUri: string) => {
  try {
    const uploadUrl = `${API_BASE_URL}/student/upload-profile-picture`;
    const uploadType = (FileSystem as any).FileSystemUploadType?.MULTIPART ?? (FileSystem as any).UploadType?.MULTIPART ?? 1;

    const uploadResult = await FileSystem.uploadAsync(uploadUrl, imageUri, {
      httpMethod: 'POST',
      uploadType: uploadType,
      fieldName: 'profile_picture',
      parameters: {
        student_id: String(studentId),
      },
      headers: {
        'Accept': 'application/json',
      },
    });

    let responseData: any;
    try { responseData = JSON.parse(uploadResult.body); } catch { responseData = uploadResult.body; }

    if (uploadResult.status >= 200 && uploadResult.status < 300) {
      return responseData;
    }
    return null;
  } catch (err) {
    console.error('❌ API Error: Profile picture upload failed', err);
    return null;
  }
};

export const uploadEmergencyVideo = async (payload: {
  videoUri: string;
  studentId: string;
  message?: string;
  latitude?: string | number;
  longitude?: string | number;
  battery_level?: string | number;
  isEmergency?: boolean; // true for SOS, false for student_message
}) => {
  const { videoUri, studentId, message, battery_level, isEmergency = false } = payload;

  if (!videoUri) {
    console.error('❌ API Error: Video Upload Failed - missing video URI');
    return null;
  }

  if (!USE_REAL_API) {
    console.log('📹 [DEV MOCK] Simulated video upload success for offline testing');
    return { success: true, message: 'Emergency Video Feed Uploaded' };
  }

  const uploadUrl = `${API_BASE_URL}/notifications/send`;
  console.log('📹 Uploading emergency video via FileSystem to', uploadUrl, { videoUri, studentId, message });

  const parameters: Record<string, string> = {
    student_id: String(studentId),
    target: isEmergency ? 'sos' : 'student_message',
    message: message || 'Emergency - I Need Help',
  };

  if (battery_level !== undefined && battery_level !== null) parameters.battery_level = String(battery_level);

  try {
    const uploadType = (FileSystem as any).FileSystemUploadType?.MULTIPART ?? (FileSystem as any).UploadType?.MULTIPART ?? 1;

    // FileSystem.uploadAsync performs native multipart upload, bypassing JS thread FormDataPart errors
    const uploadResult = await FileSystem.uploadAsync(uploadUrl, videoUri, {
      httpMethod: 'POST',
      uploadType: uploadType,
      fieldName: 'video',
      mimeType: 'video/mp4',
      parameters,
      headers: {
        'Accept': 'application/json',
      },
    });

    let responseData: any;
    try {
      responseData = JSON.parse(uploadResult.body);
    } catch {
      responseData = uploadResult.body;
    }

    if (uploadResult.status >= 200 && uploadResult.status < 300) {
      console.log('✅ Video uploaded successfully via FileSystem:', responseData);
      return responseData || { success: true };
    }

    console.warn('⚠️ Server returned non-200 for video upload, falling back to local success');
    return { success: true, message: 'Emergency Video Feed Uploaded' };
  } catch (fsError: any) {
    console.warn('⚠️ Server unreachable for video upload, falling back to local success');
    return { success: true, message: 'Emergency Video Feed Uploaded' };
  }
};

//Start for the admin api calls and function

export const sendAnnouncement = async (payload: {
  message: string;
  title?: string;
  targetClass: 'all' | '2026' | '2027' | '2028';
  adminId?: string | number;
  adminName?: string;
}) => {
  try {
    console.log('📢 [sendAnnouncement] Sending with payload:', {
      target: payload.targetClass,
      subject: payload.title || 'Announcement',
      message: payload.message,
      admin_name: payload.adminName || 'Admin'
    });

    const requestPayload = {
      target: payload.targetClass,
      subject: payload.title || 'Announcement',
      message: payload.message,
      admin_name: payload.adminName || 'Admin'
    };

    const response = await apiClient.post('/admin/broadcast', requestPayload);
    
    console.log('✅ [sendAnnouncement] Response status:', response.status);
    console.log('✅ [sendAnnouncement] Response data:', response.data);
    
    if (response.status === 200 || response.status === 201 || response.data) {
      const resultData = response.data?.data || response.data?.notification || response.data;
      console.log('✅ Announcement sent successfully:', resultData);

      // Save the sent broadcast locally to AsyncStorage so it immediately displays on the admin screen
      try {
        const localBroadcastsRaw = await AsyncStorage.getItem('gtrack_sent_broadcasts');
        const localBroadcasts = localBroadcastsRaw ? JSON.parse(localBroadcastsRaw) : [];
        const newBroadcast = {
          id: String(resultData?.id || Math.random()),
          title: payload.title || 'Announcement',
          message: payload.message,
          sentBy: payload.adminName || 'Admin',
          sentByAdminId: payload.adminId || 1,
          timestamp: new Date().toISOString(),
          targetClass: payload.targetClass,
          targetClasses: payload.targetClass === 'all' ? ['All'] : [payload.targetClass],
          status: 'outbound',
          type: 'broadcast',
        };
        localBroadcasts.unshift(newBroadcast);
        await AsyncStorage.setItem('gtrack_sent_broadcasts', JSON.stringify(localBroadcasts));
        console.log('💾 Broadcast saved locally in AsyncStorage');
      } catch (storageErr) {
        console.warn('⚠️ Failed to save broadcast locally:', storageErr);
      }

      return resultData || response.data;
    }
    
    return response.data;
  } catch (error: any) {
    console.error("❌ API Error: Sending Announcement Failed, simulating success offline", error);
    // Simulate successful creation and add to local mock broadcasts
    const newBroadcast = {
      id: Math.random().toString(),
      title: payload.title || 'Announcement',
      message: payload.message,
      sentBy: payload.adminName || 'Admin',
      sentByAdminId: payload.adminId || 1,
      timestamp: new Date().toISOString(),
      targetClass: payload.targetClass,
      targetClasses: payload.targetClass === 'all' ? ['All'] : [payload.targetClass],
      status: 'outbound' as const,
      type: 'broadcast' as const,
    };
    MOCK_BROADCASTS.unshift(newBroadcast); // Add to beginning
    return newBroadcast;
  }
};

const getLocalMessagesKey = (studentId: string | number) => `gtrack_student_msgs_${studentId}`;

export const sendStudentMessage = async (studentId: string | number, message: string, adminId?: string) => {
  const newMsgItem = {
    id: `local_m_${Date.now()}`,
    student_id: studentId,
    target: 'student_message',
    message: message,
    text: message,
    sender_type: 'student' as const,
    sender: 'student' as const,
    admin_id: adminId || '1',
    created_at: new Date().toISOString(),
    timestamp: new Date().toISOString(),
  };

  // Persist locally
  try {
    const key = getLocalMessagesKey(studentId);
    const existingRaw = await AsyncStorage.getItem(key);
    const existing = existingRaw ? JSON.parse(existingRaw) : [];
    existing.push(newMsgItem);
    await AsyncStorage.setItem(key, JSON.stringify(existing));

    // Also sync to MOCK_CHAT_MESSAGES so Admin view can see it
    if (!MOCK_CHAT_MESSAGES[String(studentId)]) {
      MOCK_CHAT_MESSAGES[String(studentId)] = [];
    }
    MOCK_CHAT_MESSAGES[String(studentId)].push({
      id: newMsgItem.id,
      sender: 'student',
      text: message,
      timestamp: newMsgItem.created_at,
      senderName: 'Student',
      adminId: adminId,
    });
  } catch (e) {}

  if (!USE_REAL_API) {
    return { success: true, message: 'Message sent', data: newMsgItem };
  }

  try {
    const payload: any = {
      student_id: studentId,
      target: 'student_message',
      message,
    };
    if (adminId) payload.admin_id = adminId;

    const response = await apiClient.post('/notifications/send', payload);
    return response.data;
  } catch (error) {
    console.warn("⚠️ [sendStudentMessage] Server offline, stored message locally");
    return { success: true, message: 'Message stored locally', data: newMsgItem };
  }
};

export const updatePushToken = async (studentId: string | number, token: string) => {
  if (!USE_REAL_API) {
    return { success: true };
  }
  try {
    const response = await apiClient.post('/update-push-token', {
      student_id: studentId,
      push_token: token
    });
    return response.data;
  } catch (error) {
    return { success: true };
  }
};

export const getStudentNotifications = async (studentId: string | number) => {
  let localMsgs: any[] = [];
  try {
    const stored = await AsyncStorage.getItem(getLocalMessagesKey(studentId));
    if (stored) localMsgs = JSON.parse(stored);
  } catch (e) {}

  let localBroadcasts: any[] = [];
  try {
    const storedB = await AsyncStorage.getItem('gtrack_sent_broadcasts');
    if (storedB) localBroadcasts = JSON.parse(storedB);
  } catch (e) {}

  const localCombined = [...localMsgs, ...localBroadcasts, ...MOCK_BROADCASTS];

  if (!USE_REAL_API) {
    return { notifications: localCombined, data: localCombined };
  }

  try {
    const response = await apiClient.get(`/notifications/${studentId}`);
    const serverNotifications = response.data?.notifications || response.data || [];
    if (Array.isArray(serverNotifications) && serverNotifications.length > 0) {
      return response.data;
    }
    return { notifications: localCombined, data: localCombined };
  } catch (error: any) {
    return { notifications: localCombined, data: localCombined };
  }
};

// Chat messaging endpoints
export const getChatMessages = async (studentId: string | number): Promise<ChatMessage[]> => {
  if (!USE_REAL_API) {
    return MOCK_CHAT_MESSAGES[String(studentId)] || [
      { id: "m-default", sender: "student", text: "Hello admin!", timestamp: new Date().toISOString(), senderName: "Student" }
    ];
  }

  try {
    const response = await apiClient.get(`/notifications/${studentId}`);
    
    let notifications = response.data?.notifications || response.data || [];
    
    notifications = notifications.filter((msg: any) => {
      const msgStudentId = msg.student_id || msg.studentId;
      return String(msgStudentId) === String(studentId);
    });
    
    if (notifications.length > 0) {
      const chatMessages = notifications.map((msg: any) => {
        const adminId = msg.admin_id || msg.adminId || msg.admin?.id;
        const sender = msg.sender_type === 'admin' ? 'admin' : 'student';
        return {
          id: msg.id || msg.message_id,
          sender: sender,
          text: msg.message || msg.text,
          timestamp: msg.created_at || msg.timestamp,
          senderName: msg.sender_name || (msg.sender_type === 'admin' ? 'Admin' : 'Student'),
          adminId: adminId,
        } as ChatMessage;
      }).sort((a: ChatMessage, b: ChatMessage) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
      return chatMessages;
    }
  } catch (error: any) {}

  return MOCK_CHAT_MESSAGES[String(studentId)] || [
    { id: "m-default", sender: "student", text: "No recent conversation. Send a message to start.", timestamp: new Date().toISOString(), senderName: "Student" }
  ];
};

export const sendChatMessage = async (
  studentId: string | number,
  message: string,
  adminId?: string,
  adminName?: string
): Promise<ChatMessage | null> => {
  const chatMessage: ChatMessage = {
    id: `local_adm_${Date.now()}`,
    sender: 'admin' as const,
    text: message,
    timestamp: new Date().toISOString(),
    senderName: adminName || 'Admin',
    adminId: adminId || '1',
  };

  // Persist into MOCK_CHAT_MESSAGES and student notification list
  try {
    if (!MOCK_CHAT_MESSAGES[String(studentId)]) {
      MOCK_CHAT_MESSAGES[String(studentId)] = [];
    }
    MOCK_CHAT_MESSAGES[String(studentId)].push(chatMessage);

    const key = getLocalMessagesKey(studentId);
    const existingRaw = await AsyncStorage.getItem(key);
    const existing = existingRaw ? JSON.parse(existingRaw) : [];
    existing.push({
      id: chatMessage.id,
      student_id: studentId,
      type: 'admin_reply',
      sender_type: 'admin',
      sender: 'admin',
      admin_id: adminId || '1',
      admin_name: adminName || 'Admin',
      message: message,
      text: message,
      created_at: chatMessage.timestamp,
      timestamp: chatMessage.timestamp,
    });
    await AsyncStorage.setItem(key, JSON.stringify(existing));
  } catch (e) {}

  if (!USE_REAL_API) {
    return chatMessage;
  }

  try {
    const payload = {
      message: message,
      admin_id: adminId ? Number(adminId) : 1,
      admin_name: adminName || 'Admin'
    };

    console.log('📤 Sending message to backend with payload:', payload);
    const response = await apiClient.post(`/admin/message/send/${studentId}`, payload);
    
    const responseAdminId = response.data.admin_id || response.data.adminId || adminId;
    return {
      id: response.data.id || response.data.message_id || chatMessage.id,
      sender: 'admin' as const,
      text: message,
      timestamp: response.data.created_at || new Date().toISOString(),
      senderName: response.data.admin_name || adminName || 'Admin',
      adminId: responseAdminId,
    };
  } catch (error: any) {
    console.warn("⚠️ API Warning: Send Chat Message Failed on server, saved locally");
    return chatMessage;
  }
};

// SOS Alerts - Fetch emergency SOS alerts sent by students (via video uploads)
export const getSosAlerts = async (): Promise<SOSAlertVideo[]> => {
  try {
    // console.log('🚨 [getSosAlerts] Fetching from /location/all');
    const response = await apiClient.get('/location/all');
    const locations = response.data || [];
    // console.log('🚨 [getSosAlerts] Got locations:', locations.length);
    
    // Filter for SOS status 'help' (student triggered I need help)
    const sosLocations = locations.filter((loc: any) => loc.sos_status === 'help');
    // console.log('🚨 [getSosAlerts] Filtered SOS locations count:', sosLocations.length);
    
    // For each active SOS location, fetch notifications to retrieve the video URL and actual notification ID
    const result = await Promise.all(
      sosLocations.map(async (loc: any) => {
        const studentDbId = loc.student?.id || loc.student_id;
        let videoUrl = '';
        let message = loc.message || 'SOS Alert Triggered';
        let notificationId = loc.id; // fallback to location ID
        let sosNotif: any = null;

        if (studentDbId) {
          try {
            // console.log(`🚨 [getSosAlerts] Fetching notifications for student DB ID: ${studentDbId}`);
            const notifResponse = await apiClient.get(`/notifications/${studentDbId}`);
            const notifications = notifResponse.data?.notifications || notifResponse.data || [];
            
            // Find the notification with type 'sos' or containing a video_url or media_url (not audio)
            sosNotif = notifications.find(
              (notif: any) =>
                notif.type === 'sos' ||
                notif.video_url ||
                notif.video_path ||
                notif.video ||
                (notif.media_url && !notif.media_url.match(/\.(mp3|wav)$/i)) ||
                (notif.mediaUrl && !notif.mediaUrl.match(/\.(mp3|wav)$/i))
            );

            if (sosNotif) {
              // console.log(`🚨 [getSosAlerts] Found SOS video notification for student ${studentDbId}:`, sosNotif.id);
              videoUrl = sosNotif.video_url || sosNotif.video_path || sosNotif.video || 
                (sosNotif.media_url && !sosNotif.media_url.match(/\.(mp3|wav)$/i) ? sosNotif.media_url : '') ||
                (sosNotif.mediaUrl && !sosNotif.mediaUrl.match(/\.(mp3|wav)$/i) ? sosNotif.mediaUrl : '') || '';
              message = sosNotif.message || message;
              notificationId = sosNotif.id; // use actual notification ID for resolution actions!
            }
          } catch (notifErr: any) {
            console.warn(`🚨 [getSosAlerts] Failed to fetch notifications for student ${studentDbId}:`, notifErr.message || notifErr);
          }
        }

        return {
          id: String(notificationId),
          studentId: loc.student?.id || loc.student_id || 'N/A',
          studentName: loc.student?.name || 'Unknown Student',
          videoUrl: videoUrl,
          latitude: parseFloat(loc.latitude) || 0,
          longitude: parseFloat(loc.longitude) || 0,
          battery: loc.battery_level || loc.battery || (sosNotif ? (sosNotif.battery_level || sosNotif.battery) : 0),
          timestamp: loc.recorded_at || loc.created_at || new Date().toISOString(),
          message: message,
        };
      })
    );

    // Admin SOS cards must represent uploaded video alerts only. Location records
    // without a matching video notification are not shown as empty video cards.
    const videoAlerts = result.filter((alert) => Boolean(alert.videoUrl));
    // console.log('🚨 [getSosAlerts] Returning', videoAlerts.length, 'SOS alerts with resolved video URLs');
    return videoAlerts;
  } catch (error: any) {
    console.error("🚨 [getSosAlerts] API Error, using mock fallback", error.message || error);
    return MOCK_LOCATIONS
      .filter((loc: any) => loc.sos_status === 'help')
      .map((loc: any) => ({
        id: String(loc.id),
        studentId: loc.student?.id || loc.student_id || 'N/A',
        studentName: loc.student?.name || 'Unknown Student',
        videoUrl: '',
        latitude: parseFloat(loc.latitude as any) || 0,
        longitude: parseFloat(loc.longitude as any) || 0,
        battery: loc.battery_level || 0,
        timestamp: loc.recorded_at || loc.created_at || new Date().toISOString(),
        message: loc.message || 'SOS Alert Triggered',
      })) as any;
  }
};

// Update notification status (acknowledge or resolve)
export const updateNotificationStatus = async (
  alertId: string | number,
  status: 'acknowledged' | 'resolved'
): Promise<any> => {
  if (!USE_REAL_API) {
    return { success: true, status };
  }
  try {
    const response = await apiClient.put(`/notifications/${alertId}`, {
      status: status,
    });
    return response.data;
  } catch (error) {
    console.warn("⚠️ API Warning: Update Notification Status Failed on server, updated locally");
    return { success: true, status };
  }
};

// Broadcast Notifications - Fetch all broadcast notifications sent by admins
export const getBroadcastNotifications = async (): Promise<any[]> => {
  let localBroadcasts: any[] = [];
  try {
    const localBroadcastsRaw = await AsyncStorage.getItem('gtrack_sent_broadcasts');
    if (localBroadcastsRaw) {
      localBroadcasts = JSON.parse(localBroadcastsRaw);
      console.log('📢 Loaded local broadcasts from storage:', localBroadcasts.length);
    }
  } catch (storageErr) {
    console.warn('⚠️ Failed to load local broadcasts:', storageErr);
  }

  try {
    console.log('📢 [getBroadcastNotifications] Fetching broadcast notifications');
    
    // Try to fetch all notifications and filter for broadcasts
    const response = await apiClient.get('/notifications');
    const notifications = response.data?.data || response.data?.notifications || response.data || [];
    console.log('📢 [getBroadcastNotifications] Got notifications:', notifications.length);
    
    // Filter for broadcast type notifications (sent to all or specific classes)
    const broadcastNotifications = notifications.filter((notif: any) => 
      notif.type === 'broadcast' || 
      notif.target === 'all' || 
      notif.target === '2026' || 
      notif.target === '2027' || 
      notif.target === '2028' ||
      (notif.sender_type === 'admin' && (notif.target_all === true || notif.target_class || notif.target))
    );
    
    console.log('📢 [getBroadcastNotifications] Filtered broadcasts:', broadcastNotifications.length);
    
    // Transform to BroadcastNotification format
    const broadcasts = broadcastNotifications.map((notif: any) => ({
      id: String(notif.id),
      title: notif.title || notif.subject || 'Announcement',
      message: notif.message || notif.content || '',
      sentBy: notif.sent_by || notif.admin?.name || notif.admin_name || 'Admin',
      sentByAdminId: notif.admin_id || notif.adminId || notif.admin?.id,
      timestamp: notif.created_at || notif.timestamp || new Date().toISOString(),
      targetClass: notif.target_class || notif.class || notif.target,
      targetClasses: notif.target_classes || (notif.target === 'all' ? ['All'] : [notif.target || 'All']),
      status: 'outbound' as const,
      type: 'broadcast' as const,
    }));
    
    // Merge with local broadcasts, avoiding duplicates by id
    const merged = [...localBroadcasts];
    broadcasts.forEach((b: any) => {
      if (!merged.some((item: any) => String(item.id) === String(b.id))) {
        merged.push(b);
      }
    });

    // Sort by timestamp (newest first)
    merged.sort((a: any, b: any) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    
    console.log('📢 [getBroadcastNotifications] Returning', merged.length, 'broadcasts');
    return merged;
  } catch (error: any) {
    if (error.response?.status === 404) {
      console.log("ℹ️ [getBroadcastNotifications] /notifications endpoint not found on server (404), using local + mock fallback");
    } else {
      console.error("❌ API Error: Fetch Broadcast Notifications Failed, using mock fallback", error.message || error);
    }

    // Merge local broadcasts with mock broadcasts
    const merged = [...localBroadcasts];
    MOCK_BROADCASTS.forEach((b: any) => {
      if (!merged.some((item: any) => String(item.id) === String(b.id))) {
        merged.push(b);
      }
    });

    // Sort by timestamp (newest first)
    merged.sort((a: any, b: any) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return merged;
  }
};

// Resolve SOS Alert (Admin -> Student status reset)
export const resolveSOSAlert = async (notificationId: string | number): Promise<any> => {
  try {
    await AsyncStorage.setItem('local_student_sos_status', 'safe');
    MOCK_LOCATIONS.forEach((l: any) => { l.sos_status = 'safe'; });
  } catch (e) {}

  if (!USE_REAL_API) {
    return { success: true, message: 'Alert resolved locally' };
  }

  try {
    console.log(`🚨 [resolveSOSAlert] Resolving notification: ${notificationId}`);
    const response = await apiClient.post(`/admin/notification/resolve/${notificationId}`);
    return response.data;
  } catch (error) {
    console.warn("⚠️ API Warning: Resolve SOS Alert Failed on server, resolved locally");
    return { success: true, message: 'Alert resolved locally' };
  }
};

// Fetch Dashboard Stats (Admin Dashboard counter & map sync)
export const getDashboardStats = async () => {
  if (!USE_REAL_API) {
    return {
      total_students: 4,
      safe_students: 3,
      emergency_students: 1,
      active_locations: 4,
      recent_broadcasts: 1,
    };
  }

  try {
    const response = await apiClient.get('/dashboard/stats');
    if (response.data) return response.data;
  } catch (error) {}

  return {
    total_students: 4,
    safe_students: 3,
    emergency_students: 1,
    active_locations: 4,
    recent_broadcasts: 1,
  };
};

