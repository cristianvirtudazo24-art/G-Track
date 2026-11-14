import { useEffect, useState } from 'react';
import { USE_REAL_API } from '../constants/Network';
import { fetchUserProfileFromDatabase } from '../services/auth';
import { storageService } from '../services/StorageService';
import { UserSession } from '../types/index';

export { UserSession };

export const useUser = () => {
  const [session, setSession] = useState<UserSession>({
    role: null,
    studentId: null,
    dbId: null,
    email: null,
    name: null,
    gender: null,
    profile: null,
  });
  const [loading, setLoading] = useState(true);

  const loadSession = async () => {
    try {
      const currentSession = await storageService.getSession();
      setSession(currentSession);

      // When connected to the Admin Server, refresh the logged-in user's profile from the database
      if (USE_REAL_API && currentSession.role && (currentSession.dbId || currentSession.studentId)) {
        const liveProfile = await fetchUserProfileFromDatabase(
          currentSession.role,
          currentSession.dbId,
          currentSession.studentId
        );
        if (liveProfile) {
          const mergedProfile = { ...(currentSession.profile || {}), ...liveProfile };
          if (currentSession.role === 'student') {
            await storageService.saveStudentSession(mergedProfile, currentSession.studentId || undefined);
          } else {
            await storageService.saveAdminSession(mergedProfile, currentSession.studentId || undefined);
          }
          const refreshedSession = await storageService.getSession();
          setSession(refreshedSession);
        }
      }
    } catch (error) {
      console.error('Failed to load session:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const clearSession = async () => {
    await storageService.clearSession();
    setSession({
      role: null,
      studentId: null,
      dbId: null,
      email: null,
      name: null,
      gender: null,
      profile: null,
    });
  };

  return { session, loading, reloadSession: loadSession, clearSession };
};
