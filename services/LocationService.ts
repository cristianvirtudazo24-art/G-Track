import { BaseApiService } from './BaseApiService';
import { MOCK_LOCATIONS } from './mockData';
import { StorageService, storageService } from './StorageService';

export class LocationService extends BaseApiService {
  constructor(private readonly storage: StorageService) {
    super();
  }

  public async getRecentLocations(): Promise<any[]> {
    try {
      // Flush any offline-queued SOS payloads if real API is enabled
      if (this.isRealApiEnabled) {
        const queued = await this.storage.getPendingSosQueue();
        if (queued.length > 0) {
          for (const item of queued) {
            await this.client.post('/location/sos', item);
          }
          await this.storage.clearPendingSosQueue();
        }
      }
    } catch {}

    try {
      const localStatus = await this.storage.getLocalStudentSosStatus();
      const studentDbId = await this.storage.getUserDbId();
      if (localStatus) {
        const match = MOCK_LOCATIONS.find(
          (loc: any) =>
            String(loc.student_id) === String(studentDbId || '1') ||
            String(loc.id) === String(studentDbId || '1')
        );
        if (match) {
          match.sos_status = localStatus;
        }
      }
    } catch {}

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get('/location/all');
        const list = Array.isArray(response.data)
          ? response.data
          : response.data?.locations || response.data?.data || [];
        if (Array.isArray(list)) {
          return list;
        }
        return this.isMockFallbackEnabled ? MOCK_LOCATIONS : [];
      },
      () => (this.isMockFallbackEnabled ? MOCK_LOCATIONS : []),
      'getRecentLocations'
    );
  }

  public async getStudentStatus(studentId: string | number): Promise<any> {
    if (this.isRealApiEnabled) {
      try {
        const locations = await this.getRecentLocations();
        if (Array.isArray(locations)) {
          const target = String(studentId).toLowerCase().trim();
          const studentLocation = locations.find((loc: any) => {
            const locStudentId = String(loc.student_id || '').toLowerCase().trim();
            const studentObjId = String(loc.student?.id || '').toLowerCase().trim();
            const studentCode = String(loc.student?.student_id || '').toLowerCase().trim();
            const rawId = String(loc.id || '').toLowerCase().trim();

            return (
              target === locStudentId ||
              target === studentObjId ||
              target === studentCode ||
              target === rawId
            );
          });

          if (studentLocation) return studentLocation;
        }
      } catch {}
    }

    try {
      const savedStatus = await this.storage.getSosStatus();
      if (savedStatus) {
        return { id: studentId, student_id: studentId, sos_status: savedStatus };
      }
    } catch {}

    return { id: studentId, student_id: studentId, sos_status: 'safe' };
  }

  public async syncStudentData(payload: {
    studentId: string | number;
    latitude: number;
    longitude: number;
    status: string;
    timestamp?: string;
  }): Promise<any> {
    const rawId = String(payload.studentId ?? '').trim();
    const numericId = Number(rawId);
    const resolvedStudentId = !Number.isNaN(numericId) && rawId !== '' ? numericId : rawId;
    const normalizedSosStatus =
      String(payload.status).toLowerCase() === 'safe' ? 'safe' : 'help';

    return this.executeWithFallback(
      async () => {
        try {
          const response = await this.client.post('/location/update', {
            student_id: resolvedStudentId,
            latitude: Number(payload.latitude),
            longitude: Number(payload.longitude),
            sos_status: normalizedSosStatus,
          });
          return response.data;
        } catch (firstErr) {
          const storedCode = await this.storage.getStudentId();
          if (storedCode && String(storedCode) !== String(resolvedStudentId)) {
            const retryRes = await this.client.post('/location/update', {
              student_id: storedCode,
              latitude: Number(payload.latitude),
              longitude: Number(payload.longitude),
              sos_status: normalizedSosStatus,
            });
            return retryRes.data;
          }
          throw firstErr;
        }
      },
      () => false,
      'syncStudentData'
    );
  }

  public async sendSOS(payload: {
    type: 'emergency' | 'safe' | 'help';
    location: any;
    studentId: string;
  }): Promise<any> {
    const normalizedStatus = payload.type === 'safe' ? 'safe' : 'help';
    const rawId = String(payload.studentId ?? '').trim();
    const numericId = Number(rawId);
    const resolvedStudentId = !Number.isNaN(numericId) && rawId !== '' ? numericId : rawId;

    try {
      await this.storage.setLocalStudentSosStatus(normalizedStatus);
      const selfLoc = MOCK_LOCATIONS.find(
        (l: any) =>
          String(l.student_id) === String(payload.studentId) ||
          String(l.id) === String(payload.studentId)
      );
      if (selfLoc) {
        selfLoc.sos_status = normalizedStatus;
        if (payload.location?.coords?.latitude) {
          selfLoc.latitude = payload.location.coords.latitude;
          selfLoc.longitude = payload.location.coords.longitude;
        }
      }
    } catch {}

    return this.executeWithFallback(
      async () => {
        const response = await this.client.post('/location/sos', {
          student_id: resolvedStudentId,
          sos_status: normalizedStatus,
          latitude: payload.location?.coords?.latitude,
          longitude: payload.location?.coords?.longitude,
        });
        return response.data;
      },
      () => {
        this.storage.enqueuePendingSos({
          student_id: payload.studentId,
          sos_status: normalizedStatus,
          latitude: payload.location?.coords?.latitude,
          longitude: payload.location?.coords?.longitude,
        });
        return { success: true, sos_status: normalizedStatus, queuedOffline: true };
      },
      'sendSOS'
    );
  }

  public async resolveSOSAlert(notificationId: string | number): Promise<any> {
    try {
      await this.storage.setLocalStudentSosStatus('safe');
      MOCK_LOCATIONS.forEach((l: any) => {
        l.sos_status = 'safe';
      });
    } catch {}

    return this.executeWithFallback(
      async () => {
        const response = await this.client.post(`/admin/notification/resolve/${notificationId}`);
        return response.data;
      },
      () => ({ success: true, message: 'Alert resolved locally' }),
      'resolveSOSAlert'
    );
  }

  public async getAlerts(): Promise<any[]> {
    const mapLocationsToAlerts = (locations: any[]) =>
      locations
        .filter((loc: any) => loc.sos_status === 'help')
        .map((loc: any) => ({
          id: String(loc.id),
          type: 'danger',
          text: `SOS Alert: ${loc.student?.name || 'Unknown Student'}`,
          timestamp: loc.recorded_at,
          studentId: loc.student?.student_id,
        }));

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get('/location/all');
        const list = Array.isArray(response.data)
          ? response.data
          : response.data?.locations || response.data?.data || [];
        return mapLocationsToAlerts(list);
      },
      () => (this.isMockFallbackEnabled ? mapLocationsToAlerts(MOCK_LOCATIONS) : []),
      'getAlerts'
    );
  }

  public async getDashboardStats(): Promise<any> {
    const defaultStats = {
      total_students: 4,
      safe_students: 3,
      emergency_students: 1,
      active_locations: 4,
      recent_broadcasts: 1,
    };

    return this.executeWithFallback(
      async () => {
        const response = await this.client.get('/dashboard/stats');
        return response.data || null;
      },
      () => (this.isMockFallbackEnabled ? defaultStats : null),
      'getDashboardStats'
    );
  }
}

export const locationService = new LocationService(storageService);

