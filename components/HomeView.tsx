import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import React from 'react';
import { Platform, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocationCard } from './LocationCard';
import { StudentMapView } from './StudentMapView';

export const HomeView = ({
  location = null,
  otherStudents = [],
  errorMsg = null,
  modalVisible = false,
  setModalVisible = () => {},
  onSOSAction = () => {},
  onSafeAction = () => {},
  cameraRef = null,
  isRecording = false,
  isUploading = false,
  studentName = 'Student',
  currentStatus = 'safe',
}: any) => {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 36) : 44, 36);

  // Status configuration for the header pill
  const getStatusPillConfig = () => {
    switch (currentStatus) {
      case 'help':
        return {
          text: 'Emergency',
          color: '#F87171',
          borderColor: '#EF4444',
          bgColor: 'rgba(239, 68, 68, 0.15)',
          icon: 'alert-circle' as const,
        };
      default: // safe
        return {
          text: 'Safe',
          color: '#34D399',
          borderColor: '#059669',
          bgColor: 'rgba(5, 150, 105, 0.15)',
          icon: 'shield-check-outline' as const,
        };
    }
  };

  const statusPill = getStatusPillConfig();

  return (
    <View style={styles.outer}>
      <CameraView
        ref={cameraRef}
        mode="video"
        facing="front"
        style={styles.hideCam}
      />

      {/* Header Section */}
      <View style={[styles.header, { paddingTop: topInset + 12 }]}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            G!Track Dashboard
          </Text>
        </View>

        <View style={styles.headerBottomRow}>
          <View style={styles.studentNameWrap}>
            <Text style={styles.studentNameText} numberOfLines={1}>
              {studentName}
            </Text>
          </View>
          <View style={[styles.statusPill, { borderColor: statusPill.borderColor, backgroundColor: statusPill.bgColor }]}>
            <MaterialCommunityIcons name={statusPill.icon} size={15} color={statusPill.color} style={{ marginRight: 4 }} />
            <Text style={[styles.statusPillText, { color: statusPill.color }]}>{statusPill.text}</Text>
          </View>
        </View>
      </View>

      {/* Current Location Card */}
      <LocationCard
        location={location}
        errorMsg={errorMsg}
      />

      {/* Full-width Map Section */}
      <View style={styles.mapWrapper}>
        <StudentMapView
          location={location}
          otherStudents={otherStudents}
          errorMsg={errorMsg}
        />
      </View>

      {/* Quick Actions Footer - Single Dynamic Action Button */}
      <View style={styles.footer}>
        <Text style={styles.sectionLabel}>
          {currentStatus === 'help' ? 'EMERGENCY STATUS' : 'EMERGENCY ACTION'}
        </Text>
        <View style={styles.btnRow}>
          {currentStatus === 'help' ? (
            /* Big Green 'I Am Safe' Button (appears only when SOS was clicked) */
            <TouchableOpacity
              style={[styles.singleBtn, styles.safeBtn]}
              onPress={onSafeAction}
              activeOpacity={0.85}
            >
              <View style={styles.btnContent}>
                <View style={styles.iconCircleGreen}>
                  <MaterialCommunityIcons name="shield-check" size={26} color="white" />
                </View>
                <View style={styles.btnTextCol}>
                  <Text style={styles.btnTitle}>I&apos;m Safe</Text>
                  <Text style={styles.btnSub}>
                    {isRecording 
                      ? '🔴 Recording emergency video (9s)...' 
                      : isUploading 
                      ? 'Uploading video feed to Admin...' 
                      : 'Tap to resolve emergency alert'}
                  </Text>
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color="white" style={styles.chevron} />
            </TouchableOpacity>
          ) : (
            /* Big Red 'I Need Help' SOS Button (default state - direct trigger without modal) */
            <TouchableOpacity
              style={[styles.singleBtn, styles.sosBtn]}
              onPress={() => onSOSAction('help')}
              activeOpacity={0.85}
            >
              <View style={styles.btnContent}>
                <View style={styles.iconCircleRed}>
                  <MaterialCommunityIcons name="alert-octagon" size={26} color="white" />
                </View>
                <View style={styles.btnTextCol}>
                  <Text style={styles.btnTitle}>I Need Help (SOS)</Text>
                  <Text style={styles.btnSub}>Instant emergency alert & live video feed</Text>
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color="white" style={styles.chevron} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: '#F5F7FF',
  },
  hideCam: {
    height: 1,
    width: 1,
    opacity: 0,
    position: 'absolute',
  },
  header: {
    backgroundColor: '#1E2F97',
    paddingBottom: 22,
    paddingHorizontal: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  headerBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  studentNameWrap: {
    flex: 1,
    marginRight: 12,
  },
  studentNameText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: 'flex-end',
    marginBottom: 2,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mapWrapper: {
    flex: 1,
    width: '100%',
    backgroundColor: '#E5E7EB',
  },
  footer: {
    backgroundColor: '#F5F7FF',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4F46E5',
    letterSpacing: 0.6,
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  btnRow: {
    width: '100%',
  },
  singleBtn: {
    width: '100%',
    height: 66,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    elevation: 4,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  sosBtn: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
  },
  safeBtn: {
    backgroundColor: '#059669',
    shadowColor: '#059669',
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircleRed: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconCircleGreen: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  btnTextCol: {
    justifyContent: 'center',
    flex: 1,
  },
  btnTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  btnSub: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  chevron: {
    opacity: 0.85,
  },
});