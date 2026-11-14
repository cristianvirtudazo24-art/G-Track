import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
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
  Vibration,
  View,
} from 'react-native';
import { Shadows } from '../constants/theme';
import {
  requestPasswordResetOTP,
  resetPasswordDirect,
  verifyPasswordResetOTP,
} from '../services/auth';
import { storageService } from '../services/StorageService';

interface ForgotPasswordModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (role: 'student' | 'admin', identifier: string) => void;
  initialRole?: 'student' | 'admin';
  initialIdentifier?: string;
}

type ResetStep = 1 | 2 | 3;

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  visible,
  onClose,
  onSuccess,
  initialRole = 'student',
  initialIdentifier = '',
}) => {
  const [step, setStep] = useState<ResetStep>(1);
  const [role, setRole] = useState<'student' | 'admin'>(initialRole);
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [email, setEmail] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const otpInputRef = useRef<any>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync initial role & ID from LoginScreen whenever modal opens
  useEffect(() => {
    if (visible) {
      setRole(initialRole);
      if (initialIdentifier) {
        setIdentifier(initialIdentifier);
      }
    }
  }, [visible, initialRole, initialIdentifier]);

  // 60-second resend countdown timer on Step 2
  useEffect(() => {
    if (step !== 2 || resendTimer <= 0) return;
    const timer = setTimeout(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [step, resendTimer]);

  const resetState = () => {
    setStep(1);
    setRole(initialRole);
    setIdentifier(initialIdentifier);
    setEmail('');
    setOtpInput('');
    setGeneratedOtp(null);
    setResendTimer(0);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setIsSuccess(false);
    setLoading(false);
    setErrorMsg(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  // STEP 1: Verify ID & Email and Send 6-Digit OTP
  const handleSendOtp = async () => {
    setErrorMsg(null);

    if (!identifier.trim()) {
      setErrorMsg(`Please enter your ${role === 'student' ? 'Student ID' : 'Staff ID'}.`);
      return;
    }

    if (!email.trim() || !isValidEmail(email)) {
      setErrorMsg('Please enter a valid registered email address (e.g., name@school.edu.ph).');
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordResetOTP(identifier.trim(), email.trim(), role);
      if (res.success) {
        if (Platform.OS !== 'web') {
          Vibration.vibrate(45);
        }
        setGeneratedOtp(res.demoOtp || null);
        setOtpInput('');
        setResendTimer(60);
        setStep(2);
      } else {
        setErrorMsg(res.message || 'Unable to verify account details. Please check your ID & email.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error sending verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Verify 6-Digit OTP Code
  const handleVerifyOtp = () => {
    setErrorMsg(null);
    const cleaned = otpInput.trim();

    if (cleaned.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit verification code.');
      return;
    }

    const isValid =
      verifyPasswordResetOTP(cleaned) || (generatedOtp !== null && cleaned === generatedOtp);

    if (!isValid) {
      setErrorMsg('Invalid verification code. Please check the 6-digit code and try again.');
      return;
    }

    if (Platform.OS !== 'web') {
      Vibration.vibrate(45);
    }
    setStep(3);
  };

  // STEP 3: Save New Password
  const handleResetPassword = async () => {
    setErrorMsg(null);

    if (!newPassword) {
      setErrorMsg('Please enter your new password.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify.');
      return;
    }

    setLoading(true);
    try {
      const response = await resetPasswordDirect(
        identifier.trim(),
        newPassword,
        role,
        currentPassword.trim() || '12345678'
      );
      if (response.success) {
        if (role === 'student') {
          await storageService.markPasswordConfigured(identifier.trim());
        }
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 60, 40, 80]);
        }
        setIsSuccess(true);
        if (onSuccess) onSuccess(role, identifier.trim());
      } else {
        setErrorMsg(response.message || 'Failed to reset password. Please check your credentials.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error resetting password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const hasMinLength = newPassword.length >= 6;
  const hasAlphaNumeric = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.bentoContainer}>
          {/* Top Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <View style={[styles.iconBadge, isSuccess && styles.iconBadgeSuccess]}>
                <MaterialCommunityIcons
                  name={
                    isSuccess
                      ? 'check-decagram'
                      : step === 1
                        ? 'shield-key-outline'
                        : step === 2
                          ? 'email-check-outline'
                          : 'lock-reset'
                  }
                  size={22}
                  color={isSuccess ? '#059669' : '#4F46E5'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>
                  {isSuccess
                    ? 'Password Reset Complete'
                    : step === 1
                      ? 'Verify Your Account'
                      : step === 2
                        ? 'Enter 6-Digit OTP'
                        : 'Create New Password'}
                </Text>
                <Text style={styles.subtitle}>
                  {isSuccess
                    ? 'You can now sign in with your new password'
                    : step === 1
                      ? 'Step 1 of 3 • Confirm ID & registered email'
                      : step === 2
                        ? `Step 2 of 3 • Code sent to ${email}`
                        : `Step 3 of 3 • Securing ${identifier}`}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton} activeOpacity={0.7}>
              <MaterialCommunityIcons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* 3-Step Visual Stepper Bar */}
          {!isSuccess && (
            <View style={styles.stepperRow}>
              {[
                { num: 1, label: '1. Identity' },
                { num: 2, label: '2. OTP Code' },
                { num: 3, label: '3. New Pass' },
              ].map((item) => {
                const isActive = step === item.num;
                const isDone = step > item.num;
                return (
                  <View
                    key={item.num}
                    style={[
                      styles.stepPill,
                      isActive && styles.stepPillActive,
                      isDone && styles.stepPillDone,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={
                        isDone
                          ? 'check-circle'
                          : isActive
                            ? 'radiobox-marked'
                            : 'radiobox-blank'
                      }
                      size={13}
                      color={isDone ? '#059669' : isActive ? '#4F46E5' : '#94A3B8'}
                    />
                    <Text
                      style={[
                        styles.stepPillText,
                        isActive && styles.stepPillTextActive,
                        isDone && styles.stepPillTextDone,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Error Banner */}
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <MaterialCommunityIcons name="alert-circle" size={18} color="#DC2626" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {isSuccess ? (
              /* SUCCESS STATE */
              <View style={styles.successContainer}>
                <View style={styles.successBadge}>
                  <MaterialCommunityIcons name="check-bold" size={36} color="#FFFFFF" />
                </View>
                <Text style={styles.successTitle}>Password Updated!</Text>
                <Text style={styles.successMessage}>
                  Your password for {role === 'student' ? 'Student ID' : 'Staff ID'}{' '}
                  <Text style={{ fontWeight: '800', color: '#0F172A' }}>{identifier}</Text> has been
                  secured.
                </Text>

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleClose}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryButtonText}>Back to Sign In →</Text>
                </TouchableOpacity>
              </View>
            ) : step === 1 ? (
              /* STEP 1: IDENTIFIER + EMAIL */
              <>
                <View style={styles.roleSelector}>
                  <TouchableOpacity
                    style={[styles.roleButton, role === 'student' && styles.roleButtonActive]}
                    onPress={() => {
                      setRole('student');
                      setErrorMsg(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.roleText, role === 'student' && styles.roleTextActive]}>
                      Student
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleButton, role === 'admin' && styles.roleButtonActive]}
                    onPress={() => {
                      setRole('admin');
                      setErrorMsg(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.roleText, role === 'admin' && styles.roleTextActive]}>
                      Admin
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>
                    {role === 'student' ? 'STUDENT ID' : 'STAFF / ADMIN ID'}
                  </Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons
                      name={
                        role === 'student'
                          ? 'card-account-details-outline'
                          : 'shield-account-outline'
                      }
                      size={20}
                      color="#64748B"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={identifier}
                      onChangeText={(val) => {
                        setIdentifier(val);
                        setErrorMsg(null);
                      }}
                      placeholder={role === 'student' ? 'e.g. 2026-0001' : 'e.g. ADMIN001'}
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="characters"
                      autoCorrect={false}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>REGISTERED EMAIL ADDRESS</Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons
                      name="email-outline"
                      size={20}
                      color="#64748B"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={email}
                      onChangeText={(val) => {
                        setEmail(val);
                        setErrorMsg(null);
                      }}
                      placeholder={
                        role === 'student' ? 'student@gtrack.ph' : 'admin@gtrack.ph'
                      }
                      placeholderTextColor="#94A3B8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryButton, loading && styles.buttonDisabled]}
                  onPress={handleSendOtp}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Send 6-Digit Verification Code →</Text>
                  )}
                </TouchableOpacity>
              </>
            ) : step === 2 ? (
              /* STEP 2: 6-DIGIT OTP VERIFICATION */
              <>
                {generatedOtp && (
                  <TouchableOpacity
                    style={styles.freeOtpBanner}
                    onPress={() => {
                      setOtpInput(generatedOtp);
                      setErrorMsg(null);
                    }}
                    activeOpacity={0.85}
                  >
                    <View style={styles.freeOtpIconWrap}>
                      <MaterialCommunityIcons name="email-fast-outline" size={20} color="#4F46E5" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.freeOtpTitle}>
                        Instant Verification Code:{' '}
                        <Text style={styles.freeOtpCodeHighlight}>{generatedOtp}</Text>
                      </Text>
                      <Text style={styles.freeOtpSub}>
                        Tap here to auto-fill your 6-digit OTP code
                      </Text>
                    </View>
                    <View style={styles.autoFillBadge}>
                      <Text style={styles.autoFillBadgeText}>Auto-Fill</Text>
                    </View>
                  </TouchableOpacity>
                )}

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>6-DIGIT VERIFICATION CODE</Text>
                  <TouchableOpacity
                    style={styles.otpBoxesRow}
                    activeOpacity={0.9}
                    onPress={() => otpInputRef.current?.focus()}
                  >
                    {[0, 1, 2, 3, 4, 5].map((index) => {
                      const char = otpInput[index] || '';
                      const isCurrent = otpInput.length === index;
                      const isFilled = Boolean(char);
                      return (
                        <View
                          key={index}
                          style={[
                            styles.otpDigitBox,
                            isCurrent && styles.otpDigitBoxFocused,
                            isFilled && styles.otpDigitBoxFilled,
                          ]}
                        >
                          <Text style={styles.otpDigitText}>{char || '•'}</Text>
                        </View>
                      );
                    })}
                  </TouchableOpacity>
                  <TextInput
                    ref={otpInputRef}
                    style={styles.hiddenOtpInput}
                    value={otpInput}
                    onChangeText={(val) => {
                      const digitsOnly = val.replace(/[^0-9]/g, '').slice(0, 6);
                      setOtpInput(digitsOnly);
                      setErrorMsg(null);
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                  />
                </View>

                <View style={styles.otpFooterRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setStep(1);
                      setErrorMsg(null);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.backLinkText}>← Change ID / Email</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    disabled={resendTimer > 0 || loading}
                    onPress={handleSendOtp}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.resendLinkText,
                        resendTimer > 0 && styles.resendLinkDisabled,
                      ]}
                    >
                      {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend Code'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleVerifyOtp}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryButtonText}>Verify 6-Digit Code →</Text>
                </TouchableOpacity>
              </>
            ) : (
              /* STEP 3: CREATE NEW PASSWORD */
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>CURRENT / DEFAULT PASSWORD</Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons
                      name="key-outline"
                      size={20}
                      color="#64748B"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={currentPassword}
                      onChangeText={(val) => {
                        setCurrentPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showPassword}
                      placeholder="Enter current password (or leave blank for default)"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>NEW PASSWORD</Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons
                      name="lock-outline"
                      size={20}
                      color="#64748B"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={(val) => {
                        setNewPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showPassword}
                      placeholder="Enter new password (min. 6 chars)"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#64748B"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>CONFIRM NEW PASSWORD</Text>
                  <View style={styles.inputContainer}>
                    <MaterialCommunityIcons
                      name="lock-check-outline"
                      size={20}
                      color="#64748B"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={confirmPassword}
                      onChangeText={(val) => {
                        setConfirmPassword(val);
                        setErrorMsg(null);
                      }}
                      secureTextEntry={!showPassword}
                      placeholder="Re-enter new password"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {/* Live Password Strength & Match Checklist */}
                <View style={styles.checklistCard}>
                  <View style={styles.checklistItemRow}>
                    <MaterialCommunityIcons
                      name={hasMinLength ? 'check-circle' : 'circle-outline'}
                      size={15}
                      color={hasMinLength ? '#059669' : '#94A3B8'}
                    />
                    <Text
                      style={[
                        styles.checklistText,
                        hasMinLength && styles.checklistTextValid,
                      ]}
                    >
                      At least 6 characters long
                    </Text>
                  </View>

                  <View style={styles.checklistItemRow}>
                    <MaterialCommunityIcons
                      name={hasAlphaNumeric ? 'check-circle' : 'circle-outline'}
                      size={15}
                      color={hasAlphaNumeric ? '#059669' : '#94A3B8'}
                    />
                    <Text
                      style={[
                        styles.checklistText,
                        hasAlphaNumeric && styles.checklistTextValid,
                      ]}
                    >
                      Contains letters and numbers (recommended)
                    </Text>
                  </View>

                  <View style={styles.checklistItemRow}>
                    <MaterialCommunityIcons
                      name={passwordsMatch ? 'check-circle' : 'circle-outline'}
                      size={15}
                      color={passwordsMatch ? '#059669' : '#94A3B8'}
                    />
                    <Text
                      style={[
                        styles.checklistText,
                        passwordsMatch && styles.checklistTextValid,
                      ]}
                    >
                      Passwords match
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryButton, loading && styles.buttonDisabled]}
                  onPress={handleResetPassword}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Save New Password</Text>
                  )}
                </TouchableOpacity>
              </>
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
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  bentoContainer: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderTopWidth: 5,
    borderTopColor: '#4F46E5',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxHeight: '90%',
    overflow: 'hidden',
    ...Shadows.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconBadgeSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 8,
  },
  stepPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  stepPillActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  stepPillDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  stepPillTextActive: {
    color: '#4F46E5',
    fontWeight: '800',
  },
  stepPillTextDone: {
    color: '#059669',
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
    fontWeight: '600',
    flex: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 22,
  },
  roleSelector: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    height: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  roleButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 9,
  },
  roleButtonActive: {
    backgroundColor: '#0F172A',
  },
  roleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  roleTextActive: {
    color: '#FFFFFF',
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '700',
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpDigitBox: {
    flex: 1,
    height: 52,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpDigitBoxFocused: {
    borderColor: '#4F46E5',
    backgroundColor: '#EEF2FF',
  },
  otpDigitBoxFilled: {
    borderColor: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  otpDigitText: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
  },
  hiddenOtpInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  freeOtpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  freeOtpIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  freeOtpTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  freeOtpCodeHighlight: {
    fontWeight: '900',
    color: '#4F46E5',
    letterSpacing: 1,
  },
  freeOtpSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 2,
  },
  autoFillBadge: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  autoFillBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  otpFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  backLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  resendLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
  },
  resendLinkDisabled: {
    color: '#94A3B8',
  },
  checklistCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 6,
  },
  checklistItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checklistText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  checklistTextValid: {
    color: '#059669',
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#4F46E5',
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 4,
    ...Shadows.md,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  successBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    ...Shadows.md,
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  successMessage: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
});
