import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './schema';
import { setLocalUser, userIdFromToken } from '../lib/localUser';

/**
 * Access token lives only in memory. The refresh token is an HttpOnly cookie the
 * browser sends automatically to /api/auth/refresh (same origin, SameSite=Strict).
 */
let accessToken: string | null = null;

/**
 * ok: sesión renovada. unauthorized: la sesión ya no vale (cerrada en Ajustes, contraseña cambiada o robo detectado).
 * offline: sin red o servidor caído; la sesión sigue y se reintenta luego (no se echa al usuario).
 */
export type RefreshResult = 'ok' | 'unauthorized' | 'offline';
let refreshing: Promise<RefreshResult> | null = null;

/** blocked: el administrador ha bloqueado la cuenta. ended: cualquier otro motivo. */
export type SessionEnd = 'blocked' | 'ended';
const expiredListeners = new Set<(reason: SessionEnd) => void>();
/** Avisa cuando el servidor da la sesión por terminada para volver al login. */
export function onSessionExpired(fn: (reason: SessionEnd) => void) {
  expiredListeners.add(fn);
  return () => {
    expiredListeners.delete(fn);
  };
}

export const setAccessToken = (token: string | null) => {
  accessToken = token;
  // Al salir se mantiene el último usuario: sus datos locales siguen ahí al volver a entrar.
  const userId = token && userIdFromToken(token);
  if (userId) setLocalUser(userId);
};

export async function refreshSession(): Promise<RefreshResult> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (res): Promise<RefreshResult> => {
      if (res.status === 401) {
        setAccessToken(null);
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        expiredListeners.forEach((l) => l(body?.error === 'blocked' ? 'blocked' : 'ended'));
        return 'unauthorized';
      }
      if (!res.ok) return 'offline';
      const body = (await res.json()) as { accessToken: string };
      setAccessToken(body.accessToken);
      return 'ok';
    })
    .catch((): RefreshResult => 'offline')
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const auth: Middleware = {
  onRequest({ request }) {
    if (accessToken) request.headers.set('Authorization', `Bearer ${accessToken}`);
    return request;
  },
  async onResponse({ request, response }) {
    if (response.status !== 401 || request.url.includes('/auth/')) return response;
    if ((await refreshSession()) !== 'ok') return response;
    const retry = new Request(request);
    retry.headers.set('Authorization', `Bearer ${accessToken}`);
    return fetch(retry);
  },
};

export const api = createClient<paths>({ baseUrl: '/api', credentials: 'same-origin' });
api.use(auth);
