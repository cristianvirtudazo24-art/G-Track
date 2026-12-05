import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SOSVideoPlayer from '../../../components/SOSVideoPlayer';
import { useUser } from '../../../hooks/useUser';
import {
  getAlerts,
  getDashboardStats,
  getRecentLocations,
  getSosAlerts,
  getStudents,
  resolveSOSAlert,
  sendChatMessage,
  updateNotificationStatus,
} from '../../../services/api';
import { storageService } from '../../../services/StorageService';

export default function AdminDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useUser();
  const [students, setStudents] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [serverOnlineCount, setServerOnlineCount] = useState<number | undefined>(undefined);
  const [serverOfflineCount, setServerOfflineCount] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>('');
  const [lastUpdatedDate, setLastUpdatedDate] = useState<string>('');
  const [sosVideos, setSosVideos] = useState<any[]>([]);
  const [latestLocalVideo, setLatestLocalVideo] = useState<{
    studentId: string;
    videoUri: string;
    timestamp: string;
  } | null>(null);
  const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [resolvingSos, setResolvingSos] = useState(false);
  const [acknowledgingSos, setAcknowledgingSos] = useState(false);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [stats, studentData, locationData, alertData, videoList, localClip] = await Promise.all([
        getDashboardStats(),
        getStudents(),
        getRecentLocations(),
        getAlerts(),
        getSosAlerts(),
        storageService.getLatestEmergencyVideo(),
      ]);
      setLocations(locationData || []);
      setAlerts(alertData || []);
      setSosVideos(videoList || []);
      setLatestLocalVideo(localClip);

      const resolvedStudents =
        Array.isArray(stats?.students) && stats.students.length > 0
          ? stats.students
          : studentData || [];
      setStudents(resolvedStudents);

      if (stats) {
        setServerOnlineCount(stats.onlineCount ?? stats.online_count);
        setServerOfflineCount(stats.offlineCount ?? stats.offline_count);
      } else {
        setServerOnlineCount(undefined);
        setServerOfflineCount(undefined);
      }
      setError(null);
      const now = new Date();
      setLastUpdatedTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
      setLastUpdatedDate(
        now.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
      );
    } catch (err) {
      console.error('Dashboard Fetch Error:', err);
      setError('Failed to fetch live data.');
    } finally {
      setLoading(false);
      if (isRefresh) {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      fetchData();
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const onlineCount =
    serverOnlineCount !== undefined
      ? serverOnlineCount
      : students.filter((s) => s.status === 'online').length;
  const offlineCount =
    serverOfflineCount !== undefined
      ? serverOfflineCount
      : students.filter((s) => s.status === 'offline').length;
  const totalCount = (onlineCount || 0) + (offlineCount || 0) || students.length;

  const activeSosLocations = locations.filter((loc) => {
    const status = String(loc.sos_status || 'safe').toLowerCase().trim();
    return status === 'help' || status === 'danger' || status === 'sos';
  });
  const sosCount = activeSosLocations.length;
  const safeCount = Math.max(0, totalCount - sosCount);
  const topSos = activeSosLocations[0];
  const topSosVideo = topSos
    ? sosVideos.find(
        (v) =>
          String(v.studentId) === String(topSos.student?.student_id) ||
          String(v.studentId) === String(topSos.student?.id) ||
          String(v.studentId) === String(topSos.student_id)
      ) || sosVideos[0]
    : sosVideos[0];

  const handleAcknowledgeSos = async (targetLoc: any) => {
    if (!targetLoc) return;
    setAcknowledgingSos(true);
    try {
      const targetStudentId =
        targetLoc.student?.id ||
        targetLoc.student_id ||
        targetLoc.student?.student_id ||
        topSosVideo?.studentId;
      const alertId = topSosVideo?.id || targetLoc.id || targetLoc.student_id || '1';

      await Promise.allSettled([
        updateNotificationStatus(alertId, 'acknowledged'),
        targetStudentId
          ? sendChatMessage(
              targetStudentId,
              'Your SOS alert has been acknowledged',
              session?.dbId ? String(session.dbId) : undefined,
              session?.name || 'Admin'
            )
          : Promise.resolve(null),
      ]);

      setVideoModalVisible(false);
      await fetchData(true);
      Alert.alert(
        'SOS Acknowledged',
        `Sent "Your SOS alert has been acknowledged" to ${targetLoc.student?.name || 'the student'}.`
      );
    } finally {
      setAcknowledgingSos(false);
    }
  };

  const handleResolveSos = async (targetLoc: any) => {
    if (!targetLoc) return;
    setResolvingSos(true);
    try {
      await resolveSOSAlert(topSosVideo?.id || targetLoc.id || targetLoc.student_id || '1');
      await storageService.setSosStatus('safe');
      setVideoModalVisible(false);
      await fetchData(true);
      Alert.alert(
        'SOS Alert Resolved',
        `${targetLoc.student?.name || 'Student'} has been marked Safe.`
      );
    } finally {
      setResolvingSos(false);
    }
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingCenter}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Initializing Admin Command Center...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 0 },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchData(true)}
              colors={['#4F46E5']}
            />
          }
        >
          {/* Card 1: Neo Glass Bento Header Banner (Matches Prototype) */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerOverline}>ADMIN COMMAND CENTER</Text>
              <Text style={styles.headerTitle}>Campus Safety Overview</Text>
              <Text style={styles.headerSubtitle}>
                ✓ Location Tracking Active • Synced {lastUpdatedTime || 'Live'}
              </Text>
            </View>
          </View>

          {/* Card 2: 3-Column Bento KPI Row (Matches Prototype) */}
          <View style={styles.kpiRow3}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{totalCount}</Text>
              <Text style={styles.kpiLbl}>Total Roster</Text>
            </View>

            <View style={[styles.kpiCard, styles.kpiCardSafe]}>
              <Text style={[styles.kpiVal, { color: '#059669' }]}>{safeCount}</Text>
              <Text style={[styles.kpiLbl, { color: '#059669' }]}>Safe (Hidden)</Text>
            </View>

            <View style={[styles.kpiCard, styles.kpiCardSos]}>
              <Text style={[styles.kpiVal, { color: '#DC2626' }]}>{sosCount}</Text>
              <Text style={[styles.kpiLbl, { color: '#DC2626' }]}>Active SOS</Text>
            </View>
          </View>

          {/* Card 3: Priority SOS Alert Bento Card (Matches Prototype) */}
          <View
            style={[
              styles.prioritySosCard,
              sosCount === 0 && { borderLeftColor: '#10B981' },
            ]}
          >
            <View style={styles.priorityHeader}>
              <Text
                style={[
                  styles.priorityBadgeText,
                  { color: sosCount > 0 ? '#DC2626' : '#059669' },
                ]}
              >
                {sosCount > 0 ? '🚨 PRIORITY SOS ALERT' : '✓ CAMPUS STATUS: ALL SAFE'}
              </Text>
              <Text style={styles.priorityTime}>
                {sosCount > 0 ? 'Active Now' : lastUpdatedTime || 'Just now'}
              </Text>
            </View>

            {sosCount > 0 && topSos ? (
              <>
                <Text style={styles.priorityStudentTitle}>
                  {topSos.student?.name || 'Student'} (Class {topSos.student?.class || '2026'})
                </Text>
                <Text style={styles.priorityMeta}>
                  Location: {Number(topSos.latitude || 10.2952).toFixed(4)}°N,{' '}
                  {Number(topSos.longitude || 123.8955).toFixed(4)}°E • Video Recording Active
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.priorityStudentTitle}>
                  No Active SOS Emergencies
                </Text>
                <Text style={styles.priorityMeta}>
                  All {safeCount} students are in Safe status with privacy mode enabled.
                </Text>
              </>
            )}

            <View style={styles.priorityActionRow}>
              <TouchableOpacity
                style={styles.locateMapBtn}
                onPress={() => router.push('/tabs/(adminTabs)/tracking' as any)}
                activeOpacity={0.85}
              >
                <Text style={styles.locateMapBtnText}>Locate on Map</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.messageStudentBtn}
                onPress={() => {
                  const targetStudentId = topSos?.student?.id || topSos?.student_id;
                  if (targetStudentId) {
                    router.push({
                      pathname: '/tabs/(adminTabs)/alerts',
                      params: { studentId: String(targetStudentId) },
                    } as any);
                  } else {
                    router.push('/tabs/(adminTabs)/alerts' as any);
                  }
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.messageStudentBtnText}>Message Student</Text>
              </TouchableOpacity>
            </View>

            {sosCount > 0 && topSos && (
              <>
                <View style={styles.prioritySecondaryRow}>
                  <TouchableOpacity
                    style={styles.viewStreamBtn}
                    onPress={() => setVideoModalVisible(true)}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="video-wireless-outline" size={15} color="#4F46E5" />
                    <Text style={styles.viewStreamBtnText}>View 480p SOS Stream</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.prioritySecondaryRow}>
                  <TouchableOpacity
                    style={styles.acknowledgeSosBtn}
                    onPress={() => handleAcknowledgeSos(topSos)}
                    disabled={acknowledgingSos || resolvingSos}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="eye-check-outline" size={15} color="#B45309" />
                    <Text style={styles.acknowledgeSosBtnText}>
                      {acknowledgingSos ? 'Acknowledging...' : 'Acknowledge'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.resolveSosBtn}
                    onPress={() => handleResolveSos(topSos)}
                    disabled={resolvingSos || acknowledgingSos}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="check-circle-outline" size={15} color="#059669" />
                    <Text style={styles.resolveSosBtnText}>
                      {resolvingSos ? 'Resolving...' : 'Mark Resolved'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>

          {/* Card 4: Live Connectivity & Telemetry Bento Card */}
          <View style={styles.telemetryBentoCard}>
            <Text style={styles.telemetrySectionTitle}>NETWORK & TELEMETRY STATUS</Text>
            <View style={styles.telemetryRow}>
              <View style={styles.telemetryPill}>
                <View style={[styles.telemetryDot, { backgroundColor: '#10B981' }]} />
                <Text style={styles.telemetryPillText}>Online: {onlineCount}</Text>
              </View>
              <View style={styles.telemetryPill}>
                <View style={[styles.telemetryDot, { backgroundColor: '#94A3B8' }]} />
                <Text style={styles.telemetryPillText}>Offline: {offlineCount}</Text>
              </View>
              <View style={styles.telemetryPill}>
                <MaterialCommunityIcons name="clock-outline" size={13} color="#4F46E5" />
                <Text style={styles.telemetryPillText}>{lastUpdatedDate || 'Live'}</Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Emergency 480p SOS Stream & Telemetry Inspector Modal */}
        <Modal
          visible={videoModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setVideoModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalBentoCard}>
              <View style={styles.modalHeaderRow}>
                <View style={styles.liveRecBadge}>
                  <View style={styles.liveRecDot} />
                  <Text style={styles.liveRecText}>480P EMERGENCY FEED</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setVideoModalVisible(false)}
                  style={styles.modalCloseBtn}
                >
                  <MaterialCommunityIcons name="close" size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalStudentName}>
                {topSos?.student?.name || 'Student'} • Class {topSos?.student?.class || '2026'}
              </Text>
              <Text style={styles.modalCoords}>
                GPS: {Number(topSos?.latitude || 10.2952).toFixed(4)}°N,{' '}
                {Number(topSos?.longitude || 123.8955).toFixed(4)}°E
              </Text>

              <View style={styles.videoViewport}>
                <SOSVideoPlayer
                  notificationId={topSosVideo?.id}
                  studentId={
                    topSos?.student?.id ||
                    topSos?.student_id ||
                    topSos?.student?.student_id
                  }
                  initialVideoUrl={topSosVideo?.videoUrl}
                />
              </View>

              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={styles.modalAcknowledgeBtn}
                  onPress={() => topSos && handleAcknowledgeSos(topSos)}
                  disabled={acknowledgingSos || resolvingSos}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalAcknowledgeBtnText}>
                    {acknowledgingSos
                      ? 'Acknowledging...'
                      : '✓ Acknowledge SOS (Notify Student)'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalResolveBtn}
                  onPress={() => topSos && handleResolveSos(topSos)}
                  disabled={resolvingSos || acknowledgingSos}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalResolveBtnText}>
                    {resolvingSos ? 'Resolving...' : '✓ Mark Student Safe (Resolve SOS)'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F1F5F9' },
  keyboardAvoid: { flex: 1 },
  container: { paddingBottom: 40, paddingHorizontal: 14, gap: 10 },
  header: {
    backgroundColor: '#0F172A',
    padding: 18,
    borderRadius: 22,
    marginTop: 8,
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  headerContent: { flex: 1 },
  headerOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.75)',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 2,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#34D399',
    fontWeight: '700',
    marginTop: 6,
  },
  kpiRow3: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  kpiCardSafe: {
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
  },
  kpiCardSos: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  kpiLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 2,
  },
  prioritySosCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  priorityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  priorityBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  priorityTime: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  priorityStudentTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  priorityMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  priorityActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  locateMapBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  locateMapBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  messageStudentBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  messageStudentBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  prioritySecondaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  viewStreamBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 9,
    borderRadius: 10,
  },
  viewStreamBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  acknowledgeSosBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingVertical: 9,
    borderRadius: 10,
  },
  acknowledgeSosBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  resolveSosBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 9,
    borderRadius: 10,
  },
  resolveSosBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBentoCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopWidth: 5,
    borderTopColor: '#DC2626',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  liveRecBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  liveRecDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#DC2626',
  },
  liveRecText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.4,
  },
  modalCloseBtn: {
    padding: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
  },
  modalStudentName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalCoords: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 14,
  },
  videoViewport: {
    width: '100%',
    height: 240,
    backgroundColor: '#0F172A',
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  videoViewportTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 8,
  },
  videoViewportSub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: 4,
  },
  modalActionsRow: {
    width: '100%',
    gap: 8,
  },
  modalAcknowledgeBtn: {
    width: '100%',
    backgroundColor: '#F59E0B',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalAcknowledgeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  modalResolveBtn: {
    width: '100%',
    backgroundColor: '#10B981',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalResolveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  telemetryBentoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  telemetrySectionTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  telemetryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  telemetryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  telemetryDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  telemetryPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  loadingText: { marginTop: 12, fontSize: 14, color: '#4F46E5', fontWeight: '600' },
});
