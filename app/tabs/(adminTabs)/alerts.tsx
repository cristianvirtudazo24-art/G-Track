import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminBroadcastListView } from '../../../components/admin/alerts/AdminBroadcastListView';
import { AdminStudentChatView } from '../../../components/admin/alerts/AdminStudentChatView';
import { AdminStudentListView } from '../../../components/admin/alerts/AdminStudentListView';
import { BroadcastComposerModal } from '../../../components/admin/alerts/BroadcastComposerModal';
import { useUser } from '../../../hooks/useUser';
import { getBroadcastNotifications, getStudents } from '../../../services/api';
import { BroadcastNotification } from '../../../types/index';

type ViewMode = 'student_messages' | 'broadcast_notifications';

export default function AdminAlertsScreen() {
  const { session } = useUser();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ studentId?: string }>();
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;

  const [viewMode, setViewMode] = useState<ViewMode>('student_messages');
  const [students, setStudents] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('All');
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  const [broadcasts, setBroadcasts] = useState<BroadcastNotification[]>([]);
  const [broadcastsLoading, setBroadcastsLoading] = useState(false);
  const [showBroadcastComposer, setShowBroadcastComposer] = useState(false);

  useEffect(() => {
    if (selectedStudent && viewMode === 'student_messages') {
      navigation.setOptions({
        tabBarStyle: { display: 'none' },
      });
    } else {
      navigation.setOptions({
        tabBarStyle: {
          height: 58 + bottomInset,
          paddingBottom: bottomInset > 0 ? bottomInset : 8,
          paddingTop: 6,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
        },
      });
    }
  }, [selectedStudent, viewMode, navigation, bottomInset]);

  const loadBroadcasts = async () => {
    setBroadcastsLoading(true);
    try {
      const data = await getBroadcastNotifications();
      setBroadcasts(data || []);
    } finally {
      setBroadcastsLoading(false);
    }
  };

  const detectedYears = useMemo(() => {
    const years = new Set<string>();
    students.forEach((s: any) => {
      const yr = String(s?.class || s?.class_year || s?.batch || s?.year || '').trim();
      if (yr && yr !== '—') years.add(yr);
    });
    return Array.from(years);
  }, [students]);

  useEffect(() => {
    setLoadingStudents(true);
    getStudents()
      .then((data) => {
        const list = data || [];
        setStudents(list);
        if (params?.studentId) {
          const matched = list.find(
            (s: any) =>
              String(s.id) === String(params.studentId) ||
              String(s.student_id) === String(params.studentId)
          );
          if (matched) {
            setSelectedStudent(matched);
          }
        }
      })
      .finally(() => setLoadingStudents(false));
  }, [params?.studentId]);

  useEffect(() => {
    if (viewMode === 'broadcast_notifications') {
      loadBroadcasts();
    }
  }, [viewMode]);

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 0 },
      ]}
    >
      {selectedStudent && viewMode === 'student_messages' ? (
        <AdminStudentChatView
          student={selectedStudent}
          adminDbId={session?.dbId}
          adminName={session?.name}
          onBack={() => setSelectedStudent(null)}
        />
      ) : (
        <>
          {/* Neo Glass Bento Header with Embedded Switcher (Matches Prototype) */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Communications Hub</Text>
            <View style={styles.segmentedContainer}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  viewMode === 'broadcast_notifications' && styles.segmentBtnActive,
                ]}
                onPress={() => setViewMode('broadcast_notifications')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentText,
                    viewMode === 'broadcast_notifications' && styles.segmentTextActive,
                  ]}
                >
                  Broadcasts
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  viewMode === 'student_messages' && styles.segmentBtnActive,
                ]}
                onPress={() => setViewMode('student_messages')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentText,
                    viewMode === 'student_messages' && styles.segmentTextActive,
                  ]}
                >
                  Student Chat
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {viewMode === 'student_messages' ? (
            <AdminStudentListView
              students={students}
              selectedClass={selectedClass}
              loading={loadingStudents}
              onSelectClass={setSelectedClass}
              onSelectStudent={setSelectedStudent}
            />
          ) : (
            <AdminBroadcastListView
              broadcasts={broadcasts}
              loading={broadcastsLoading}
              detectedYears={detectedYears}
              adminId={session?.dbId}
              adminName={session?.name}
              onBroadcastSent={loadBroadcasts}
              onOpenComposer={() => setShowBroadcastComposer(true)}
            />
          )}

          <BroadcastComposerModal
            visible={showBroadcastComposer}
            detectedYears={detectedYears}
            adminId={session?.dbId}
            adminName={session?.name}
            onClose={() => setShowBroadcastComposer(false)}
            onBroadcastSent={loadBroadcasts}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F1F5F9' },
  header: {
    backgroundColor: '#0F172A',
    padding: 18,
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 10,
    borderRadius: 22,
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
    marginBottom: 12,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 4,
    borderRadius: 11,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: { fontSize: 11.5, fontWeight: '800', color: 'rgba(255, 255, 255, 0.85)' },
  segmentTextActive: { color: '#0F172A', fontWeight: '800' },
});
