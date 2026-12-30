import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Profile, UserRole } from '../types/domain';
import { useData } from './DataContext';

interface AuthContextValue {
  user: Profile | null;
  isAuthenticated: boolean;
  loginAsRole: (role: UserRole) => void;
  loginWithEmail: (email: string, password: string) => { ok: boolean; message?: string };
  loginWithGoogleDemo: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const SESSION_KEY = 'chronoattend_session_profile_id';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { db } = useData();
  const [profileId, setProfileId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return 'u-admin-1';
    const saved = window.localStorage.getItem(SESSION_KEY);
    return saved || null;
  });

  const user = profileId ? db.profiles.find((p) => p.id === profileId) ?? null : null;

  const persistSession = (id: string | null) => {
    setProfileId(id);
    try {
      if (id) window.localStorage.setItem(SESSION_KEY, id);
      else window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const loginAsRole = (role: UserRole) => {
    const target = db.profiles.find((p) => p.role === role);
    if (target) persistSession(target.id);
  };

  const loginWithEmail = (email: string, _password: string) => {
    const normalized = email.trim().toLowerCase();
    const matched = db.profiles.find((p) => p.email.toLowerCase() === normalized);
    if (matched) {
      if (matched.approvalStatus !== 'approved') {
        return { ok: false, message: 'Account awaits administrator approval before signing in.' };
      }
      persistSession(matched.id);
      return { ok: true };
    }
    const pendingTeacher = db.teachers.find((t) => t.email.toLowerCase() === normalized);
    if (pendingTeacher && pendingTeacher.approvalStatus !== 'approved') {
      return { ok: false, message: 'Your teacher account is pending administrator approval.' };
    }
    return {
      ok: false,
      message: 'Demo credentials: principal@meridian.edu or kavita.nair@meridian.edu (any 6+ char password).',
    };
  };

  const loginWithGoogleDemo = (role: UserRole) => {
    loginAsRole(role);
  };

  const logout = () => {
    persistSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loginAsRole,
        loginWithEmail,
        loginWithGoogleDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
