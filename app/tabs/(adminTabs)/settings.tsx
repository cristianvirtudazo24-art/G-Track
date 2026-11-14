import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ForgotPasswordModal } from '../../../components/ForgotPasswordModal';
import { TermsModal } from '../../../components/TermsModal';
import { useNetworkInfo } from '../../../hooks/useNetworkInfo';
import { useUser } from '../../../hooks/useUser';
import { storageService } from '../../../services/StorageService';

const ADMIN_SOUND_PREF_KEY = 'admin_sos_sound_enabled';

export default function AdminSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 36 : 44,
    16
  );

  const { session, clearSession } = useUser();
  const { networkInfo } = useNetworkInfo();

  const [showTerms, setShowTerms] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(ADMIN_SOUND_PREF_KEY).then((val) => {
      if (val !== null) {
        setSoundAlertsEnabled(val === 'true');
      }
    });
  }, []);

  const toggleSoundAlerts = async (nextVal: boolean) => {
    setSoundAlertsEnabled(nextVal);
    try {
      await AsyncStorage.setItem(ADMIN_SOUND_PREF_KEY, String(nextVal));
    } catch {}
  };

  const handleSignOut = () => {
    const performSignOut = async () => {
      await clearSession();
      await storageService.clearSession();
      router.replace('/tabs');
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to sign out of the Admin Command Console?')) {
        performSignOut();
      }
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out of the Admin Command Console?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign Out', style: 'destructive', onPress: performSignOut },
        ]
      );
    }
  };

  const adminName = session.name || session.profile?.name || 'Stefan Flores';
  const staffId =
    session.profile?.staff_id ||
    session.profile?.admin_id ||
    session.studentId ||
    'ADMIN001';
  const adminEmail =
    session.email || session.profile?.email || 'hazelmaefernandez@gmail.com';
  const isOnline = networkInfo.isConnected;

  const initials =
    adminName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase() || '')
      .join('') || 'AD';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingTop: topInset > 24 ? 10 : 14 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Digital Admin Command ID Bento Card */}
        <View style={styles.adminIdCardBento}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>

          <View style={styles.idCardInfo}>
            <Text style={styles.name} numberOfLines={1}>
              {adminName}
            </Text>
            <Text style={styles.idSubText} numberOfLines={1}>
              Staff ID: {staffId} • Campus Command
            </Text>
          </View>

          <View style={styles.commandBadgePill}>
            <Text style={styles.commandBadgeText}>ADMIN</Text>
          </View>
        </View>

        {/* Card 2: Admin Credentials & Console Preferences */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>ADMIN CREDENTIALS & CONSOLE STATUS</Text>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Staff / Admin ID</Text>
            <Text style={styles.kvValue}>{staffId}</Text>
          </View>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Registered Email</Text>
            <Text style={styles.kvValue} numberOfLines={1}>
              {adminEmail}
            </Text>
          </View>

          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Console Network</Text>
            <Text style={[styles.kvValue, { color: isOnline ? '#10B981' : '#94A3B8' }]}>
              {isOnline ? `${networkInfo.connectionType} (Live)` : 'Offline'}
            </Text>
          </View>

          <View style={[styles.kvRow, { borderBottomWidth: 0, paddingVertical: 4 }]}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.kvLabel, { color: '#0F172A', fontWeight: '700' }]}>
                SOS Siren & Haptic Alerts
              </Text>
              <Text style={styles.kvSubHint}>
                Play audible alarm when a student triggers an emergency SOS
              </Text>
            </View>
            <Switch
              value={soundAlertsEnabled}
              onValueChange={toggleSoundAlerts}
              trackColor={{ false: '#CBD5E1', true: '#C7D2FE' }}
              thumbColor={soundAlertsEnabled ? '#4F46E5' : '#F8FAFC'}
            />
          </View>
        </View>

        {/* Card 3: Security, Legal & System Info */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>SECURITY & APPLICATION</Text>

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => setShowChangePassword(true)}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconWrap}>
              <MaterialCommunityIcons name="lock-reset" size={19} color="#4F46E5" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>Change Admin Password</Text>
              <Text style={styles.itemSub}>Verify via 6-digit OTP & update credentials</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => setShowTerms(true)}
            activeOpacity={0.7}
          >
            <View style={[styles.itemIconWrap, { backgroundColor: '#ECFDF5' }]}>
              <MaterialCommunityIcons name="shield-lock-outline" size={19} color="#059669" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>Terms & Privacy Policy</Text>
              <Text style={styles.itemSub}>Republic Act No. 10173 Data Privacy compliance</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => setShowAboutModal(true)}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconWrap}>
              <MaterialCommunityIcons name="information-outline" size={19} color="#4F46E5" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>About G!Track Mobile</Text>
              <Text style={styles.itemSub}>Version 2.0 • Neo Glass Campus Dispatch</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity
          style={styles.signOutButton}
          onPress={handleSignOut}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="logout" size={18} color="#EF4444" />
          <Text style={styles.signOutText}>Sign Out of Admin Console</Text>
        </TouchableOpacity>
      </ScrollView>

      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />

      <ForgotPasswordModal
        visible={showChangePassword}
        onClose={() => setShowChangePassword(false)}
        initialRole="admin"
        initialIdentifier={staffId}
      />

      {/* About G!Track Modal */}
      <Modal
        visible={showAboutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAboutModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.aboutBentoCard}>
            <View style={styles.aboutIconCircle}>
              <MaterialCommunityIcons name="shield-check" size={30} color="#4F46E5" />
            </View>
            <Text style={styles.aboutTitle}>G!Track Mobile v2.0</Text>
            <Text style={styles.aboutSub}>
              Real-Time Campus Safety, Two-Stage 480p SOS Video Dispatch & Privacy-Aware Telemetry
            </Text>

            <View style={styles.aboutFeatureList}>
              <View style={styles.aboutFeatureRow}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#059669" />
                <Text style={styles.aboutFeatureText}>
                  Instant Stage-1 SOS GPS Telemetry + Stage-2 480p Emergency Video
                </Text>
              </View>
              <View style={styles.aboutFeatureRow}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#059669" />
                <Text style={styles.aboutFeatureText}>
                  Privacy-First Safe Mode (Student map pins are hidden until SOS is active)
                </Text>
              </View>
              <View style={styles.aboutFeatureRow}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#059669" />
                <Text style={styles.aboutFeatureText}>
                  Offline SOS Queue & Two-Way Campus Command Messaging
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.aboutCloseBtn}
              onPress={() => setShowAboutModal(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.aboutCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F1F5F9' },
  body: { paddingHorizontal: 14, paddingBottom: 40, gap: 12 },
  adminIdCardBento: {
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
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarInitials: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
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
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
  },
  commandBadgePill: {
    backgroundColor: 'rgba(79, 70, 229, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(165, 180, 252, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  commandBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#E0E7FF',
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  kvLabel: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '600',
    marginRight: 10,
  },
  kvSubHint: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 2,
  },
  kvValue: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    fontWeight: '800',
    textAlign: 'right',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  itemIconWrap: {
    backgroundColor: '#EEF2FF',
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  itemTitle: {
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '800',
  },
  itemSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 10,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#FECACA',
  },
  signOutText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  aboutBentoCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopWidth: 5,
    borderTopColor: '#4F46E5',
    elevation: 10,
  },
  aboutIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  aboutTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  aboutSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    fontWeight: '500',
  },
  aboutFeatureList: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    marginBottom: 18,
  },
  aboutFeatureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  aboutFeatureText: {
    flex: 1,
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
    lineHeight: 17,
  },
  aboutCloseBtn: {
    width: '100%',
    backgroundColor: '#0F172A',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  aboutCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
