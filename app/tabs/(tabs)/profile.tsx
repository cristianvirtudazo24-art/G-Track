import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ForgotPasswordModal } from '../../../components/ForgotPasswordModal';
import { TermsModal } from '../../../components/TermsModal';
import { Typography } from '../../../constants/theme';
import { useLocation } from '../../../hooks/useLocation';
import { useNetworkInfo } from '../../../hooks/useNetworkInfo';
import { useSosStatus } from '../../../hooks/useSosStatus';
import { useUser } from '../../../hooks/useUser';
import { uploadProfilePicture } from '../../../services/api';
import { storageService } from '../../../services/StorageService';

const getProfilePhotoKey = (studentId: string | number) => `studentProfilePhoto_${studentId}`;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 36 : 44,
    36
  );

  const router = useRouter();
  const { session, loading, clearSession } = useUser();
  const { isEmergency } = useSosStatus();
  const { stopContinuousSharing, timeline } = useLocation();
  const { networkInfo } = useNetworkInfo();
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const profileData = session.profile || {
    student_id: session.studentId,
    email: session.email,
    name: session.name,
    gender: session.gender,
  };

  useEffect(() => {
    if (!session.studentId) return;
    const key = getProfilePhotoKey(session.studentId);
    AsyncStorage.getItem(key).then((uri) => {
      if (uri) setProfilePhoto(uri);
    });
  }, [session.studentId]);

  const handleLogout = () => {
    const performLogout = async () => {
      await stopContinuousSharing();
      await clearSession();
      router.replace('/');
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to sign out?')) performLogout();
    } else {
      Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: performLogout },
      ]);
    }
  };

  const handlePickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please allow access to your photo library to upload a profile picture.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) return;

    const pickedUri = result.assets[0].uri;
    setUploadingPhoto(true);

    try {
      setProfilePhoto(pickedUri);
      if (session.studentId) {
        await AsyncStorage.setItem(getProfilePhotoKey(session.studentId), pickedUri);
      }

      const studentDbId = session.dbId || session.studentId;
      if (networkInfo.isConnected && studentDbId) {
        const uploadResult = await uploadProfilePicture(studentDbId, pickedUri);
        if (uploadResult?.success && uploadResult?.photo_url) {
          if (session.studentId) {
            await AsyncStorage.setItem(
              getProfilePhotoKey(session.studentId),
              uploadResult.photo_url
            );
          }
          setProfilePhoto(uploadResult.photo_url);
        }
      }
    } catch (err) {
      console.warn('Profile photo upload error:', err);
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (loading) return null;

  const formatGender = (val: string | null) => {
    if (!val) return 'Not specified';
    return val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
  };

  let createdDate = 'Apr 1, 2026';
  const rawCreated = profileData.created_at || profileData.created || session.profile?.created_at;
  if (rawCreated) {
    try {
      const d = new Date(rawCreated);
      createdDate = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      createdDate = String(rawCreated);
    }
  }

  const email = profileData.email || session.email || 'No email set';
  const name = profileData.name || session.name || 'Student';
  const studentId = profileData.student_id || session.studentId || 'STU0000000';
  const gender = formatGender(profileData.gender || session.gender);
  const classVal = profileData.class || session.profile?.class || '2026';
  const contact =
    profileData.phone || profileData.contact || session.profile?.phone || 'Not specified';

  const isOnline = networkInfo.isConnected;
  const statusColor = isOnline ? '#10B981' : '#94A3B8';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() || '')
    .join('') || 'ST';

  const recentEntries = (timeline || []).slice(0, 3);

  return (
    <View style={[styles.container, { paddingTop: topInset + 6 }]}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Digital Student ID Bento Card */}
        <View style={[styles.idCardBento, isEmergency && styles.idCardBentoEmergency]}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={handlePickPhoto}
            activeOpacity={0.8}
            disabled={uploadingPhoto}
          >
            <View style={styles.avatarCircle}>
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : profilePhoto ? (
                <Image source={{ uri: profilePhoto }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarInitials}>{initials}</Text>
              )}
            </View>
            <View style={[styles.cameraBadge, isEmergency && styles.cameraBadgeEmergency]}>
              <MaterialCommunityIcons name="camera" size={10} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <View style={styles.idCardInfo}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.idSubText} numberOfLines={1}>
              ID: {studentId} • Class {classVal}
            </Text>
          </View>

          <View style={[styles.verifiedPill, isEmergency && styles.verifiedPillEmergency]}>
            <Text style={styles.verifiedPillText}>
              {isEmergency ? '🚨 SOS ACTIVE' : 'VERIFIED'}
            </Text>
          </View>
        </View>

        {/* Card 2: Student Credentials & Guardian Contact Bento Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>STUDENT CREDENTIALS & GUARDIAN CONTACT</Text>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Email</Text>
            <Text style={styles.kvValue} numberOfLines={1}>
              {email}
            </Text>
          </View>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Gender</Text>
            <Text style={styles.kvValue}>{gender}</Text>
          </View>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Guardian Contact</Text>
            <Text style={styles.kvValue}>{contact}</Text>
          </View>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Network</Text>
            <Text style={[styles.kvValue, { color: statusColor }]}>
              {isOnline ? `${networkInfo.connectionType} (Online)` : 'Offline'}
            </Text>
          </View>

          <View style={[styles.kvRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.kvLabel}>Safety Telemetry</Text>
            <Text style={[styles.kvValue, { color: '#10B981' }]}>
              ✓ Location Tracking Active
            </Text>
          </View>
        </View>

        {/* Card 3: Recent Location Timeline Bento Card (from Prototype) */}
        <View style={styles.card}>
          <View style={styles.timelineCardHeader}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
              RECENT LOCATION TIMELINE
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/tabs/(tabs)/timeline' as any)}
              activeOpacity={0.7}
            >
              <Text style={styles.viewAllLink}>Full Log →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.timelinePreviewTrack}>
            {recentEntries.length > 0 ? (
              recentEntries.map((entry, idx) => {
                const timeStr = new Date(entry.timestamp).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                });
                const cleanedPlace = entry.placeName
                  ? storageService.stripPlusCodes(entry.placeName)
                  : '';
                const locLabel =
                  cleanedPlace ||
                  `${entry.latitude.toFixed(4)}°N, ${entry.longitude.toFixed(4)}°E`;
                return (
                  <View
                    key={entry.id || String(idx)}
                    style={[
                      styles.timelinePreviewItem,
                      idx === recentEntries.length - 1 && { marginBottom: 0 },
                    ]}
                  >
                    <Text style={styles.timelinePreviewPlace} numberOfLines={1}>
                      {locLabel}
                    </Text>
                    <Text style={styles.timelinePreviewMeta}>
                      {timeStr} • Automatic Check-in
                    </Text>
                  </View>
                );
              })
            ) : (
              <>
                <View style={styles.timelinePreviewItem}>
                  <Text style={styles.timelinePreviewPlace}>Main Engineering Building</Text>
                  <Text style={styles.timelinePreviewMeta}>10:30 AM • Automatic Check-in</Text>
                </View>
                <View style={[styles.timelinePreviewItem, { marginBottom: 0 }]}>
                  <Text style={styles.timelinePreviewPlace}>Campus South Gate Entrance</Text>
                  <Text style={styles.timelinePreviewMeta}>08:05 AM • Morning Arrival</Text>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Card 4: Security & Legal Policies */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>ACCOUNT SECURITY & POLICIES</Text>

          <TouchableOpacity
            style={styles.kvRow}
            onPress={() => setShowChangePassword(true)}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="lock-reset" size={17} color="#4F46E5" />
              <Text style={[styles.kvLabel, { color: '#0F172A', fontWeight: '700', marginRight: 0 }]}>
                Change Account Password
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color="#64748B" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kvRow, { borderBottomWidth: 0, paddingBottom: 2 }]}
            onPress={() => setShowTerms(true)}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="shield-check-outline" size={17} color="#059669" />
              <Text style={[styles.kvLabel, { color: '#0F172A', fontWeight: '700', marginRight: 0 }]}>
                Terms & Privacy Policy
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color="#64748B" />
          </TouchableOpacity>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
          <MaterialCommunityIcons name="logout" size={16} color="#EF4444" />
          <Text style={styles.logoutText}>Sign Out of G!Track</Text>
        </TouchableOpacity>
      </ScrollView>

      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />

      <ForgotPasswordModal
        visible={showChangePassword}
        onClose={() => setShowChangePassword(false)}
        initialRole="student"
        initialIdentifier={studentId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  body: {
    paddingHorizontal: 14,
    paddingBottom: 110,
    gap: 10,
  },
  idCardBento: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  idCardBentoEmergency: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 14,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 18,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#4F46E5',
    borderWidth: 1.5,
    borderColor: '#0F172A',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBadgeEmergency: {
    borderColor: '#DC2626',
  },
  idCardInfo: {
    flex: 1,
    marginRight: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 3,
  },
  idSubText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '600',
  },
  verifiedPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  verifiedPillEmergency: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  verifiedPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: Typography.fontWeight.extrabold,
    color: '#64748B',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  kvLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginRight: 10,
  },
  kvValue: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '800',
    textAlign: 'right',
  },
  timelineCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  viewAllLink: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  timelinePreviewTrack: {
    borderLeftWidth: 2,
    borderLeftColor: '#4F46E5',
    paddingLeft: 12,
    marginLeft: 4,
  },
  timelinePreviewItem: {
    marginBottom: 10,
  },
  timelinePreviewPlace: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  timelinePreviewMeta: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    marginTop: 2,
  },
  logoutText: {
    color: '#EF4444',
    fontWeight: Typography.fontWeight.extrabold,
    fontSize: 13.5,
  },
});
