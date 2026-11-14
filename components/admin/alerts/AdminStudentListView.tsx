import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CLASS_FILTER_OPTIONS } from '../../../constants/Network';

interface AdminStudentListViewProps {
  students: any[];
  selectedClass: string;
  loading: boolean;
  onSelectClass: (className: string) => void;
  onSelectStudent: (student: any) => void;
}

export function AdminStudentListView({
  students,
  selectedClass,
  loading,
  onSelectClass,
  onSelectStudent,
}: AdminStudentListViewProps) {
  const filteredStudents =
    selectedClass === 'All'
      ? students
      : students.filter((student) => String(student.class) === String(selectedClass));

  return (
    <View style={styles.contentContainer}>
      <View style={styles.classFilterBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.classFilterScroll}
        >
          {CLASS_FILTER_OPTIONS.map((className) => (
            <TouchableOpacity
              key={className}
              style={[styles.classChip, selectedClass === className && styles.classChipActive]}
              onPress={() => onSelectClass(className)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.classChipText,
                  selectedClass === className && styles.classChipTextActive,
                ]}
              >
                {className === 'All' ? 'All Classes' : `Class ${className}`}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading student roster...</Text>
        </View>
      ) : filteredStudents.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="account-off-outline" size={48} color="#94A3B8" />
          <Text style={styles.emptyText}>No students found</Text>
          <Text style={styles.emptySubText}>
            There are no students listed under Class {selectedClass}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredStudents}
          keyExtractor={(item, index) => `${item.id ?? item.student_id}_${index}`}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.studentCard}
              onPress={() => onSelectStudent(item)}
              activeOpacity={0.75}
            >
              <View style={styles.avatarWrapper}>
                <View style={styles.studentAvatar}>
                  <Text style={styles.avatarInitial}>
                    {(item.name || 'S').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View
                  style={[
                    styles.onlineDot,
                    { backgroundColor: item.status === 'online' ? '#10B981' : '#94A3B8' },
                  ]}
                />
              </View>

              <View style={styles.studentInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.studentName} numberOfLines={1}>
                    {item.name || 'Unknown Student'}
                  </Text>
                  <View style={styles.classPill}>
                    <Text style={styles.classPillText}>Class {item.class || '—'}</Text>
                  </View>
                </View>
                <Text style={styles.studentDetails}>
                  ID: {item.student_id || item.id} • Tap to message student
                </Text>
              </View>

              <View style={styles.chevronWrapper}>
                <MaterialCommunityIcons name="chevron-right" size={20} color="#64748B" />
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contentContainer: { flex: 1 },
  classFilterBarContainer: { marginBottom: 8, paddingHorizontal: 14, marginTop: 2 },
  classFilterScroll: { gap: 6, paddingVertical: 2 },
  classChip: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  classChipActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  classChipText: { fontSize: 11.5, fontWeight: '800', color: '#64748B' },
  classChipTextActive: { color: '#FFFFFF' },
  list: { paddingHorizontal: 14, paddingBottom: 40 },
  studentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarWrapper: { position: 'relative', marginRight: 12 },
  studentAvatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontSize: 17, fontWeight: '900', color: '#4F46E5' },
  onlineDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    position: 'absolute',
    bottom: -1,
    right: -1,
  },
  studentInfo: { flex: 1 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  studentName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  classPill: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  classPillText: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  studentDetails: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  chevronWrapper: { paddingLeft: 6 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, fontSize: 13, color: '#4F46E5', fontWeight: '600' },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyText: { textAlign: 'center', color: '#64748B', fontSize: 14, marginTop: 10, fontWeight: '700' },
  emptySubText: { marginTop: 6, fontSize: 12.5, color: '#94A3B8', textAlign: 'center' },
});

