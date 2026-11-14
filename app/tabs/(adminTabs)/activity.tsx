import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getRecentLocations, getStudents } from '../../../services/api';

export default function AdminActivityScreen() {
  const insets = useSafeAreaInsets();
  const [students, setStudents] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [studentData, locationData] = await Promise.all([
        getStudents(),
        getRecentLocations(),
      ]);
      setStudents(studentData || []);
      setLocations(locationData || []);
      setError(null);
    } catch (err) {
      console.error('Activity Fetch Error:', err);
      setError('Unable to load student activity.');
    } finally {
      setLoading(false);
      if (isRefresh) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getStudentDisplayName = (student: any) => {
    if (!student) return 'Unknown';
    const nestedStudent = student.student || {};
    const firstName = student.first_name || nestedStudent.first_name;
    const lastName = student.last_name || nestedStudent.last_name;
    const joinedName = [firstName, lastName].filter(Boolean).join(' ');
    return (
      student.name ||
      student.studentName ||
      student.student_name ||
      student.full_name ||
      joinedName ||
      nestedStudent.name ||
      nestedStudent.studentName ||
      nestedStudent.student_name ||
      'Unknown'
    );
  };

  const filteredStudents = students.filter((student) => {
    const query = search.toLowerCase();
    return (
      getStudentDisplayName(student).toLowerCase().includes(query) ||
      String(
        student.student_id ||
          student.id ||
          student.student?.student_id ||
          student.student?.id ||
          ''
      )
        .toLowerCase()
        .includes(query) ||
      String(student.class || student.student?.class || '')
        .toLowerCase()
        .includes(query)
    );
  });

  const getLastLocation = (student: any) => {
    return locations.find(
      (loc: any) =>
        String(loc.student?.student_id) === String(student.student_id) ||
        String(loc.student?.id) === String(student.id)
    );
  };

  const getStudentLocationHistory = (student: any) => {
    return locations
      .filter(
        (loc: any) =>
          String(loc.student?.student_id) === String(student.student_id) ||
          String(loc.student?.id) === String(student.id)
      )
      .sort(
        (a: any, b: any) =>
          new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
      );
  };

  if (loading) {
    return (
      <View style={styles.loadingCenter}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Loading student activity logs...</Text>
      </View>
    );
  }

  const renderStudentDetail = () => {
    if (!selectedStudent) return null;

    const history = getStudentLocationHistory(selectedStudent);

    return (
      <View style={styles.detailContent}>
        <View style={styles.detailHeaderRow}>
          <Pressable style={styles.topLeftBackButton} onPress={() => setSelectedStudent(null)}>
            <MaterialCommunityIcons name="arrow-left" size={20} color="#4F46E5" />
          </Pressable>
          <View style={styles.detailTextBlock}>
            <Text style={styles.detailTitle}>{getStudentDisplayName(selectedStudent)}</Text>
            <Text style={styles.detailSubtitle}>Student profile & connection telemetry</Text>
          </View>
        </View>

        <View style={styles.detailGrid}>
          <View style={styles.detailCard}>
            <View style={styles.detailCardTitleRow}>
              <MaterialCommunityIcons name="account-details" size={20} color="#4F46E5" />
              <Text style={styles.detailCardHeading}>Student Overview</Text>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailField}>
                <Text style={styles.detailLabel}>STUDENT ID</Text>
                <Text style={styles.detailValue}>
                  {selectedStudent.student_id || selectedStudent.id || 'N/A'}
                </Text>
              </View>
              <View style={styles.detailField}>
                <Text style={styles.detailLabel}>CLASS</Text>
                <View style={styles.classBadge}>
                  <Text style={styles.classBadgeText}>
                    {selectedStudent.class ? `Class ${selectedStudent.class}` : '—'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailField}>
                <Text style={styles.detailLabel}>GENDER</Text>
                <Text style={styles.detailValue}>{selectedStudent.gender || '—'}</Text>
              </View>
              <View style={styles.detailField}>
                <Text style={styles.detailLabel}>CONTACT NUMBER</Text>
                <Text style={styles.detailLink}>
                  {selectedStudent.contact || selectedStudent.phone || 'N/A'}
                </Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailField}>
                <Text style={styles.detailLabel}>TRACKING MODE</Text>
                <Text style={[styles.detailValue, { color: '#10B981' }]}>
                  Location Tracking Active
                </Text>
              </View>
              <View style={styles.detailField}>
                <Text style={styles.detailLabel}>CONNECTION STATUS</Text>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor:
                        selectedStudent.status === 'online' ? '#DCFCE7' : '#F1F5F9',
                      alignSelf: 'flex-start',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          selectedStudent.status === 'online' ? '#16A34A' : '#94A3B8',
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      { color: selectedStudent.status === 'online' ? '#15803D' : '#64748B' },
                    ]}
                  >
                    {selectedStudent.status === 'online' ? 'Online' : 'Offline'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.historyCard}>
          <View style={styles.historyTitleRow}>
            <MaterialCommunityIcons name="history" size={22} color="#4F46E5" />
            <Text style={styles.historyTitle}>Location Logs & Timeline</Text>
          </View>
          <Text style={styles.historySubtitle}>
            Historical GPS pings and emergency activity records.
          </Text>

          {history.length > 0 ? (
            history.map((item: any, index: number) => {
              const isHelp = item.status === 'help' || item.status === 'emergency';

              return (
                <View key={String(item.id ?? index)} style={styles.timelineRow}>
                  <View style={styles.timelineIconCol}>
                    <View style={[styles.timelineDot, isHelp ? styles.dotRed : styles.dotGreen]}>
                      <MaterialCommunityIcons
                        name={isHelp ? 'alert-circle' : 'check-circle'}
                        size={14}
                        color="#FFF"
                      />
                    </View>
                    {index < history.length - 1 && <View style={styles.timelineLine} />}
                  </View>
                  <View style={styles.timelineMeta}>
                    <Text style={styles.timelineTime}>
                      {new Date(item.recorded_at).toLocaleString()}
                    </Text>
                    <Text style={styles.timelineLocation}>
                      {item.address || item.location || 'Location Coordinates Logged'}
                    </Text>
                  </View>
                  <View style={styles.timelineStatusRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isHelp ? '#FEE2E2' : '#DCFCE7' },
                      ]}
                    >
                      <Text
                        style={[styles.statusText, { color: isHelp ? '#DC2626' : '#15803D' }]}
                      >
                        {item.status ? item.status.toUpperCase() : 'SAFE'}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="map-marker-off" size={36} color="#CBD5E1" />
              <Text style={styles.emptyStateText}>
                No recent location history for this student.
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  if (selectedStudent) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 0 },
        ]}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchData(true)}
              colors={['#4F46E5']}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {renderStudentDetail()}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 0 },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchData(true)}
            colors={['#4F46E5']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Neo Glass Bento Header with Embedded Search (Matches Prototype) */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Student Directory</Text>
          <View style={styles.headerSearchBox}>
            <MaterialCommunityIcons
              name="magnify"
              size={18}
              color="rgba(255,255,255,0.65)"
            />
            <TextInput
              style={styles.headerSearchInput}
              placeholder="Search by student name, ID, or class..."
              placeholderTextColor="rgba(255,255,255,0.55)"
              value={search}
              onChangeText={setSearch}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')}>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={17}
                  color="rgba(255,255,255,0.65)"
                />
              </Pressable>
            ) : null}
          </View>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <MaterialCommunityIcons name="alert-circle" size={20} color="#fff" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Vertical Stack of Student Bento Cards (Matches Prototype) */}
        <View style={styles.rosterBentoList}>
          {filteredStudents.length > 0 ? (
            filteredStudents.map((student, index) => {
              const lastLocation = getLastLocation(student);
              const sosStatus = String(
                lastLocation?.sos_status || student.sos_status || 'safe'
              )
                .toLowerCase()
                .trim();
              const isSos =
                sosStatus === 'help' || sosStatus === 'danger' || sosStatus === 'sos';
              const isOnline = student.status === 'online';
              const displayId = student.student_id || student.id || 'N/A';
              const classVal = student.class || '2026';

              return (
                <Pressable
                  key={String(student.student_id ?? student.id ?? index)}
                  style={styles.studentBentoCard}
                  onPress={() => setSelectedStudent(student)}
                >
                  <View style={styles.studentBentoInfo}>
                    <Text style={styles.studentBentoName} numberOfLines={1}>
                      {getStudentDisplayName(student)}
                    </Text>
                    <Text style={styles.studentBentoSub} numberOfLines={1}>
                      ID: {displayId} • Class {classVal} • {isOnline ? 'Online' : 'Offline'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.rosterStatusPill,
                      isSos ? styles.rosterPillSos : styles.rosterPillSafe,
                    ]}
                  >
                    <Text
                      style={[
                        styles.rosterStatusPillText,
                        { color: isSos ? '#DC2626' : '#059669' },
                      ]}
                    >
                      {isSos ? 'SOS HELP' : 'SAFE'}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="account-search-outline"
                size={32}
                color="#94A3B8"
              />
              <Text style={styles.emptyStateText}>
                No students match your search query.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F1F5F9' },
  container: { paddingTop: 12, paddingBottom: 40 },
  header: {
    backgroundColor: '#0F172A',
    marginHorizontal: 14,
    marginTop: 6,
    borderRadius: 22,
    padding: 18,
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 10,
  },
  headerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerSearchInput: {
    flex: 1,
    marginLeft: 8,
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  rosterBentoList: {
    paddingHorizontal: 14,
    marginTop: 10,
    gap: 10,
  },
  studentBentoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  studentBentoInfo: {
    flex: 1,
    marginRight: 10,
  },
  studentBentoName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  studentBentoSub: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  rosterStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  rosterPillSos: {
    backgroundColor: '#FEE2E2',
  },
  rosterPillSafe: {
    backgroundColor: '#DCFCE7',
  },
  rosterStatusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#DC2626',
    borderRadius: 14,
    padding: 12,
  },
  errorText: { color: '#fff', marginLeft: 10, flex: 1, fontSize: 13, fontWeight: '500' },
  tableSection: { marginHorizontal: 16, marginTop: 24 },
  tableSectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  tableSectionTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  tableSectionSubtitle: { fontSize: 12, color: '#64748B', marginTop: 1, fontWeight: '500' },
  tableContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    minWidth: 840,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  tableHeaderCell: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    alignItems: 'center',
  },
  tableRowEven: { backgroundColor: '#FAFAFA' },
  tableCell: { fontSize: 12, color: '#334155', fontWeight: '500', paddingHorizontal: 6 },
  tableCellBold: { fontSize: 13, color: '#0F172A', fontWeight: '700', paddingHorizontal: 6 },
  tableCellCode: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    paddingHorizontal: 6,
  },
  tableCellMuted: { fontSize: 11, color: '#64748B', fontWeight: '500', paddingHorizontal: 6 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    justifyContent: 'center',
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
  emptyState: {
    paddingVertical: 36,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  emptyStateText: { fontSize: 13, color: '#94A3B8', fontWeight: '500', marginTop: 8 },
  detailContent: { paddingBottom: 40, paddingTop: 4 },
  detailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 18,
  },
  topLeftBackButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  detailTextBlock: { flex: 1 },
  detailTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A', letterSpacing: -0.4 },
  detailSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2, fontWeight: '500' },
  detailGrid: { marginHorizontal: 16, marginBottom: 16 },
  detailCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailCardHeading: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 14,
  },
  detailField: { flex: 1 },
  detailLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  detailValue: { fontSize: 14, color: '#0F172A', fontWeight: '700' },
  detailLink: { fontSize: 14, color: '#4F46E5', fontWeight: '700' },
  classBadge: {
    backgroundColor: '#EEF2FF',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  classBadgeText: { color: '#4F46E5', fontWeight: '800', fontSize: 12 },
  historyCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  historyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  historySubtitle: { fontSize: 12, color: '#64748B', marginBottom: 16, fontWeight: '500' },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12 },
  timelineIconCol: { width: 30, alignItems: 'center', marginRight: 8 },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotGreen: { backgroundColor: '#16A34A' },
  dotRed: { backgroundColor: '#DC2626' },
  timelineLine: { width: 2, height: 36, backgroundColor: '#E2E8F0', marginTop: 4 },
  timelineMeta: { flex: 1, paddingRight: 8 },
  timelineTime: { fontSize: 11, color: '#64748B', fontWeight: '700', marginBottom: 2 },
  timelineLocation: { fontSize: 13, color: '#0F172A', fontWeight: '600', lineHeight: 18 },
  timelineStatusRow: { justifyContent: 'flex-start' },
  viewHistoryButton: {
    backgroundColor: '#4F46E5',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewHistoryButtonText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  loadingText: { marginTop: 12, color: '#4F46E5', fontSize: 14, fontWeight: '600' },
});
