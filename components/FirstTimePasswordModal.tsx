import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Shadows } from '../constants/theme';
import { resetPasswordDirect } from '../services/auth';

interface FirstTimePasswordModalProps {
  visible: boolean;
  studentId: string;
  studentName?: string;
  currentPassword?: string;
  onSuccess: () => void;
}

export const FirstTimePasswordModal: React.FC<FirstTimePasswordModalProps> = ({
  visible,
  studentId,
  studentName,
  currentPassword,
  onSuccess,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSavePassword = async () => {
    setErrorMsg(null);

    const trimmedNew = newPassword.trim();
    const trimmedConfirm = confirmPassword.trim();

    if (!trimmedNew) {
      setErrorMsg('Please enter your new password.');
      return;
    }

    if (trimmedNew.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (trimmedNew !== trimmedConfirm) {
      setErrorMsg('Passwords do not match. Please re-enter to confirm.');
      return;
    }

    setLoading(true);
    try {
      const response = await resetPasswordDirect(
        studentId.trim(),
        trimmedNew,
        'student',
        currentPassword
      );
      if (response.success) {
        setIsSuccess(true);
        setTimeout(() => {
          onSuccess();
        }, 1200);
      } else {
        setErrorMsg(response.message || 'Failed to update password. Please try again.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error updating password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {}}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          {/* Prototype Header with Amber Top Accent */}
          <View style={styles.header}>
            <View style={[styles.iconBadge, isSuccess && styles.iconBadgeSuccess]}>
              <MaterialCommunityIcons
                name={isSuccess ? 'shield-check' : 'lock-outline'}
                size={22}
                color={isSuccess ? '#10B981' : '#B45309'}
              />
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={styles.title}>
                {isSuccess ? 'Password Secured!' : 'Update Default Password'}
              </Text>
              <Text style={styles.subtitle}>
                {isSuccess
                  ? 'Account successfully updated'
                  : 'Required on first student login'}
              </Text>
            </View>
          </View>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#DC2626" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {!isSuccess ? (
              <>
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeText}>
                    Your account ({studentName || studentId}) was created by an administrator.
                    Please set a personal password to continue.
                  </Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>New Password</Text>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={(val) => {
                        setNewPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showNewPassword}
                      placeholder="New Password: ••••••••••"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword(!showNewPassword)}
                      activeOpacity={0.7}
                      style={styles.eyeBtn}
                    >
                      <MaterialCommunityIcons
                        name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color="#64748B"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Confirm Password</Text>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.input}
                      value={confirmPassword}
                      onChangeText={(val) => {
                        setConfirmPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showConfirmPassword}
                      placeholder="Confirm: ••••••••••"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      activeOpacity={0.7}
                      style={styles.eyeBtn}
                    >
                      <MaterialCommunityIcons
                        name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color="#64748B"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.checklistRow}>
                  <Text style={styles.checklistItem}>✓ 6+ characters</Text>
                  <Text style={styles.checklistItem}>✓ Differs from temporary</Text>
                </View>

                <TouchableOpacity
                  style={[styles.actionButton, loading && styles.actionButtonDisabled]}
                  onPress={handleSavePassword}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.actionButtonText}>
                      Save & Continue to Student Home
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.successContainer}>
                <View style={styles.successIconWrapper}>
                  <MaterialCommunityIcons name="check-decagram" size={60} color="#10B981" />
                </View>
                <Text style={styles.successTitle}>Password Updated!</Text>
                <Text style={styles.successDesc}>
                  Your new password has been set. Redirecting to Student Safety Hub...
                </Text>
                <ActivityIndicator size="small" color="#4F46E5" style={{ marginTop: 14 }} />
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderTopWidth: 5,
    borderTopColor: '#F59E0B',
    overflow: 'hidden',
    ...Shadows.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconBadgeSuccess: {
    backgroundColor: '#DCFCE7',
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  noticeBox: {
    backgroundColor: '#FFFBEB',
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  noticeText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    fontWeight: '500',
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
  },
  eyeBtn: {
    padding: 6,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 2,
    marginBottom: 14,
  },
  checklistItem: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  actionButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  successIconWrapper: {
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  successDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
