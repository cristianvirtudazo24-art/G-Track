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
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Shadows } from '../constants/theme';
import { resetPasswordDirect } from '../services/auth';

interface FirstTimePasswordModalProps {
  visible: boolean;
  studentId: string;
  studentName?: string;
  onSuccess: () => void;
}

export const FirstTimePasswordModal: React.FC<FirstTimePasswordModalProps> = ({
  visible,
  studentId,
  studentName,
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
      const response = await resetPasswordDirect(studentId.trim(), trimmedNew, 'student');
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
      // Modal is unskippable for first-time security compliance
      onRequestClose={() => {}}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.iconBadge, isSuccess && styles.iconBadgeSuccess]}>
              <MaterialCommunityIcons
                name={isSuccess ? "shield-check" : "shield-key"}
                size={28}
                color={isSuccess ? "#10B981" : "#1E2F97"}
              />
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={styles.title}>
                {isSuccess ? 'Password Secured!' : 'Set Your New Password'}
              </Text>
              <Text style={styles.subtitle}>
                {isSuccess ? 'Account successfully updated' : 'Mandatory First-Time Login Security'}
              </Text>
            </View>
          </View>

          {/* Error Banner */}
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#DC2626" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {!isSuccess ? (
              <>
                {/* Security Announcement Notice */}
                <View style={styles.noticeBox}>
                  <MaterialCommunityIcons name="information-outline" size={20} color="#1E2F97" style={styles.noticeIcon} />
                  <Text style={styles.noticeText}>
                    Welcome, <Text style={styles.boldText}>{studentName || 'Student'}</Text>! Your account was registered with temporary credentials. For your safety, you must set a new personal password before accessing G!Track.
                  </Text>
                </View>

                {/* Account Identifier Tag */}
                <View style={styles.accountTagRow}>
                  <Text style={styles.accountTagLabel}>ACCOUNT ID</Text>
                  <View style={styles.accountTag}>
                    <MaterialCommunityIcons name="card-account-details-outline" size={14} color="#1E2F97" />
                    <Text style={styles.accountTagText}>{studentId}</Text>
                  </View>
                </View>

                {/* New Password Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>New Password</Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons name="lock-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={(val) => {
                        setNewPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showNewPassword}
                      placeholder="Minimum 6 characters"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword(!showNewPassword)}
                      activeOpacity={0.7}
                      style={styles.eyeBtn}
                    >
                      <MaterialCommunityIcons
                        name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#9CA3AF"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirm Password Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Confirm New Password</Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons name="lock-check-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={confirmPassword}
                      onChangeText={(val) => {
                        setConfirmPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showConfirmPassword}
                      placeholder="Re-enter new password"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      activeOpacity={0.7}
                      style={styles.eyeBtn}
                    >
                      <MaterialCommunityIcons
                        name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#9CA3AF"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={[styles.actionButton, loading && styles.actionButtonDisabled]}
                  onPress={handleSavePassword}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Text style={styles.actionButtonText}>Save Password & Continue</Text>
                      <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" style={{ marginLeft: 6 }} />
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              /* Success Confirmation */
              <View style={styles.successContainer}>
                <View style={styles.successIconWrapper}>
                  <MaterialCommunityIcons name="check-decagram" size={64} color="#10B981" />
                </View>
                <Text style={styles.successTitle}>Password Updated!</Text>
                <Text style={styles.successDesc}>
                  Your new password has been set. Redirecting to your dashboard...
                </Text>
                <ActivityIndicator size="small" color="#1E2F97" style={{ marginTop: 16 }} />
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
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FAFAFC',
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  iconBadgeSuccess: {
    backgroundColor: '#DCFCE7',
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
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
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  body: {
    padding: 20,
  },
  noticeBox: {
    flexDirection: 'row',
    backgroundColor: '#EEF2FF',
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  noticeIcon: {
    marginRight: 10,
    marginTop: 2,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    color: '#1E2F97',
    lineHeight: 18,
  },
  boldText: {
    fontWeight: '700',
  },
  accountTagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  accountTagLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  accountTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 6,
  },
  accountTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E2F97',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
  },
  eyeBtn: {
    padding: 6,
  },
  actionButton: {
    flexDirection: 'row',
    backgroundColor: '#1E2F97',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    ...Shadows.md,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  successIconWrapper: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#10B981',
    marginBottom: 8,
  },
  successDesc: {
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },
});
