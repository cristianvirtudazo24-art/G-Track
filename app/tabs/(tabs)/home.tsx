import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { HomeView } from '../../../components/HomeView';
import { SafeConfirmModal } from '../../../components/SafeConfirmModal';
import { StatusSuccessModal } from '../../../components/StatusSuccessModal';
import { useEmergencyRecord } from '../../../hooks/useEmergencyRecord';
import { useLocation } from '../../../hooks/useLocation';
import { useUser } from '../../../hooks/useUser';
import {
  getLatestStudentSosNotification,
  getRecentLocations,
  getStudentStatus,
  sendSOS,
  syncStudentData,
  uploadEmergencyVideo,
} from '../../../services/api';
import { storageService } from '../../../services/StorageService';

export default function HomeScreen() {
  const { session, loading } = useUser();
  const { location, errorMsg, refreshLocationAndTimeline } = useLocation();
  const {
    cameraRef,
    onCameraReady,
    resetCameraReady,
    startEmergencyCapture,
    stopEmergencyCapture,
    isRecording,
  } = useEmergencyRecord();

  const [successVisible, setSuccessVisible] = useState(false);
  const [safeConfirmVisible, setSafeConfirmVisible] = useState(false);
  const [activeType, setActiveType] = useState<'help' | 'safe' | null>(null);
  const [currentStatus, setCurrentStatus] = useState<'safe' | 'help'>('safe');
  const [isUploading, setIsUploading] = useState(false);
  const [otherStudents, setOtherStudents] = useState<any[]>([]);
  const [customModalTitle, setCustomModalTitle] = useState<string | undefined>(undefined);
  const [customModalSub, setCustomModalSub] = useState<string | undefined>(undefined);
  const [refreshing, setRefreshing] = useState(false);

  const isEmergencyActiveRef = useRef<boolean>(false);
  const sosSessionIdRef = useRef<number>(0);
  const ignoredResolvedSosIdsRef = useRef<Set<string>>(new Set());

  /**
   * Transitions the student app from HELP to SAFE when an Admin resolves the SOS alert:
   * - Changes mobile SOS state & UI to SAFE
   * - Stops recording & timer, releases camera, and discards any unuploaded clip
   * - Cancels any further SOS video uploads for that alert
   */
  const handleAdminResolvedSos = useCallback(async (resolvedAlertId?: string | number) => {
    if (resolvedAlertId !== undefined && resolvedAlertId !== null) {
      ignoredResolvedSosIdsRef.current.add(String(resolvedAlertId));
    }
    sosSessionIdRef.current += 1;
    isEmergencyActiveRef.current = false;

    // Stop recording immediately, discard unuploaded clip, and release camera
    stopEmergencyCapture(false);
    resetCameraReady();

    setIsUploading(false);
    setCurrentStatus('safe');
    await storageService.setSosStatus('safe');

    setActiveType('safe');
    setCustomModalTitle('SOS Resolved by Admin');
    setCustomModalSub(
      'Campus Command has marked your emergency alert as resolved. Your status is now Safe.'
    );
    setSuccessVisible(true);
  }, [stopEmergencyCapture, resetCameraReady]);

  // Initial status restoration via StorageService
  useEffect(() => {
    const restoreSavedStatus = async () => {
      const saved = await storageService.getSosStatus();
      isEmergencyActiveRef.current = saved === 'help';
      setCurrentStatus(saved);
    };
    restoreSavedStatus();
  }, []);

  // Listen for push notification events when SOS is resolved while app is backgrounded/active
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('sosResolvedByAdmin', (payload: any) => {
      if (isEmergencyActiveRef.current) {
        void handleAdminResolvedSos(payload?.id || payload?.notification_id);
      }
    });
    return () => sub.remove();
  }, [handleAdminResolvedSos]);

  // Poll GET /api/notifications/{student_id} every 10s while in HELP mode and in foreground
  useEffect(() => {
    const studentTargetId = session?.dbId || session?.studentId;
    if (!studentTargetId || currentStatus !== 'help') {
      return;
    }

    const checkServerSosResolution = async () => {
      if (!isEmergencyActiveRef.current || AppState.currentState !== 'active') {
        return;
      }

      const { networkError, latestSos } = await getLatestStudentSosNotification(studentTargetId);

      // Step 4: If request fails or phone is offline, do NOT assume the alert was resolved
      if (networkError || !latestSos) {
        return;
      }

      const latestId = String(latestSos.id ?? '');
      const latestStatus = String(latestSos.status || '').toLowerCase().trim();

      // Step 2: If a newer SOS alert is active (not resolved), ensure its ID is tracked as active
      if (latestStatus !== 'resolved') {
        if (latestId) {
          ignoredResolvedSosIdsRef.current.delete(latestId);
        }
        return;
      }

      // Step 2 & 3: Do not treat an older resolved alert from before this SOS session as current.
      // If the latest SOS for the current session has status: "resolved", transition to SAFE.
      if (latestStatus === 'resolved' && !ignoredResolvedSosIdsRef.current.has(latestId)) {
        await handleAdminResolvedSos(latestId);
      }
    };

    const interval = setInterval(checkServerSosResolution, 10000);

    // Also re-check immediately when app returns to foreground
    const appStateSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && isEmergencyActiveRef.current) {
        void checkServerSosResolution();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [currentStatus, session?.dbId, session?.studentId, handleAdminResolvedSos]);

  // Poll for classmate locations from server
  useEffect(() => {
    const studentTargetId = session?.dbId || session?.studentId;
    if (!studentTargetId) return;

    const pollStatusAndLocations = async () => {
      if (!isEmergencyActiveRef.current) {
        const statusData = await getStudentStatus(studentTargetId);
        if (statusData && statusData.sos_status !== undefined) {
          const rawStatus = String(statusData.sos_status).toLowerCase().trim();
          if (rawStatus === 'help' || rawStatus === 'danger' || rawStatus === 'sos') {
            isEmergencyActiveRef.current = true;
            setCurrentStatus('help');
            await storageService.setSosStatus('help');
          } else {
            setCurrentStatus('safe');
            await storageService.setSosStatus('safe');
          }
        }
      }

      // Fetch classmate locations to pin on the map
      // NOTE: Only classmates in an emergency/help state are pinned on the map.
      const locations = await getRecentLocations();
      if (Array.isArray(locations)) {
        const filtered = locations
          .filter((loc: any) => {
            const isSelf =
              String(loc.student?.id) === String(session.dbId) ||
              String(loc.student_id) === String(session.studentId) ||
              String(loc.student?.student_id) === String(session.studentId);
            const status = String(loc.sos_status || 'safe').toLowerCase().trim();
            const isEmergency = status === 'help' || status === 'danger' || status === 'sos';
            return !isSelf && isEmergency;
          })
          .map((loc: any) => ({
            id: loc.id || loc.student?.id || Math.random(),
            name: loc.student?.name || 'Student',
            latitude: Number(loc.latitude),
            longitude: Number(loc.longitude),
            sos_status: loc.sos_status || 'help',
          }));
        setOtherStudents(filtered);
      }
    };

    const interval = setInterval(pollStatusAndLocations, 10000);
    pollStatusAndLocations();

    return () => clearInterval(interval);
  }, [session.dbId, session.studentId]);

  if (loading) return null;

  const recordAndUploadEmergencyClip = async (sessionIdAtStart?: number) => {
    const activeSessionId = sessionIdAtStart ?? sosSessionIdRef.current;
    const studentId = session.dbId || session.studentId || 'unknown';

    const videoUri = await startEmergencyCapture();

    // Step 3: If SOS was resolved by Admin or cancelled while recording, do not upload
    if (
      !videoUri ||
      !isEmergencyActiveRef.current ||
      activeSessionId !== sosSessionIdRef.current
    ) {
      setIsUploading(false);
      return;
    }

    setIsUploading(true);
    const uploadResult = await uploadEmergencyVideo({
      videoUri,
      studentId: String(studentId),
      message: 'Emergency Live Video Feed',
      latitude: location?.coords?.latitude,
      longitude: location?.coords?.longitude,
      isEmergency: true,
    });

    setIsUploading(false);

    // If SOS was resolved while upload was in flight, do not revert to HELP
    if (!isEmergencyActiveRef.current || activeSessionId !== sosSessionIdRef.current) {
      return;
    }

    if (uploadResult) {
      console.log('STAGE 2: Emergency Video uploaded successfully!');
      // Keep status in emergency ('help') even after video is uploaded
      isEmergencyActiveRef.current = true;
      setCurrentStatus('help');
      await storageService.setSosStatus('help');
      setActiveType('help');
      setCustomModalTitle('Emergency Video Sent!');
      setCustomModalSub(
        'Your 480p emergency video clip has been sent to Campus Command. Your SOS alert remains active.'
      );
      setSuccessVisible(true);
    } else {
      console.warn('Video upload failed - Stage 1 alert remains active');
    }
  };

  const handleSOSAction = async (type: 'help' | 'safe') => {
    setActiveType(type);
    setCurrentStatus(type);
    await storageService.setSosStatus(type);
    setIsUploading(false);
    setCustomModalTitle(undefined);
    setCustomModalSub(undefined);

    const studentId = session.dbId || session.studentId || 'unknown';

    // For 'help' type: 2-Stage Notification Flow
    if (type === 'help') {
      sosSessionIdRef.current += 1;
      const currentSosSession = sosSessionIdRef.current;
      isEmergencyActiveRef.current = true;
      setCurrentStatus('help');
      await storageService.setSosStatus('help');

      // Snapshot any older already-resolved SOS IDs so they are not treated as resolving this new SOS
      void getLatestStudentSosNotification(studentId).then(({ allSosIds }) => {
        allSosIds.forEach((oldId) => ignoredResolvedSosIdsRef.current.add(oldId));
      });

      // STAGE 1: Send INSTANT Emergency SOS Notification #1 (non-blocking so camera starts immediately)
      void sendSOS({
        type: 'help',
        location,
        studentId: String(studentId),
      }).then(() => {
        console.log('STAGE 1: Instant Emergency SOS Notification sent to admin!');
      });

      if (location?.coords) {
        void syncStudentData({
          studentId,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          status: 'Help',
        });
      }

      // 📹 STAGE 2: Record Emergency Video up to 15 minutes.
      // Uploads ONLY when student clicks "Stop & Send Video Now" or when the 15-minute duration limit completes.
      await recordAndUploadEmergencyClip(currentSosSession);
    } else {
      // Stop any active recording without uploading if student marks Safe without clicking "Stop & Send"
      sosSessionIdRef.current += 1;
      stopEmergencyCapture(false);
      resetCameraReady();

      isEmergencyActiveRef.current = false;
      setCurrentStatus('safe');
      await storageService.setSosStatus('safe');

      await sendSOS({ type: 'safe', location, studentId: String(studentId) });
      if (location?.coords) {
        void syncStudentData({
          studentId,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          status: 'Safe',
        });
      }
      setCustomModalTitle('Status Updated!');
      setCustomModalSub('You marked yourself as safe. Emergency alert resolved.');
      setSuccessVisible(true);
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshLocationAndTimeline();
      const studentTargetId = session?.dbId || session?.studentId;
      if (studentTargetId && !isEmergencyActiveRef.current) {
        const statusData = await getStudentStatus(studentTargetId);
        if (statusData && statusData.sos_status !== undefined) {
          const rawStatus = String(statusData.sos_status).toLowerCase().trim();
          const serverStatus: 'safe' | 'help' =
            rawStatus === 'help' || rawStatus === 'danger' || rawStatus === 'sos' ? 'help' : 'safe';
          isEmergencyActiveRef.current = serverStatus === 'help';
          setCurrentStatus(serverStatus);
          await storageService.setSosStatus(serverStatus);
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <>
      <HomeView
        location={location}
        otherStudents={otherStudents}
        errorMsg={errorMsg}
        onSOSAction={handleSOSAction}
        onSafeAction={() => setSafeConfirmVisible(true)}
        onStopAndSendVideo={() => stopEmergencyCapture(true)}
        onRecordAnotherClip={() => recordAndUploadEmergencyClip()}
        cameraRef={cameraRef}
        onCameraReady={onCameraReady}
        onCameraUnmount={resetCameraReady}
        isRecording={isRecording}
        studentName={session?.name ?? 'Student'}
        currentStatus={currentStatus}
        isUploading={isUploading}
        refreshing={refreshing}
        onRefresh={handleManualRefresh}
      />
      <SafeConfirmModal
        isVisible={safeConfirmVisible}
        onClose={() => setSafeConfirmVisible(false)}
        onConfirm={() => handleSOSAction('safe')}
      />
      <StatusSuccessModal
        isVisible={successVisible}
        type={activeType}
        customTitle={customModalTitle}
        customSub={customModalSub}
        onClose={() => {
          setSuccessVisible(false);
          setActiveType(null);
          setCustomModalTitle(undefined);
          setCustomModalSub(undefined);
        }}
      />
    </>
  );
}
