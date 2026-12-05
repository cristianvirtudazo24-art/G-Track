import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { DeviceEventEmitter } from 'react-native';
import { UserSession } from '../types/index';

export interface LocationTimelineEntry {
  id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  placeName?: string;
}

/**
 * OOP Encapsulated Storage Service (Single Responsibility & Dependency Inversion).
 * Centralizes all AsyncStorage keys, serialization, session management,
 * and location timeline persistence so UI components do not manipulate raw storage keys.
 */
export class StorageService {
  private static instance: StorageService;

  private readonly KEYS = {
    USER_ROLE: 'userRole',
    STUDENT_ID: 'studentId',
    USER_DB_ID: 'userDbId',
    STUDENT_EMAIL: 'studentEmail',
    STUDENT_NAME: 'studentName',
    STUDENT_GENDER: 'studentGender',
    STUDENT_PROFILE: 'studentProfile',
    SOS_STATUS: 'sosStatus',
    LOCAL_STUDENT_SOS_STATUS: 'local_student_sos_status',
    SENT_BROADCASTS: 'gtrack_sent_broadcasts',
    TIMELINE_PREFIX: 'locationTimeline:',
    PWD_CONFIGURED_PREFIX: 'student_pwd_configured_',
    STUDENT_MSGS_PREFIX: 'gtrack_student_msgs_',
    PENDING_SOS_QUEUE: 'gtrack_pending_sos_queue',
    LATEST_SOS_VIDEO: 'gtrack_latest_sos_video',
    SEEN_NOTIFS_PREFIX: 'gtrack_seen_notifs_',
  } as const;

  private readonly ONE_HOUR_MS = 60 * 60 * 1000;
  private readonly TIMELINE_MAX_ENTRIES = 48;

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  private getTimelineKey(dbId: string): string {
    return `${this.KEYS.TIMELINE_PREFIX}${dbId}`;
  }

  private getPasswordConfiguredKey(studentId: string): string {
    return `${this.KEYS.PWD_CONFIGURED_PREFIX}${studentId}`;
  }

  public getLocalMessagesKey(studentId: string | number): string {
    return `${this.KEYS.STUDENT_MSGS_PREFIX}${studentId}`;
  }

  // ─── Session Management ─────────────────────────────────────────────────────

  public async getSession(): Promise<UserSession> {
    try {
      const [role, studentId, dbId, email, name, gender, rawProfile] = await Promise.all([
        AsyncStorage.getItem(this.KEYS.USER_ROLE),
        AsyncStorage.getItem(this.KEYS.STUDENT_ID),
        AsyncStorage.getItem(this.KEYS.USER_DB_ID),
        AsyncStorage.getItem(this.KEYS.STUDENT_EMAIL),
        AsyncStorage.getItem(this.KEYS.STUDENT_NAME),
        AsyncStorage.getItem(this.KEYS.STUDENT_GENDER),
        AsyncStorage.getItem(this.KEYS.STUDENT_PROFILE),
      ]);

      return {
        role: (role as 'student' | 'admin' | null) ?? null,
        studentId,
        dbId,
        email,
        name,
        gender,
        profile: rawProfile ? JSON.parse(rawProfile) : null,
      };
    } catch (error) {
      console.error('Failed to load session from StorageService:', error);
      return {
        role: null,
        studentId: null,
        dbId: null,
        email: null,
        name: null,
        gender: null,
        profile: null,
      };
    }
  }

  public async saveStudentSession(user: any, studentIdInput?: string): Promise<{ dbId: string; studentId: string }> {
    const dbId = String(user.id ?? user.student?.id ?? '1');
    const currentStudentId = String(
      user.student_id || user.student?.student_id || studentIdInput || dbId
    ).trim();
    const resolvedName =
      user.name ||
      user.full_name ||
      user.student_name ||
      [user.first_name, user.last_name].filter(Boolean).join(' ') ||
      user.student?.name ||
      'Student';
    const resolvedEmail = user.email || user.student?.email || '';
    const resolvedGender = user.gender || user.student?.gender || '';

    const normalizedUser = {
      ...user,
      id: user.id ?? dbId,
      student_id: currentStudentId,
      name: resolvedName,
      email: resolvedEmail,
      gender: resolvedGender,
    };

    await AsyncStorage.setItem(this.KEYS.USER_ROLE, 'student');
    await AsyncStorage.setItem(this.KEYS.USER_DB_ID, dbId);
    await AsyncStorage.setItem(this.KEYS.STUDENT_ID, currentStudentId);
    await AsyncStorage.setItem(this.KEYS.STUDENT_PROFILE, JSON.stringify(normalizedUser));
    if (resolvedEmail) await AsyncStorage.setItem(this.KEYS.STUDENT_EMAIL, resolvedEmail);
    if (resolvedName) await AsyncStorage.setItem(this.KEYS.STUDENT_NAME, resolvedName);
    if (resolvedGender) await AsyncStorage.setItem(this.KEYS.STUDENT_GENDER, resolvedGender);

    return { dbId, studentId: currentStudentId };
  }

  public async saveAdminSession(user: any, adminIdInput?: string): Promise<string> {
    const adminDbId = String(user.id ?? user.admin_id ?? user.staff_id ?? adminIdInput ?? '1');
    const currentStaffId = String(
      user.staff_id || user.admin_id || adminIdInput || adminDbId
    ).trim();
    const resolvedName =
      user.name ||
      user.full_name ||
      user.admin_name ||
      [user.first_name, user.last_name].filter(Boolean).join(' ') ||
      'Admin';
    const resolvedEmail = user.email || '';

    const normalizedAdmin = {
      ...user,
      id: user.id ?? adminDbId,
      staff_id: currentStaffId,
      name: resolvedName,
      email: resolvedEmail,
    };

    await AsyncStorage.setItem(this.KEYS.USER_ROLE, 'admin');
    await AsyncStorage.setItem(this.KEYS.USER_DB_ID, adminDbId);
    await AsyncStorage.setItem(this.KEYS.STUDENT_ID, currentStaffId);
    await AsyncStorage.setItem(this.KEYS.STUDENT_PROFILE, JSON.stringify(normalizedAdmin));
    if (resolvedEmail) await AsyncStorage.setItem(this.KEYS.STUDENT_EMAIL, resolvedEmail);
    if (resolvedName) await AsyncStorage.setItem(this.KEYS.STUDENT_NAME, resolvedName);
    return adminDbId;
  }

  public async clearSession(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(this.KEYS.USER_ROLE),
      AsyncStorage.removeItem(this.KEYS.STUDENT_ID),
      AsyncStorage.removeItem(this.KEYS.USER_DB_ID),
      AsyncStorage.removeItem(this.KEYS.STUDENT_EMAIL),
      AsyncStorage.removeItem(this.KEYS.STUDENT_NAME),
      AsyncStorage.removeItem(this.KEYS.STUDENT_GENDER),
      AsyncStorage.removeItem(this.KEYS.STUDENT_PROFILE),
    ]);
  }

  public async getUserRole(): Promise<'student' | 'admin' | null> {
    const role = await AsyncStorage.getItem(this.KEYS.USER_ROLE);
    return (role as 'student' | 'admin' | null) ?? null;
  }

  public async getUserDbId(): Promise<string | null> {
    return AsyncStorage.getItem(this.KEYS.USER_DB_ID);
  }

  public async getStudentId(): Promise<string | null> {
    return AsyncStorage.getItem(this.KEYS.STUDENT_ID);
  }

  // ─── First-Time Password State ──────────────────────────────────────────────

  public async isPasswordConfigured(studentId: string): Promise<boolean> {
    const val = await AsyncStorage.getItem(this.getPasswordConfiguredKey(studentId));
    return val === 'true';
  }

  public async markPasswordConfigured(studentId: string): Promise<void> {
    await AsyncStorage.setItem(this.getPasswordConfiguredKey(studentId), 'true');
  }

  // ─── SOS Status Persistence ─────────────────────────────────────────────────

  public async getSosStatus(): Promise<'safe' | 'help'> {
    const saved = await AsyncStorage.getItem(this.KEYS.SOS_STATUS);
    return saved === 'help' ? 'help' : 'safe';
  }

  public async setSosStatus(status: 'safe' | 'help'): Promise<void> {
    await AsyncStorage.setItem(this.KEYS.SOS_STATUS, status);
    DeviceEventEmitter.emit('sosStatusChanged', status);
  }

  public async getLocalStudentSosStatus(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(this.KEYS.LOCAL_STUDENT_SOS_STATUS);
    } catch {
      return null;
    }
  }

  public async setLocalStudentSosStatus(status: string): Promise<void> {
    try {
      await AsyncStorage.setItem(this.KEYS.LOCAL_STUDENT_SOS_STATUS, status);
    } catch {}
  }

  // ─── Location Timeline & Reverse Geocoding ──────────────────────────────────

  /**
   * Detects whether a string contains a Plus Code (e.g. "8VCP+8JX").
   */
  public hasPlusCode(text?: string | null): boolean {
    if (!text) return false;
    return /\b[A-Z0-9]{2,8}\+[A-Z0-9]{2,5}\b/i.test(text);
  }

  /**
   * Strips any Plus Code tokens from a raw address string.
   */
  public stripPlusCodes(text: string): string {
    return text
      .split(',')
      .map((part) => part.replace(/\b[A-Z0-9]{2,8}\+[A-Z0-9]{2,5}\b/gi, '').trim())
      .filter(Boolean)
      .join(', ');
  }

  /**
   * Resolves exact human-readable street, barangay/district, and city address
   * without Plus Codes ("8VCP+8JX").
   */
  public async resolveExactAddress(latitude: number, longitude: number): Promise<string> {
    // 1. Try OpenStreetMap Nominatim for detailed street/barangay/building address
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
        {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'GTrack-CampusSafetyApp/2.0',
          },
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const addr = data?.address || {};
        const buildingOrAmenity =
          addr.amenity || addr.building || addr.university || addr.school || addr.office || '';
        const houseAndRoad = [addr.house_number, addr.road || addr.pedestrian || addr.street]
          .filter(Boolean)
          .join(' ');
        const neighborhood =
          addr.neighbourhood || addr.suburb || addr.quarter || addr.village || addr.district || '';
        const city = addr.city || addr.town || addr.municipality || addr.county || '';

        const parts = [buildingOrAmenity, houseAndRoad, neighborhood, city]
          .map((p) => (p ? this.stripPlusCodes(String(p)) : ''))
          .filter(Boolean);

        // Deduplicate adjacent identical segments
        const uniqueParts = parts.filter((item, idx) => parts.indexOf(item) === idx);
        if (uniqueParts.length > 0) {
          return uniqueParts.slice(0, 3).join(', ');
        }
      }
    } catch {
      // Fallback to native device geocoder below
    }

    // 2. Fallback to Expo native reverseGeocodeAsync with Plus Codes filtered out
    try {
      const geocodeResult = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });
      if (geocodeResult.length > 0) {
        const place = geocodeResult[0];
        const streetFull = [place.streetNumber, place.street]
          .filter((part) => part && !this.hasPlusCode(part))
          .join(' ');
        const safeName =
          place.name && !this.hasPlusCode(place.name) && place.name !== place.street
            ? place.name
            : '';
        const district =
          place.district && !this.hasPlusCode(place.district)
            ? place.district
            : place.subregion && !this.hasPlusCode(place.subregion)
              ? place.subregion
              : '';
        const city = place.city && !this.hasPlusCode(place.city) ? place.city : '';
        const region = place.region && !this.hasPlusCode(place.region) ? place.region : '';

        const parts = [streetFull || safeName, district, city || region]
          .map((p) => (p ? this.stripPlusCodes(p) : ''))
          .filter(Boolean);
        const uniqueParts = parts.filter((item, idx) => parts.indexOf(item) === idx);

        if (uniqueParts.length > 0) {
          return uniqueParts.join(', ');
        }
      }
    } catch (error) {
      console.warn('Reverse geocoding failed:', error);
    }

    return `${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E`;
  }

  public async loadTimeline(dbId: string): Promise<LocationTimelineEntry[]> {
    try {
      const raw = await AsyncStorage.getItem(this.getTimelineKey(dbId));
      if (!raw) return [];
      const parsed = JSON.parse(raw) as LocationTimelineEntry[];
      if (!Array.isArray(parsed)) return [];

      // Automatically upgrade any existing cached entries that still contain Plus Codes (e.g. "8VCP+8JX")
      let didUpgrade = false;
      const upgraded = await Promise.all(
        parsed.map(async (entry) => {
          if (
            !entry.placeName ||
            entry.placeName === 'Unknown location' ||
            this.hasPlusCode(entry.placeName)
          ) {
            const exactAddress = await this.resolveExactAddress(entry.latitude, entry.longitude);
            if (exactAddress && exactAddress !== entry.placeName) {
              didUpgrade = true;
              return { ...entry, placeName: exactAddress };
            }
          }
          return entry;
        })
      );

      if (didUpgrade) {
        await AsyncStorage.setItem(this.getTimelineKey(dbId), JSON.stringify(upgraded));
      }

      return upgraded;
    } catch {
      return [];
    }
  }

  public async persistTimelineSnapshot(
    dbId: string,
    coords: { latitude: number; longitude: number },
    existingTimeline?: LocationTimelineEntry[]
  ): Promise<LocationTimelineEntry[]> {
    try {
      const currentList = existingTimeline ?? (await this.loadTimeline(dbId));
      const now = Date.now();
      const lastTimestamp = currentList.length
        ? new Date(currentList[0].timestamp).getTime()
        : 0;

      if (now - lastTimestamp < this.ONE_HOUR_MS) {
        return currentList;
      }

      const placeName = await this.resolveExactAddress(coords.latitude, coords.longitude);

      const entry: LocationTimelineEntry = {
        id: `${now}`,
        timestamp: new Date(now).toISOString(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        placeName,
      };

      const nextTimeline = [entry, ...currentList].slice(0, this.TIMELINE_MAX_ENTRIES);
      await AsyncStorage.setItem(this.getTimelineKey(dbId), JSON.stringify(nextTimeline));
      return nextTimeline;
    } catch {
      return existingTimeline ?? [];
    }
  }

  // ─── Broadcasts & Local Messages Cache ──────────────────────────────────────

  public async getSentBroadcasts(): Promise<any[]> {
    try {
      const raw = await AsyncStorage.getItem(this.KEYS.SENT_BROADCASTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public async prependSentBroadcast(broadcast: any): Promise<void> {
    try {
      const existing = await this.getSentBroadcasts();
      existing.unshift(broadcast);
      await AsyncStorage.setItem(this.KEYS.SENT_BROADCASTS, JSON.stringify(existing));
    } catch (err) {
      console.warn('⚠️ Failed to save broadcast locally:', err);
    }
  }

  public async getStudentLocalMessages(studentId: string | number): Promise<any[]> {
    try {
      const raw = await AsyncStorage.getItem(this.getLocalMessagesKey(studentId));
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public async appendStudentLocalMessage(studentId: string | number, messageObj: any): Promise<void> {
    try {
      const existing = await this.getStudentLocalMessages(studentId);
      existing.push(messageObj);
      await AsyncStorage.setItem(this.getLocalMessagesKey(studentId), JSON.stringify(existing));
    } catch {}
  }

  // ─── Offline SOS Queue & Emergency Video Metadata ───────────────────────────

  public async enqueuePendingSos(payload: any): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(this.KEYS.PENDING_SOS_QUEUE);
      const queue: any[] = raw ? JSON.parse(raw) : [];
      queue.push({ ...payload, queuedAt: new Date().toISOString() });
      await AsyncStorage.setItem(this.KEYS.PENDING_SOS_QUEUE, JSON.stringify(queue));
    } catch {}
  }

  public async getPendingSosQueue(): Promise<any[]> {
    try {
      const raw = await AsyncStorage.getItem(this.KEYS.PENDING_SOS_QUEUE);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public async clearPendingSosQueue(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.KEYS.PENDING_SOS_QUEUE);
    } catch {}
  }

  public async saveLatestEmergencyVideo(record: {
    studentId: string;
    videoUri: string;
    timestamp: string;
  }): Promise<void> {
    try {
      await AsyncStorage.setItem(this.KEYS.LATEST_SOS_VIDEO, JSON.stringify(record));
    } catch {}
  }

  public async getLatestEmergencyVideo(): Promise<{
    studentId: string;
    videoUri: string;
    timestamp: string;
  } | null> {
    try {
      const raw = await AsyncStorage.getItem(this.KEYS.LATEST_SOS_VIDEO);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  // ─── Seen Notification State (Foreground + Background Task Sync) ────────────

  public async getSeenNotifState(studentId: string | number): Promise<{
    initialized: boolean;
    broadcastIds: string[];
    messageIds: string[];
  }> {
    try {
      const raw = await AsyncStorage.getItem(
        `${this.KEYS.SEEN_NOTIFS_PREFIX}${studentId}`
      );
      if (!raw) {
        return { initialized: false, broadcastIds: [], messageIds: [] };
      }
      const parsed = JSON.parse(raw);
      return {
        initialized: Boolean(parsed?.initialized),
        broadcastIds: Array.isArray(parsed?.broadcastIds) ? parsed.broadcastIds : [],
        messageIds: Array.isArray(parsed?.messageIds) ? parsed.messageIds : [],
      };
    } catch {
      return { initialized: false, broadcastIds: [], messageIds: [] };
    }
  }

  public async saveSeenNotifState(
    studentId: string | number,
    state: { initialized: boolean; broadcastIds: string[]; messageIds: string[] }
  ): Promise<void> {
    try {
      const trimmed = {
        initialized: state.initialized,
        broadcastIds: Array.from(new Set(state.broadcastIds)).slice(-200),
        messageIds: Array.from(new Set(state.messageIds)).slice(-200),
      };
      await AsyncStorage.setItem(
        `${this.KEYS.SEEN_NOTIFS_PREFIX}${studentId}`,
        JSON.stringify(trimmed)
      );
    } catch {}
  }
}

export const storageService = StorageService.getInstance();

