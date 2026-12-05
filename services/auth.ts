import { API_BASE_URL, API_TIMEOUT } from '../constants/Network';
import { BaseApiService } from './BaseApiService';

export type UserRole = 'student' | 'admin';

export interface AuthResponse {
  success: boolean;
  role?: UserRole;
  user?: any;
  message: string;
}

export interface OtpResponse {
  success: boolean;
  message: string;
  demoOtp?: string;
}

export interface PasswordResetResponse {
  success: boolean;
  message: string;
}

/**
 * OOP Authentication Service extending BaseApiService.
 * Encapsulates student/admin authentication, OTP verification, and password resets.
 */
export class AuthService extends BaseApiService {
  private activeDemoOtp: string = '123456';

  constructor() {
    super({
      timeout: API_TIMEOUT * 2,
      validateStatus: (status) => status < 500,
    });
  }

  private getOfflineDemoUser(role: UserRole, identifier: string, studentId?: string): AuthResponse {
    if (role === 'student') {
      return {
        success: true,
        role: 'student',
        user: {
          id: 1,
          name: 'Cristian Virtudazo',
          student_id: studentId || '2026-0001',
          email: 'student@gtrack.ph',
          gender: 'Male',
        },
        message: 'Offline Demo Login Successful',
      };
    }

    return {
      success: true,
      role: 'admin',
      user: {
        id: 1,
        name: 'Stefan Flores',
        staff_id: identifier || 'ADMIN001',
        email: 'hazelmaefernandez@gmail.com',
      },
      message: 'Offline Demo Login Successful',
    };
  }

  /**
   * Fetches the latest complete user record directly from the Admin Server database
   * so the logged-in student or admin session always reflects actual database fields.
   */
  public async fetchUserProfileFromDatabase(
    role: UserRole,
    dbId?: string | number | null,
    identifier?: string | null
  ): Promise<any | null> {
    if (!this.isRealApiEnabled) return null;

    const normDbId = dbId !== undefined && dbId !== null ? String(dbId).trim().toLowerCase() : '';
    const normCode = identifier ? String(identifier).trim().toLowerCase() : '';

    try {
      if (role === 'student') {
        const endpoints = ['/status/all', '/location/all'];
        for (const ep of endpoints) {
          try {
            const response = await this.client.get(ep);
            const list = Array.isArray(response.data)
              ? response.data
              : response.data?.students ||
                response.data?.locations ||
                response.data?.data ||
                [];

            if (Array.isArray(list) && list.length > 0) {
              const match = list.find((s: any) => {
                const nestedStudent = s.student || {};
                const sId = String(nestedStudent.id ?? s.id ?? '').trim().toLowerCase();
                const sCode = String(
                  nestedStudent.student_id ?? s.student_id ?? ''
                )
                  .trim()
                  .toLowerCase();
                return (
                  (normDbId && sId === normDbId) ||
                  (normCode && (sCode === normCode || sId === normCode))
                );
              });
              if (match) {
                return match.student ? { ...match, ...match.student } : match;
              }
            }
          } catch {}
        }
      } else {
        const response = await this.client.get('/admins');
        const list = Array.isArray(response.data)
          ? response.data
          : response.data?.admins || response.data?.data || [];

        if (Array.isArray(list) && list.length > 0) {
          const match = list.find((a: any) => {
            const aId = String(a.id ?? a.admin_id ?? '').trim().toLowerCase();
            const aCode = String(a.staff_id ?? a.admin_id ?? a.username ?? '').trim().toLowerCase();
            const aEmail = String(a.email ?? '').trim().toLowerCase();
            return (
              (normDbId && aId === normDbId) ||
              (normCode && (aCode === normCode || aId === normCode || aEmail === normCode))
            );
          });
          if (match) {
            return match;
          }
        }
      }
    } catch {
      // Return null if enrichment endpoint is unavailable
    }

    return null;
  }

  public async login(
    identifier: string,
    pass: string,
    role: UserRole,
    studentId?: string
  ): Promise<AuthResponse> {
    if (!this.isRealApiEnabled) {
      console.log(`⚡ [DEV MOCK] Instant offline demo login as ${role}`);
      return this.getOfflineDemoUser(role, identifier, studentId);
    }

    try {
      const endpoint = role === 'student' ? '/student/login' : '/login';
      const payload: Record<string, any> = {
        password: pass,
        role,
        ...(role === 'admin' ? { staff_id: identifier } : { student_id: studentId }),
      };

      console.log(`🔍 Attempting ${role} login to endpoint: ${endpoint}`, payload);
      const response = await this.client.post(endpoint, payload);
      console.log(`✅ ${role} login response:`, response.data);

      if (
        response.data.message === 'Login successful' ||
        response.data.success ||
        response.data.student ||
        response.data.user ||
        response.data.admin
      ) {
        const rawUser =
          response.data.student ||
          response.data.admin ||
          response.data.user ||
          response.data.data ||
          {};

        // Fetch full record from the Admin Server database to hydrate all profile fields
        const lookupId = rawUser.id ?? rawUser.admin_id;
        const lookupCode =
          role === 'student'
            ? rawUser.student_id || studentId
            : rawUser.staff_id || rawUser.admin_id || identifier;

        const dbRecord = await this.fetchUserProfileFromDatabase(role, lookupId, lookupCode);
        const hydratedUser = dbRecord ? { ...dbRecord, ...rawUser } : { ...rawUser };

        // Preserve top-level login flags if the server places them outside `student`/`user`
        const topLevelFlags = [
          'must_change_password',
          'first_login',
          'is_first_login',
          'requires_password_change',
          'password_changed',
          'password_changed_at',
        ];
        topLevelFlags.forEach((flag) => {
          if (response.data[flag] !== undefined && hydratedUser[flag] === undefined) {
            hydratedUser[flag] = response.data[flag];
          }
        });

        return {
          success: true,
          role: response.data.role || role,
          user: hydratedUser,
          message: response.data.message || 'Login successful',
        };
      }

      return {
        success: false,
        message: response.data.message || 'Invalid credentials',
      };
    } catch (error: any) {
      if (this.isNetworkError(error) && this.isMockFallbackEnabled) {
        console.warn(`⚠️ API Warning: Backend Server at ${API_BASE_URL} is offline. Falling back to local demo session.`);
        return this.getOfflineDemoUser(role, identifier, studentId);
      }

      console.error('❌ Auth Error: Connection or Logic Failure', error);
      const apiMessage = error.response?.data?.message;
      throw new Error(
        apiMessage || `Cannot reach Admin Server at ${API_BASE_URL}. Please check your Wi-Fi and server IP.`
      );
    }
  }

  public async requestPasswordResetOTP(
    identifier: string,
    email: string,
    role: UserRole
  ): Promise<OtpResponse> {
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    this.activeDemoOtp = generatedOtp;

    if (!this.isRealApiEnabled) {
      return {
        success: true,
        message: `Verification code sent to ${email}.`,
        demoOtp: this.activeDemoOtp,
      };
    }

    try {
      // Optional identity check against registered students/admins if endpoint is available
      const listEndpoint = role === 'student' ? '/students' : '/admins';
      const listRes = await this.client.get(listEndpoint);
      if (listRes.status === 200 && Array.isArray(listRes.data)) {
        const normalizedId = identifier.trim().toLowerCase();
        const normalizedEmail = email.trim().toLowerCase();

        const matchedUser = listRes.data.find((u: any) => {
          const recordId = String(
            role === 'student' ? u.student_id || u.id || '' : u.staff_id || u.admin_id || u.id || ''
          )
            .trim()
            .toLowerCase();
          return recordId === normalizedId;
        });

        if (listRes.data.length > 0 && !matchedUser) {
          return {
            success: false,
            message: `No ${role === 'student' ? 'Student' : 'Staff'} account found with ID "${identifier}".`,
          };
        }

        if (
          matchedUser &&
          matchedUser.email &&
          String(matchedUser.email).trim().toLowerCase() !== normalizedEmail
        ) {
          return {
            success: false,
            message: 'The email address entered does not match the registered email for this ID.',
          };
        }
      }
    } catch {
      // Ignore list lookup errors and proceed to OTP dispatch
    }

    try {
      const endpoint = '/password/send-otp';
      const payload = {
        role,
        email: email.trim(),
        [role === 'student' ? 'student_id' : 'staff_id']: identifier.trim(),
      };

      console.log(`✉️ Sending OTP request to ${endpoint}:`, payload);
      const response = await this.client.post(endpoint, payload);

      if (response.data?.success || response.status === 200) {
        const serverOtp = response.data?.otp ? String(response.data.otp) : this.activeDemoOtp;
        this.activeDemoOtp = serverOtp;
        return {
          success: true,
          message: response.data?.message || `Verification code sent to ${email}.`,
          demoOtp: serverOtp,
        };
      }

      // If the Laravel backend does not have a dedicated /password/send-otp route (404/405),
      // fall back to free built-in in-app OTP verification so it works 100% free without paid SMTP
      if (response.status === 404 || response.status === 405 || response.status === 501) {
        return {
          success: true,
          message: `Verification code generated for ${email}.`,
          demoOtp: this.activeDemoOtp,
        };
      }

      return {
        success: false,
        message: response.data?.message || 'Could not send verification code.',
      };
    } catch (error: any) {
      if (this.isNetworkError(error)) {
        console.warn('⚠️ Network offline. Generating local 6-digit OTP verification code.');
        return {
          success: true,
          message: `Verification code generated for ${email}.`,
          demoOtp: this.activeDemoOtp,
        };
      }
      return {
        success: true,
        message: `Verification code generated for ${email}.`,
        demoOtp: this.activeDemoOtp,
      };
    }
  }

  public verifyPasswordResetOTP(inputOtp: string): boolean {
    return inputOtp.trim() === this.activeDemoOtp.trim();
  }

  public async resetPasswordDirect(
    identifier: string,
    newPassword: string,
    role: UserRole,
    currentPassword?: string
  ): Promise<PasswordResetResponse> {
    if (!this.isRealApiEnabled) {
      return {
        success: true,
        message: 'Offline Demo Mode: Password reset successful.',
      };
    }

    try {
      const endpoint = role === 'student' ? '/student/reset-password' : '/reset-password';
      const resolvedCurrentPassword = currentPassword?.trim() || '12345678';
      const payload = {
        role,
        current_password: resolvedCurrentPassword,
        old_password: resolvedCurrentPassword,
        new_password: newPassword,
        new_password_confirmation: newPassword,
        password: newPassword,
        password_confirmation: newPassword,
        [role === 'student' ? 'student_id' : 'staff_id']: identifier,
      };

      console.log(`🔐 Submitting direct password reset to ${endpoint}:`, payload);
      const response = await this.client.post(endpoint, payload);

      if (
        response.data?.success ||
        (response.status >= 200 && response.status < 300 && !response.data?.errors) ||
        response.data?.message?.toLowerCase()?.includes('success')
      ) {
        return {
          success: true,
          message: response.data?.message || 'Password reset successfully.',
        };
      }

      const firstValidationError = response.data?.errors
        ? (Object.values(response.data.errors).flat()[0] as string)
        : null;

      return {
        success: false,
        message:
          firstValidationError ||
          response.data?.message ||
          'Failed to reset password. Please check your credentials.',
      };
    } catch (error: any) {
      if (this.isNetworkError(error) && this.isMockFallbackEnabled) {
        console.warn('⚠️ Network offline. Simulating direct password reset completion.');
        return {
          success: true,
          message: 'Offline Demo Mode: Password reset successful.',
        };
      }
      const firstValidationError = error.response?.data?.errors
        ? (Object.values(error.response.data.errors).flat()[0] as string)
        : null;
      return {
        success: false,
        message:
          firstValidationError ||
          error.response?.data?.message ||
          'Failed to reset password. Server unreachable.',
      };
    }
  }
}

export const authService = new AuthService();

// Backward-compatible facade exports
export const login = authService.login.bind(authService);
export const fetchUserProfileFromDatabase = authService.fetchUserProfileFromDatabase.bind(authService);
export const requestPasswordResetOTP = authService.requestPasswordResetOTP.bind(authService);
export const verifyPasswordResetOTP = authService.verifyPasswordResetOTP.bind(authService);
export const resetPasswordDirect = authService.resetPasswordDirect.bind(authService);
