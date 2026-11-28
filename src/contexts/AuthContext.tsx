import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../integrations/firebase/client';
import { apiRequest } from '../services/apiClient';
import {
  deleteFirestoreUserDocs,
  ensureFirestoreUserProfile,
  updateFirestoreUserProfile,
} from '../services/firestoreService';
import { UserProfileRecord } from '../types/edna';

interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  institution?: string;
  researchField?: string;
  country?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfileRecord | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithEmail: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateResearcherProfile: (updates: {
    fullName: string;
    institution?: string;
    researchField?: string;
    country?: string;
  }) => Promise<void>;
  changeUserPassword: (newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method). You can use Google Sign-In immediately or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email address already exists.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email address or password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google Sign-In window was closed before completing authentication.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please sign out and sign back in before completing this sensitive action.';
  }
  return err instanceof Error ? err.message : 'Authentication request failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncProfileFromBackend = async (
    user: User,
    extra?: {
      fullName?: string;
      institution?: string;
      researchField?: string;
      country?: string;
    }
  ) => {
    try {
      const res = await apiRequest<{ profile: UserProfileRecord }>('/api/auth/sync-profile', {
        method: 'POST',
        body: JSON.stringify(extra || {}),
      });
      setProfile(res.profile);
      await ensureFirestoreUserProfile({
        uid: user.uid,
        fullName: res.profile.fullName,
        email: res.profile.email,
        institution: res.profile.institution || undefined,
        researchField: res.profile.researchField || undefined,
        country: res.profile.country || undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load profile.';
      setAuthError(message);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await syncProfileFromBackend(user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const clearAuthError = () => setAuthError(null);

  const loginWithEmail = async (email: string, password: string, rememberMe: boolean) => {
    setAuthError(null);
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncProfileFromBackend(cred.user);
    } catch (err) {
      const msg = mapFirebaseError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const registerWithEmail = async (payload: RegisterPayload) => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        payload.email.trim(),
        payload.password
      );
      await updateProfile(cred.user, { displayName: payload.fullName.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal if verification email rate-limited
      }
      await syncProfileFromBackend(cred.user, {
        fullName: payload.fullName.trim(),
        institution: payload.institution?.trim(),
        researchField: payload.researchField?.trim(),
        country: payload.country?.trim(),
      });
    } catch (err) {
      const msg = mapFirebaseError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await syncProfileFromBackend(cred.user);
    } catch (err) {
      const msg = mapFirebaseError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    setAuthError(null);
    await signOut(auth);
    setProfile(null);
  };

  const sendResetEmail = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = mapFirebaseError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setFirebaseUser(auth.currentUser);
    await syncProfileFromBackend(auth.currentUser);
  };

  const updateResearcherProfile = async (updates: {
    fullName: string;
    institution?: string;
    researchField?: string;
    country?: string;
  }) => {
    const res = await apiRequest<{ profile: UserProfileRecord }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setProfile(res.profile);
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, { displayName: updates.fullName.trim() });
      await updateFirestoreUserProfile(auth.currentUser.uid, updates);
    }
  };

  const changeUserPassword = async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('Not signed in.');
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      throw new Error(mapFirebaseError(err));
    }
  };

  const deleteAccount = async () => {
    if (!auth.currentUser) throw new Error('Not signed in.');
    const uid = auth.currentUser.uid;
    await apiRequest('/api/profile', { method: 'DELETE' });
    await deleteFirestoreUserDocs(uid);
    try {
      await deleteUser(auth.currentUser);
    } catch (err) {
      throw new Error(mapFirebaseError(err));
    }
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        clearAuthError,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        sendResetEmail,
        resendVerification,
        refreshProfile,
        updateResearcherProfile,
        changeUserPassword,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
