import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import * as Location from 'expo-location';
import React, { useEffect, useState } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OtherStudentLocation, StudentMapView } from './StudentMapView';

/**
 * Segregated interface containing only the props required by HomeView (SOLID: ISP).
 */
export interface HomeViewProps {
  location: Location.LocationObject | null;
  otherStudents?: OtherStudentLocation[];
  errorMsg: string | null;
  onSOSAction: (type: 'help' | 'safe') => void;
  onSafeAction: () => void;
  onStopAndSendVideo?: () => void;
  onRecordAnotherClip?: () => void;
  cameraRef: React.RefObject<CameraView | null>;
  onCameraReady?: () => void;
  onCameraUnmount?: () => void;
  isRecording?: boolean;
  isUploading?: boolean;
  studentName?: string;
  currentStatus?: 'safe' | 'help';
  refreshing?: boolean;
  onRefresh?: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  location = null,
  otherStudents = [],
  errorMsg = null,
  onSOSAction,
  onSafeAction,
  onStopAndSendVideo,
  onRecordAnotherClip,
  cameraRef,
  onCameraReady,
  onCameraUnmount,
  isRecording = false,
  isUploading = false,
  studentName = 'Student',
  currentStatus = 'safe',
  refreshing = false,
  onRefresh,
}) => {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 36 : 44,
    24
  );

  const [sosCountdown, setSosCountdown] = useState<number | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRecording]);

  const formatElapsed = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (sosCountdown === null) return;
    if (sosCountdown <= 0) {
      setSosCountdown(null);
      if (Platform.OS !== 'web') {
        Vibration.vibrate([0, 120, 60, 180]);
      }
      onSOSAction('help');
      return;
    }

    const timer = setTimeout(() => {
      if (Platform.OS !== 'web') {
        Vibration.vibrate(50);
      }
      setSosCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [sosCountdown, onSOSAction]);

  const isEmergency = currentStatus === 'help';
  const gpsLive = !errorMsg && Boolean(location);
  const shouldMountSosCamera = sosCountdown !== null || isEmergency || isRecording;

  useEffect(() => {
    if (!shouldMountSosCamera) {
      onCameraUnmount?.();
    }
  }, [shouldMountSosCamera, onCameraUnmount]);

  return (
    <View style={[styles.outer, { paddingTop: topInset + 6 }]}>
      {shouldMountSosCamera && (
        <CameraView
          ref={cameraRef}
          mode="video"
          facing="front"
          videoQuality="480p"
          videoBitrate={450000}
          onCameraReady={onCameraReady}
          style={styles.hideCam}
        />
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4F46E5']} />
          ) : undefined
        }
      >
        {/* 1. Top Student Neo Glass Bento Header */}
        <View style={[styles.bentoHeader, isEmergency && styles.bentoHeaderEmergency]}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTextCol}>
              <Text
                style={styles.studentNameTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {studentName}
              </Text>
              <Text style={styles.trackingActiveSubtitle} numberOfLines={1}>
                {isEmergency
                  ? '🚨 EMERGENCY SOS ACTIVE'
                  : 'Student Safety Hub • ✓ Tracking Active'}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                isEmergency ? styles.statusBadgeEmergency : styles.statusBadgeSafe,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isEmergency ? styles.statusBadgeTextEmergency : styles.statusBadgeTextSafe,
                ]}
              >
                {isEmergency ? 'HELP NEEDED' : 'SAFE'}
              </Text>
            </View>
          </View>

          {/* 2-Column Telemetry Strip (GPS + Cam, no battery display) */}
          <View style={styles.telemetryGrid}>
            <View style={styles.telemetryCell}>
              <MaterialCommunityIcons
                name="map-marker-radius"
                size={15}
                color={gpsLive ? '#34D399' : '#FBBF24'}
              />
              <Text style={styles.telemetryLabel}>GPS:</Text>
              <Text style={styles.telemetryVal}>
                {errorMsg ? 'Signal Error' : gpsLive ? 'Live' : 'Syncing...'}
              </Text>
            </View>

            <View style={styles.telemetryCell}>
              <MaterialCommunityIcons
                name={isRecording ? 'record-rec' : 'video-outline'}
                size={15}
                color={isRecording ? '#FCA5A5' : '#A5B4FC'}
              />
              <Text style={styles.telemetryLabel}>Cam:</Text>
              <Text style={styles.telemetryVal}>
                {isRecording ? 'Rec 480p' : isUploading ? 'Uploading...' : 'Standby'}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. Centerpiece SOS / Safe Action Bento Card */}
        <View style={styles.bentoActionCard}>
          <TouchableOpacity
            style={[
              styles.sosCircleButton,
              isEmergency ? styles.sosCircleActive : styles.sosCircleIdle,
            ]}
            onPress={() => {
              if (!isEmergency) {
                if (Platform.OS !== 'web') {
                  Vibration.vibrate(70);
                }
                setSosCountdown(3);
              }
            }}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons
              name={isEmergency ? 'broadcast' : 'alert-octagon'}
              size={28}
              color="#FFFFFF"
              style={{ marginBottom: 2 }}
            />
            <Text style={styles.sosCircleTitle}>{isEmergency ? 'SOS SENT' : 'TAP SOS'}</Text>
            <Text style={styles.sosCircleSub}>
              {isEmergency
                ? isRecording
                  ? `Rec ${formatElapsed(recordSeconds)}`
                  : isUploading
                    ? 'Sending Video...'
                    : 'Alert Active'
                : 'Need Help'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.sosDescription}>
            {isEmergency
              ? isRecording
                ? 'Recording 480p video (up to 15 mins). Tap "Stop & Send Video Now" anytime to send this clip to Admin.'
                : 'Admins can now see your live pin & emergency video feed.'
              : 'Your map pin is hidden while you are in Safe Mode.'}
          </Text>

          {isEmergency && (
            <View style={styles.emergencyButtonsStack}>
              {isRecording ? (
                <TouchableOpacity
                  style={[
                    styles.stopAndSendVideoButton,
                    recordSeconds < 3 && styles.stopAndSendVideoButtonWarmup,
                  ]}
                  onPress={onStopAndSendVideo}
                  disabled={recordSeconds < 3}
                  activeOpacity={0.85}
                >
                  <MaterialCommunityIcons
                    name={recordSeconds < 3 ? 'camera-timer' : 'cloud-upload-outline'}
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={styles.stopAndSendVideoButtonText}>
                    {recordSeconds < 3
                      ? `Preparing Video Stream... (${formatElapsed(recordSeconds)})`
                      : `Stop & Send Video Now (${formatElapsed(recordSeconds)})`}
                  </Text>
                </TouchableOpacity>
              ) : isUploading ? (
                <View style={styles.uploadingVideoBanner}>
                  <MaterialCommunityIcons name="progress-upload" size={18} color="#4F46E5" />
                  <Text style={styles.uploadingVideoBannerText}>
                    Uploading 480p Emergency Video to Admin...
                  </Text>
                </View>
              ) : (
                onRecordAnotherClip && (
                  <TouchableOpacity
                    style={styles.recordAnotherVideoButton}
                    onPress={onRecordAnotherClip}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="video-plus-outline" size={18} color="#4F46E5" />
                    <Text style={styles.recordAnotherVideoButtonText}>
                      Record & Send Another Video Clip
                    </Text>
                  </TouchableOpacity>
                )
              )}

              <TouchableOpacity
                style={styles.markSafeButton}
                onPress={onSafeAction}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons name="check-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.markSafeButtonText}>
                  Mark Myself as Safe (End SOS Alert)
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 3. Privacy-Aware Campus Live Radar Bento Card */}
        <View style={styles.bentoMapCard}>
          <View style={styles.mapCardHeader}>
            <Text style={styles.mapCardTitle}>Campus Live Radar</Text>
            <View style={styles.mapPrivacyTag}>
              <View
                style={[
                  styles.mapPrivacyDot,
                  { backgroundColor: isEmergency ? '#DC2626' : '#059669' },
                ]}
              />
              <Text
                style={[
                  styles.mapPrivacyText,
                  { color: isEmergency ? '#DC2626' : '#059669' },
                ]}
              >
                {isEmergency ? 'Pin Visible to Admin' : 'Pin Hidden (Safe Mode)'}
              </Text>
            </View>
          </View>

          <View style={styles.mapContainer}>
            <StudentMapView
              location={location}
              otherStudents={otherStudents}
              errorMsg={errorMsg}
            />
          </View>

          {location && (
            <View style={styles.coordFooter}>
              <Text style={styles.coordFooterText}>
                LAT {location.coords.latitude.toFixed(4)}° • LON{' '}
                {location.coords.longitude.toFixed(4)}°
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 3-Second SOS Countdown / Accidental Tap Protection Overlay (inline to preserve CameraView surface) */}
      {sosCountdown !== null && (
        <View style={styles.countdownOverlay}>
          <View style={styles.countdownBentoCard}>
            <View style={styles.countdownCircle}>
              <Text style={styles.countdownNumber}>{sosCountdown ?? 0}</Text>
            </View>
            <Text style={styles.countdownTitle}>Sending Emergency SOS...</Text>
            <Text style={styles.countdownSubtitle}>
              Alerting Campus Command & starting 480p emergency camera in{' '}
              <Text style={{ fontWeight: '900', color: '#DC2626' }}>{sosCountdown ?? 0}s</Text>.
            </Text>

            <View style={styles.countdownBtnRow}>
              <TouchableOpacity
                style={styles.cancelSosBtn}
                onPress={() => setSosCountdown(null)}
                activeOpacity={0.85}
              >
                <Text style={styles.cancelSosBtnText}>Cancel False Alarm</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sendNowSosBtn}
                onPress={() => {
                  setSosCountdown(null);
                  onSOSAction('help');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.sendNowSosBtnText}>🚨 Send Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  hideCam: {
    height: 64,
    width: 64,
    opacity: 0.01,
    position: 'absolute',
    top: 24,
    left: 24,
    zIndex: -1,
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    gap: 12,
  },
  bentoHeader: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  bentoHeaderEmergency: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTextCol: {
    flex: 1,
    marginRight: 10,
  },
  studentNameTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 3,
  },
  trackingActiveSubtitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeSafe: {
    backgroundColor: 'rgba(52, 211, 153, 0.18)',
    borderColor: 'rgba(110, 231, 183, 0.35)',
  },
  statusBadgeEmergency: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  statusBadgeTextSafe: {
    color: '#A7F3D0',
  },
  statusBadgeTextEmergency: {
    color: '#DC2626',
  },
  telemetryGrid: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
    gap: 12,
  },
  telemetryCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  telemetryLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
  },
  telemetryVal: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  bentoActionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  sosCircleButton: {
    width: 118,
    height: 118,
    borderRadius: 59,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 14,
    elevation: 7,
  },
  sosCircleIdle: {
    backgroundColor: '#DC2626',
    borderWidth: 4,
    borderColor: '#FEE2E2',
  },
  sosCircleActive: {
    backgroundColor: '#B91C1C',
    borderWidth: 6,
    borderColor: '#FECACA',
  },
  sosCircleTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  sosCircleSub: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  sosDescription: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 18,
  },
  emergencyButtonsStack: {
    width: '100%',
    marginTop: 14,
    gap: 10,
  },
  stopAndSendVideoButton: {
    width: '100%',
    backgroundColor: '#4F46E5',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  stopAndSendVideoButtonWarmup: {
    backgroundColor: '#6366F1',
    opacity: 0.78,
  },
  stopAndSendVideoButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  uploadingVideoBanner: {
    width: '100%',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadingVideoBannerText: {
    color: '#4F46E5',
    fontSize: 12.5,
    fontWeight: '800',
  },
  recordAnotherVideoButton: {
    width: '100%',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  recordAnotherVideoButtonText: {
    color: '#4F46E5',
    fontSize: 12.5,
    fontWeight: '800',
  },
  markSafeButton: {
    width: '100%',
    backgroundColor: '#059669',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  markSafeButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  bentoMapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  mapCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  mapCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  mapPrivacyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mapPrivacyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mapPrivacyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mapContainer: {
    width: '100%',
    height: 230,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#E2E8F0',
  },
  coordFooter: {
    marginTop: 8,
    alignItems: 'center',
  },
  coordFooterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 100,
    elevation: 16,
  },
  countdownBentoCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopWidth: 5,
    borderTopColor: '#DC2626',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  countdownCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    borderWidth: 3,
    borderColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  countdownNumber: {
    fontSize: 30,
    fontWeight: '900',
    color: '#DC2626',
  },
  countdownTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 6,
  },
  countdownSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  countdownBtnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  cancelSosBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelSosBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  sendNowSosBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendNowSosBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
