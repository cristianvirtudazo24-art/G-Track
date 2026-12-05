import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { FirstTimePasswordModal } from '../../components/FirstTimePasswordModal';
import { ForgotPasswordModal } from '../../components/ForgotPasswordModal';
import { TermsModal } from '../../components/TermsModal';
import { Shadows } from '../../constants/theme';
import { useLocation } from '../../hooks/useLocation';
import { login } from '../../services/auth';
import { storageService } from '../../services/StorageService';

export default function LoginScreen() {
  const router = useRouter();
  const { startContinuousSharing } = useLocation();

  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [studentId, setStudentId] = useState('');
  const [role, setRole] = useState<'student' | 'admin'>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showFirstTimePassword, setShowFirstTimePassword] = useState(false);
  const [pendingStudentSession, setPendingStudentSession] = useState<{
    dbId: string;
    studentId: string;
    name?: string;
  } | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ identifier: boolean; password: boolean }>({
    identifier: false,
    password: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearErrors = () => {
    setErrorMessage(null);
    setFieldErrors({ identifier: false, password: false });
  };

  const handleRoleChange = (newRole: 'student' | 'admin') => {
    setRole(newRole);
    clearErrors();
  };

  const handleSignIn = async () => {
    clearErrors();
    const isStudent = role === 'student';
    const identifier = isStudent ? studentId : adminId;

    const hasIdError = !identifier.trim();
    const hasPassError = !password.trim();

    if (hasIdError || hasPassError) {
      setFieldErrors({
        identifier: hasIdError,
        password: hasPassError,
      });
      setErrorMessage(
        `Please enter your ${isStudent ? 'Student ID' : 'Staff ID'} and Password.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response: any = await login(
        isStudent ? '' : adminId,
        password,
        role,
        isStudent ? studentId : undefined
      );

      if (response.success) {
        if (isStudent && response.user) {
          const { dbId, studentId: currentStudentId } =
            await storageService.saveStudentSession(response.user, studentId);

          try {
            await startContinuousSharing(dbId);
          } catch {}

          const isTruthyFlag = (val: any) =>
            val === true || val === 1 || val === '1' || String(val).toLowerCase() === 'true';
          const isFalsyFlag = (val: any) =>
            val === false || val === 0 || val === '0' || String(val).toLowerCase() === 'false';

          const isConfigured = await storageService.isPasswordConfigured(currentStudentId);
          const serverForcesChange = Boolean(
            isTruthyFlag(response.user.must_change_password) ||
              isTruthyFlag(response.user.first_login) ||
              isTruthyFlag(response.user.is_first_login) ||
              isTruthyFlag(response.user.requires_password_change) ||
              (response.user.password_changed !== undefined &&
                isFalsyFlag(response.user.password_changed)) ||
              ('password_changed_at' in response.user &&
                response.user.password_changed_at === null) ||
              response.user.status === 'must_change_password'
          );

          // If the server explicitly confirms the password was already changed (and not forced), sync local cache
          const serverConfirmedConfigured = Boolean(
            !serverForcesChange &&
              (isFalsyFlag(response.user.must_change_password) ||
                isFalsyFlag(response.user.first_login) ||
                isFalsyFlag(response.user.is_first_login) ||
                isTruthyFlag(response.user.password_changed) ||
                Boolean(response.user.password_changed_at))
          );

          if (serverForcesChange || (!isConfigured && !serverConfirmedConfigured)) {
            const resolvedStudentName =
              response.user.name ||
              response.user.full_name ||
              response.user.student_name ||
              [response.user.first_name, response.user.last_name].filter(Boolean).join(' ') ||
              currentStudentId;
            setPendingStudentSession({
              dbId,
              studentId: currentStudentId,
              name: resolvedStudentName,
            });
            setShowFirstTimePassword(true);
            return;
          }
        }

        if (role === 'admin' && response.user) {
          await storageService.saveAdminSession(response.user, adminId);
        }

        if (role === 'admin') {
          router.replace('/tabs/(adminTabs)/dashboard');
        } else {
          router.replace('/tabs/home');
        }
      } else {
        setFieldErrors({ identifier: true, password: true });
        setErrorMessage(
          response.message || 'Invalid credentials. Please check your ID and Password.'
        );
      }
    } catch (error: any) {
      setFieldErrors({ identifier: true, password: true });
      setErrorMessage(
        error.message || 'Invalid credentials. Please check your ID and Password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFirstTimePasswordSuccess = async () => {
    if (pendingStudentSession) {
      await storageService.markPasswordConfigured(pendingStudentSession.studentId);
    }
    setShowFirstTimePassword(false);
    setPendingStudentSession(null);
    router.replace('/tabs/home');
  };

  const isStudent = role === 'student';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.outer}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Prototype Top Neo Glass Campus Safety Banner */}
        <View style={styles.heroBanner}>
          <View style={styles.heroTopRow}>
            <View style={styles.campusBadge}>
              <Text style={styles.campusBadgeText}>CAMPUS SAFETY</Text>
            </View>
            <Text style={styles.versionText}>v2.0</Text>
          </View>

          <View style={styles.heroBrandRow}>
            <View style={styles.logoSmallWrap}>
              <Image
                source={require('../../assets/images/logo.png')}
                style={styles.logoSmall}
                resizeMode="contain"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>G!Track Mobile</Text>
              <Text style={styles.heroSubtitle}>
                Real-time student protection & dispatch
              </Text>
            </View>
          </View>
        </View>

        {/* 2. Prototype White Bento Login Card */}
        <View style={styles.bentoCard}>
          {/* Role Selector Tabs */}
          <View style={styles.roleSelector}>
            <TouchableOpacity
              style={[styles.roleButton, isStudent && styles.roleButtonActive]}
              onPress={() => handleRoleChange('student')}
              activeOpacity={0.8}
            >
              <Text style={[styles.roleButtonText, isStudent && styles.roleButtonTextActive]}>
                Student
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleButton, !isStudent && styles.roleButtonActive]}
              onPress={() => handleRoleChange('admin')}
              activeOpacity={0.8}
            >
              <Text style={[styles.roleButtonText, !isStudent && styles.roleButtonTextActive]}>
                Admin
              </Text>
            </TouchableOpacity>
          </View>

          {/* Error Banner */}
          {errorMessage && (
            <View style={styles.errorBanner}>
              <MaterialCommunityIcons
                name="alert-circle"
                size={18}
                color="#DC2626"
                style={styles.errorBannerIcon}
              />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          )}

          {/* Student or Admin ID Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.label, fieldErrors.identifier && styles.labelError]}>
              {isStudent ? 'STUDENT ID' : 'STAFF / ADMIN ID'}
            </Text>
            <View
              style={[
                styles.inputContainer,
                fieldErrors.identifier && styles.inputContainerError,
              ]}
            >
              <MaterialCommunityIcons
                name={isStudent ? 'card-account-details-outline' : 'shield-account-outline'}
                size={20}
                color={fieldErrors.identifier ? '#EF4444' : '#64748B'}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                value={isStudent ? studentId : adminId}
                onChangeText={(val) => {
                  if (isStudent) setStudentId(val);
                  else setAdminId(val);
                  if (errorMessage || fieldErrors.identifier) clearErrors();
                }}
                placeholder={isStudent ? '2026-0001' : 'ADMIN001'}
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>
            {fieldErrors.identifier && (
              <Text style={styles.fieldErrorText}>
                {isStudent
                  ? studentId.trim()
                    ? 'Invalid Student ID'
                    : 'Student ID is required'
                  : adminId.trim()
                  ? 'Invalid Staff ID'
                  : 'Staff ID is required'}
              </Text>
            )}
          </View>

          {/* Password Input with Inline Forgot? Link */}
          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, fieldErrors.password && styles.labelError]}>
                PASSWORD
              </Text>
              <TouchableOpacity
                onPress={() => setShowForgotPassword(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.forgotInlineText}>Forgot?</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.inputContainer,
                fieldErrors.password && styles.inputContainerError,
              ]}
            >
              <MaterialCommunityIcons
                name="lock-outline"
                size={20}
                color={fieldErrors.password ? '#EF4444' : '#64748B'}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  if (errorMessage || fieldErrors.password) clearErrors();
                }}
                secureTextEntry={!showPassword}
                placeholder="••••••••••"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={styles.showToggleBtn}
                onPress={() => setShowPassword(!showPassword)}
                activeOpacity={0.7}
              >
                <Text style={styles.showToggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>
            {fieldErrors.password && (
              <Text style={styles.fieldErrorText}>
                {password.trim() ? 'Invalid Password' : 'Password is required'}
              </Text>
            )}
          </View>

          {/* Sign In to Account Button */}
          <TouchableOpacity
            style={[styles.button, isSubmitting && styles.buttonDisabled]}
            onPress={handleSignIn}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Sign In to Account →</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* 3. Terms & Privacy Footer */}
        <TouchableOpacity
          style={styles.termsNoticeButton}
          onPress={() => setShowTerms(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.termsNoticeText}>
            By continuing, you agree to the{' '}
            <Text style={styles.termsLinkText}>Terms & Privacy Policy</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />

      <ForgotPasswordModal
        visible={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
        initialRole={role}
        initialIdentifier={isStudent ? studentId : adminId}
        onSuccess={(resetRole, resetId) => {
          setRole(resetRole);
          if (resetRole === 'student') {
            setStudentId(resetId);
          } else {
            setAdminId(resetId);
          }
          setPassword('');
          clearErrors();
        }}
      />

      <FirstTimePasswordModal
        visible={showFirstTimePassword}
        studentId={pendingStudentSession?.studentId || ''}
        studentName={pendingStudentSession?.name}
        currentPassword={password}
        onSuccess={handleFirstTimePasswordSuccess}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 48,
    paddingBottom: 36,
    justifyContent: 'center',
  },
  heroBanner: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    ...Shadows.lg,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  campusBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  campusBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  versionText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 12,
    fontWeight: '700',
  },
  heroBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logoSmallWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 6,
  },
  logoSmall: {
    width: '100%',
    height: '100%',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  bentoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.md,
  },
  roleSelector: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
    height: 46,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  roleButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  roleButtonActive: {
    backgroundColor: '#0F172A',
    ...Shadows.sm,
  },
  roleButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  roleButtonTextActive: {
    color: '#FFFFFF',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerIcon: {
    marginRight: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  inputGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  labelError: {
    color: '#DC2626',
  },
  forgotInlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    height: 50,
    paddingHorizontal: 14,
  },
  inputContainerError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
  },
  fieldErrorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 5,
    marginLeft: 4,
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
  showToggleBtn: {
    paddingLeft: 10,
    paddingVertical: 4,
  },
  showToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  button: {
    backgroundColor: '#4F46E5',
    height: 50,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  termsNoticeButton: {
    alignItems: 'center',
    marginTop: 18,
    paddingHorizontal: 12,
  },
  termsNoticeText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  termsLinkText: {
    color: '#0F172A',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
