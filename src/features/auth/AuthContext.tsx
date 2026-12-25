import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, onSessionExpired, refreshSession, setAccessToken } from '../../api/client';
import { rememberSession } from '../../lib/localUser';
import { clearAccessStatus, storeAccessStatus } from './google';

type Status = 'loading' | 'anonymous' | 'authenticated';

interface AuthValue {
  status: Status;
  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const queryClient = useQueryClient();

  useEffect(() => {
    // Sin red se entra igual: la sesión no caduca y Entreno funciona sin conexión; la API se reintenta al volver.
    void refreshSession().then((r) => {
      if (r === 'ok') clearAccessStatus();
      setStatus(r === 'unauthorized' ? 'anonymous' : 'authenticated');
    });
    return onSessionExpired((reason) => {
      if (reason === 'blocked') storeAccessStatus('blocked');
      queryClient.clear();
      setStatus('anonymous');
    });
  }, [queryClient]);

  useEffect(() => {
    if (status !== 'loading') rememberSession(status === 'authenticated');
  }, [status]);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error, response } = await api.POST('/auth/login', { body: { email, password } });
    if (response.status === 429) return 'Demasiados intentos. Espera unos minutos o entra con Google.';
    if (response.status === 403) return 'El administrador ha bloqueado esta cuenta';
    if (error || !data) return 'Email o contraseña incorrectos';
    setAccessToken(data.accessToken);
    clearAccessStatus();
    setStatus('authenticated');
    return null;
  }, []);

  const logout = useCallback(async () => {
    await api.POST('/auth/logout').catch(() => undefined);
    setAccessToken(null);
    queryClient.clear();
    setStatus('anonymous');
  }, [queryClient]);

  return <AuthContext.Provider value={{ status, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
