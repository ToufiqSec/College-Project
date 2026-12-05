import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../integrations/supabase/authClient';
import { apiRequest } from '../services/apiClient';
import { UserProfileRecord } from '../types/edna';

export interface AuthUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
}

interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  institution?: string;
  researchField?: string;
  country?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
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

function getAuthRedirectOrigin(): string {
  if (typeof window === 'undefined') return 'https://college-project-bice.vercel.app';
  if (window.location.hostname.endsWith('.vercel.app')) {
    return 'https://college-project-bice.vercel.app';
  }
  return window.location.origin;
}

function toAuthUser(supaUser: User | null): AuthUser | null {
  if (!supaUser) return null;
  const metaName =
    typeof supaUser.user_metadata?.full_name === 'string'
      ? supaUser.user_metadata.full_name
      : typeof supaUser.user_metadata?.name === 'string'
        ? supaUser.user_metadata.name
        : null;
  return {
    uid: supaUser.id,
    email: supaUser.email ?? null,
    emailVerified: Boolean(supaUser.email_confirmed_at),
    displayName: metaName,
  };
}

function mapSupabaseError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err || '');
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email address or password.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email address already exists.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password should be at least 6 characters long.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'Google Sign-In is not yet enabled in your Supabase project (Authentication -> Providers -> Google).';
  }
  return message || 'Authentication request failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncProfileFromBackend = async (extra?: {
    fullName?: string;
    institution?: string;
    researchField?: string;
    country?: string;
  }) => {
    try {
      const res = await apiRequest<{ profile: UserProfileRecord }>('/api/auth/sync-profile', {
        method: 'POST',
        body: JSON.stringify(extra || {}),
      });
      setProfile(res.profile);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load profile.';
      setAuthError(message);
    }
  };

  useEffect(() => {
    let active = true;
    let initialHandled = false;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      initialHandled = true;
      const mapped = toAuthUser(data.session?.user ?? null);
      setUser(mapped);
      if (data.session?.access_token) {
        await syncProfileFromBackend();
      } else {
        setProfile(null);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!active) return;
      if (event === 'INITIAL_SESSION' && initialHandled) return;
      const mapped = toAuthUser(session?.user ?? null);
      setUser(mapped);
      if (session?.access_token) {
        await syncProfileFromBackend();
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const clearAuthError = () => setAuthError(null);

  const loginWithEmail = async (email: string, password: string, _rememberMe: boolean) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      const msg = mapSupabaseError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
    setUser(toAuthUser(data.user));
    await syncProfileFromBackend();
  };

  const registerWithEmail = async (payload: RegisterPayload) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        emailRedirectTo: `${getAuthRedirectOrigin()}/login`,
        data: {
          full_name: payload.fullName.trim(),
          institution: payload.institution?.trim() || '',
          research_field: payload.researchField?.trim() || '',
          country: payload.country?.trim() || '',
        },
      },
    });
    if (error) {
      const msg = mapSupabaseError(error);
      setAuthError(msg);
      throw new Error(msg);
    }

    if (!data.session) {
      throw new Error(
        'Account created! Please check your email inbox to confirm your address before signing in.'
      );
    }

    setUser(toAuthUser(data.user));
    await syncProfileFromBackend({
      fullName: payload.fullName.trim(),
      institution: payload.institution?.trim(),
      researchField: payload.researchField?.trim(),
      country: payload.country?.trim(),
    });
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${getAuthRedirectOrigin()}/dashboard`,
      },
    });
    if (error) {
      const msg = mapSupabaseError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    setAuthError(null);
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  const sendResetEmail = async (email: string) => {
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${getAuthRedirectOrigin()}/login`,
    });
    if (error) {
      const msg = mapSupabaseError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const resendVerification = async () => {
    if (!user?.email) return;
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: user.email,
    });
    if (error) {
      throw new Error(mapSupabaseError(error));
    }
  };

  const refreshProfile = async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return;
    setUser(toAuthUser(data.user));
    await syncProfileFromBackend();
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
    await supabase.auth.updateUser({
      data: {
        full_name: updates.fullName.trim(),
        institution: updates.institution?.trim() || '',
        research_field: updates.researchField?.trim() || '',
        country: updates.country?.trim() || '',
      },
    });
  };

  const changeUserPassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(mapSupabaseError(error));
    }
  };

  const deleteAccount = async () => {
    await apiRequest('/api/profile', { method: 'DELETE' });
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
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

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
