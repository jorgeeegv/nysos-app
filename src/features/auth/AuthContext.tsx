import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, refreshSession, setAccessToken } from '../../api/client';

type Status = 'loading' | 'anonymous' | 'authenticated';

interface AuthValue {
  status: Status;
  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    refreshSession().then((ok) => setStatus(ok ? 'authenticated' : 'anonymous'));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error } = await api.POST('/auth/login', { body: { email, password } });
    if (error || !data) return 'Email o contraseña incorrectos';
    setAccessToken(data.accessToken);
    setStatus('authenticated');
    return null;
  }, []);

  const logout = useCallback(async () => {
    await api.POST('/auth/logout');
    setAccessToken(null);
    setStatus('anonymous');
  }, []);

  return <AuthContext.Provider value={{ status, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
