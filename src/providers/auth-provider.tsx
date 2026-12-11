import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { clearCache } from '@/services/api-client';
import * as authApi from '@/services/auth-api';
import * as authStorage from '@/services/auth-storage';
import { AuthStatus, AuthUser } from '@/types/auth';

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  /** True after the user picks "Skip for now" on the auth screen. */
  skipped: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  skip: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [skipped, setSkipped] = useState(false);

  // Restore the session from a stored token on launch.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const token = await authStorage.getToken();

      if (!token) {
        if (!cancelled) setStatus('unauthenticated');
        return;
      }

      try {
        const currentUser = await authApi.fetchCurrentUser();
        if (!cancelled) {
          setUser(currentUser);
          setStatus('authenticated');
        }
      } catch {
        // Invalid or revoked token: sign out locally.
        await authStorage.clearToken();
        if (!cancelled) setStatus('unauthenticated');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const response = await authApi.login(email, password);
    await authStorage.setToken(response.token);
    setUser(response.user);
    setSkipped(false);
    setStatus('authenticated');
  }

  async function register(name: string, email: string, password: string): Promise<void> {
    const response = await authApi.register(name, email, password);
    await authStorage.setToken(response.token);
    setUser(response.user);
    setSkipped(false);
    setStatus('authenticated');
  }

  async function logout(): Promise<void> {
    try {
      await authApi.logout();
    } catch {
      // Ignore server errors; we sign out locally regardless.
    }
    await authStorage.clearToken();
    clearCache();
    setUser(null);
    setSkipped(false);
    setStatus('unauthenticated');
  }

  function skip(): void {
    setSkipped(true);
  }

  return (
    <AuthContext.Provider value={{ status, user, skipped, login, register, logout, skip }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
