import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, ActivityIndicator, Dimensions, Image, ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Colors, Shadows, Spacing, Typography } from '../../constants/theme';
import { useLocation } from '../../hooks/useLocation';
import { login } from '../../services/auth';
import { TermsModal } from '../../components/TermsModal';
import { ForgotPasswordModal } from '../../components/ForgotPasswordModal';
import { FirstTimePasswordModal } from '../../components/FirstTimePasswordModal';

const { width } = Dimensions.get('window');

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
      setErrorMessage(`Please enter your ${isStudent ? 'Student ID' : 'Staff ID'} and Password.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const response: any = await login(
        isStudent ? "" : adminId, 
        password, 
        role, 
        isStudent ? studentId : undefined
      );

      if (response.success) {
        console.log("✅ Login Success!");

        await AsyncStorage.setItem('userRole', role);
        if (isStudent && response.user) {
          const dbId = String(response.user.id);
          const currentStudentId = String(studentId || response.user.student_id).trim();

          await AsyncStorage.setItem('userDbId', dbId);
          await AsyncStorage.setItem('studentId', currentStudentId);
          await AsyncStorage.setItem('studentProfile', JSON.stringify(response.user));
          if (response.user.email) await AsyncStorage.setItem('studentEmail', response.user.email);
          if (response.user.name) await AsyncStorage.setItem('studentName', response.user.name);
          if (response.user.gender) await AsyncStorage.setItem('studentGender', response.user.gender);

          await startContinuousSharing(dbId);

          // Check if this student needs to change their initial password:
          // 1. From backend server flags (must_change_password, first_login, etc.)
          // 2. From local account state: student_pwd_configured_${currentStudentId}
          const pwdConfiguredKey = `student_pwd_configured_${currentStudentId}`;
          const isConfigured = await AsyncStorage.getItem(pwdConfiguredKey);

          const serverForcesChange = Boolean(
            response.user.must_change_password === true ||
            response.user.first_login === true ||
            response.user.is_first_login === true ||
            response.user.password_changed === false ||
            response.user.status === 'must_change_password'
          );

          if (serverForcesChange || isConfigured !== 'true') {
            console.log(`🔒 First-time login for student ${currentStudentId}: prompt password change.`);
            setPendingStudentSession({
              dbId,
              studentId: currentStudentId,
              name: response.user.name || 'Student',
            });
            setShowFirstTimePassword(true);
            return; // Hold here; do not navigate until password is updated!
          }
        }

        // Store admin dbId for message alignment tracking
        if (role === 'admin' && response.user) {
          const adminDbId = String(response.user.id || response.user.staff_id || adminId);
          console.log('👨‍💼 Storing admin dbId:', adminDbId);
          await AsyncStorage.setItem('userDbId', adminDbId);
          if (response.user.email) await AsyncStorage.setItem('studentEmail', response.user.email);
          if (response.user.name) await AsyncStorage.setItem('studentName', response.user.name);
        }

        if (role === 'admin') {
          router.replace('/tabs/(adminTabs)/dashboard');
        } else {
          router.replace('/tabs/home');
        }
      } else {
        setFieldErrors({ identifier: true, password: true });
        setErrorMessage(response.message || "Invalid credentials. Please check your ID and Password.");
      }
    } catch (error: any) {
      setFieldErrors({ identifier: true, password: true });
      setErrorMessage(error.message || "Invalid credentials. Please check your ID and Password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFirstTimePasswordSuccess = async () => {
    if (pendingStudentSession) {
      const pwdConfiguredKey = `student_pwd_configured_${pendingStudentSession.studentId}`;
      await AsyncStorage.setItem(pwdConfiguredKey, 'true');
    }
    setShowFirstTimePassword(false);
    setPendingStudentSession(null);
    router.replace('/tabs/home');
  };

  const handleQuickLogin = async (quickRole: 'student' | 'admin') => {
    try {
      setIsSubmitting(true);
      clearErrors();
      await AsyncStorage.setItem('userRole', quickRole);

      if (quickRole === 'student') {
        const mockStudent = {
          id: 1,
          name: "Cristian Virtudazo",
          student_id: "2026-0001",
          email: "student@gtrack.ph",
          gender: "Male"
        };
        await AsyncStorage.setItem('userDbId', '1');
        await AsyncStorage.setItem('studentId', '2026-0001');
        await AsyncStorage.setItem('studentProfile', JSON.stringify(mockStudent));
        await AsyncStorage.setItem('studentEmail', mockStudent.email);
        await AsyncStorage.setItem('studentName', mockStudent.name);
        await AsyncStorage.setItem('studentGender', mockStudent.gender);

        try {
          await startContinuousSharing('1');
        } catch (locErr) {
          console.warn('Continuous sharing skipped in dev bypass:', locErr);
        }

        // For dev quick login bypass, mark as configured so dev testing enters directly
        await AsyncStorage.setItem('student_pwd_configured_2026-0001', 'true');
        router.replace('/tabs/home');
      } else {
        const mockAdmin = {
          id: 1,
          name: "Stefan Flores",
          staff_id: "ADMIN001",
          email: "hazelmaefernandez@gmail.com"
        };
        await AsyncStorage.setItem('userDbId', '1');
        await AsyncStorage.setItem('studentEmail', mockAdmin.email);
        await AsyncStorage.setItem('studentName', mockAdmin.name);
        router.replace('/tabs/(adminTabs)/dashboard');
      }
    } catch (e) {
      console.error('Quick login error:', e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStudent = role === 'student';

  return (
    <ImageBackground
      source={require('../../assets/images/login_bg.png')}
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Logo and Header */}
          <View style={styles.header}>
            <View style={styles.logoWrapper}>
              <Image
                source={require('../../assets/images/logo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Form Container */}
          <View style={styles.formContainer}>
            <Text style={styles.welcomeText}>Welcome to G!Track</Text>
            <Text style={styles.welcomeSubtitle}>
              Sign in to manage your campus safety and telemetry
            </Text>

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
                <MaterialCommunityIcons name="alert-circle" size={20} color="#DC2626" style={styles.errorBannerIcon} />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            )}

            {/* Dynamic ID Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, fieldErrors.identifier && styles.labelError]}>
                {isStudent ? 'Student ID' : 'Staff ID'}
              </Text>
              <View style={[styles.inputContainer, fieldErrors.identifier && styles.inputContainerError]}>
                <MaterialCommunityIcons 
                  name={isStudent ? 'card-account-details-outline' : 'shield-account-outline'} 
                  size={20} 
                  color={fieldErrors.identifier ? '#EF4444' : '#9CA3AF'} 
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
                  placeholder={isStudent ? 'e.g. 2026-0001' : 'e.g. ADMIN001'}
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </View>
              {fieldErrors.identifier && (
                <Text style={styles.fieldErrorText}>
                  {isStudent ? (studentId.trim() ? 'Invalid Student ID' : 'Student ID is required') : (adminId.trim() ? 'Invalid Staff ID' : 'Staff ID is required')}
                </Text>
              )}
            </View>

            {/* Password Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, fieldErrors.password && styles.labelError]}>Password</Text>
              <View style={[styles.inputContainer, fieldErrors.password && styles.inputContainerError]}>
                <MaterialCommunityIcons 
                  name="lock-outline" 
                  size={20} 
                  color={fieldErrors.password ? '#EF4444' : '#9CA3AF'} 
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
                  placeholder="Enter your password"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={fieldErrors.password ? '#EF4444' : '#9CA3AF'}
                  />
                </TouchableOpacity>
              </View>
              {fieldErrors.password && (
                <Text style={styles.fieldErrorText}>
                  {password.trim() ? 'Invalid Password' : 'Password is required'}
                </Text>
              )}
            </View>

            {/* Login Button */}
            <TouchableOpacity
              style={[styles.button, isSubmitting && styles.buttonDisabled]}
              onPress={handleSignIn}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Login</Text>
              )}
            </TouchableOpacity>

            {/* Quick Demo Login (Offline Dev Mode) */}
            <View style={styles.devQuickLoginContainer}>
              <View style={styles.devDivider}>
                <View style={styles.devLine} />
                <Text style={styles.devDividerText}>DEVELOPER QUICK BYPASS</Text>
                <View style={styles.devLine} />
              </View>
              <View style={styles.devButtonsRow}>
                <TouchableOpacity 
                  style={[styles.devButton, styles.devButtonStudent]} 
                  onPress={() => handleQuickLogin('student')}
                  activeOpacity={0.75}
                >
                  <MaterialCommunityIcons name="account-arrow-right" size={16} color="#1E2F97" />
                  <Text style={styles.devButtonTextStudent}>Demo Student</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.devButton, styles.devButtonAdmin]} 
                  onPress={() => handleQuickLogin('admin')}
                  activeOpacity={0.75}
                >
                  <MaterialCommunityIcons name="shield-account" size={16} color="#059669" />
                  <Text style={styles.devButtonTextAdmin}>Demo Admin</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Forgot Password Link */}
            <TouchableOpacity
              style={styles.forgotButton}
              onPress={() => setShowForgotPassword(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </TouchableOpacity>

            {/* Privacy & Terms Note */}
            <TouchableOpacity 
              style={styles.termsNoticeButton} 
              onPress={() => setShowTerms(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.termsNoticeText}>
                By signing in, you agree to our{' '}
                <Text style={styles.termsLinkText}>Terms & Conditions</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <TermsModal
        visible={showTerms}
        onClose={() => setShowTerms(false)}
      />

      <ForgotPasswordModal
        visible={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />

      {/* Mandatory First-Time Student Password Change Modal */}
      <FirstTimePasswordModal
        visible={showFirstTimePassword}
        studentId={pendingStudentSession?.studentId || ''}
        studentName={pendingStudentSession?.name}
        onSuccess={handleFirstTimePasswordSuccess}
      />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  container: {
    flex: 1,
    backgroundColor: 'rgba(234, 244, 255, 0.85)',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoWrapper: {
    width: Math.min(width * 0.28, 110),
    height: Math.min(width * 0.28, 110),
    borderRadius: 28,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  formContainer: {
    width: '100%',
    paddingHorizontal: 8,
  },
  welcomeText: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1E2F97',
    textAlign: 'center',
    marginBottom: 6,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 18,
  },
  roleSelector: {
    flexDirection: 'row',
    backgroundColor: '#E5EDF9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 24,
    height: 50,
  },
  roleButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  roleButtonActive: {
    backgroundColor: '#1E2F97',
    ...Shadows.sm,
  },
  roleButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B7280',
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
    paddingVertical: 12,
    marginBottom: 20,
  },
  errorBannerIcon: {
    marginRight: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#991B1B',
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E2F97',
    marginBottom: 8,
  },
  labelError: {
    color: '#DC2626',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    height: 56,
    paddingHorizontal: 16,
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
    marginTop: 6,
    marginLeft: 4,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '500',
  },
  eyeIcon: {
    paddingLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  button: {
    backgroundColor: '#1E2F97',
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    elevation: 4,
    shadowColor: '#1E2F97',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  forgotButton: {
    alignItems: 'center',
    marginTop: 16,
  },
  forgotText: {
    color: '#1E2F97',
    fontSize: 14,
    fontWeight: '700',
  },
  termsNoticeButton: {
    alignItems: 'center',
    marginTop: 20,
    paddingHorizontal: 12,
  },
  termsNoticeText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
  termsLinkText: {
    color: '#1E2F97',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  devQuickLoginContainer: {
    width: '100%',
    marginTop: 18,
    marginBottom: 4,
  },
  devDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  devLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  devDividerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginHorizontal: 10,
  },
  devButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  devButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 6,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  devButtonStudent: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  devButtonAdmin: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  devButtonTextStudent: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E2F97',
  },
  devButtonTextAdmin: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
});
