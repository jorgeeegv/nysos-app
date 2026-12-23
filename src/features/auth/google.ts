import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

/**
 * Inicio de sesión con Google. El flujo OIDC vive entero en la API (navegación a /api/auth/google/start):
 * la PWA no ve ningún token de Google y vuelve con la cookie de sesión de siempre.
 */
export const GOOGLE_START = '/api/auth/google/start';

/** Mensajes para ?auth_error=google_* (login) y ?google=* (vinculación en Ajustes). */
const MESSAGES: Record<string, string> = {
  expired: 'El inicio de sesión con Google ha caducado. Vuelve a intentarlo.',
  cancelled: 'Has cancelado el inicio de sesión con Google.',
  google: 'Google no ha respondido. Vuelve a intentarlo en un momento.',
  not_linked: 'Esa cuenta de Google no está vinculada. Entra con tu contraseña y vincúlala en Ajustes › Seguridad.',
  in_use: 'Esa cuenta de Google ya está vinculada a otro usuario.',
  pending: 'Solicitud de acceso enviada. Podrás entrar cuando el administrador la apruebe.',
  rejected: 'El administrador ha denegado el acceso a esta cuenta.',
  blocked: 'El administrador ha bloqueado esta cuenta.',
};
export const googleMessage = (code: string) => MESSAGES[code] ?? MESSAGES.google!;

/** Parámetros con los que la API devuelve a la app; se capturan al cargar (la vuelta de Google es una carga completa). */
const returned = new URLSearchParams(window.location.search);

/**
 * Devuelve una sola vez el parámetro de vuelta del flujo y lo borra de la URL para que no reaparezca al recargar.
 * Idempotente frente al doble render de StrictMode: la segunda lectura devuelve lo mismo hasta `forget`.
 */
export function takeReturnParam(name: 'auth_error' | 'google'): string | null {
  const value = returned.get(name);
  if (value === null) return null;
  const url = new URL(window.location.href);
  if (url.searchParams.has(name)) {
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
  return value;
}
/** Olvida el parámetro ya mostrado; true solo la primera vez (los efectos se ejecutan dos veces en StrictMode). */
export function forgetReturnParam(name: 'auth_error' | 'google'): boolean {
  const had = returned.has(name);
  returned.delete(name);
  return had;
}

export function useGoogleEnabled() {
  return useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: async () => {
      const { data } = await api.GET('/auth/providers');
      return data?.google ?? false;
    },
    staleTime: Infinity,
    retry: false,
  });
}

const identityKey = ['account', 'google'] as const;

export function useGoogleIdentity(enabled: boolean) {
  return useQuery({
    queryKey: identityKey,
    enabled,
    queryFn: async () => {
      const { data } = await api.GET('/auth/google/identity');
      if (!data) throw new Error('google_identity');
      return data;
    },
  });
}

/** Pide un ticket de vinculación y navega a Google (la navegación no puede llevar el access token). */
export function useLinkGoogle() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.POST('/auth/google/link');
      if (!data) throw new Error('google_link');
      window.location.assign(data.url);
    },
  });
}

export function useUnlinkGoogle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { response } = await api.DELETE('/auth/google/identity');
      if (!response.ok) throw new Error('google_unlink');
    },
    onSuccess: () => qc.setQueryData(identityKey, { linked: false, email: null }),
  });
}


/**
 * Estado de una cuenta de Google sin usuario (?auth_error=google_pending|google_rejected) o de un usuario bloqueado. Se recuerda en el
 * dispositivo para que la PWA reabra en la espera de activación y se borra al entrar o al «Usar otra cuenta».
 */
export type AccessStatus = 'pending' | 'rejected' | 'blocked';
const isAccessStatus = (v: string | null): v is AccessStatus => v === 'pending' || v === 'rejected' || v === 'blocked';
const ACCESS_KEY = 'nysos/access-status';
export const returnCode = takeReturnParam('auth_error')?.replace(/^google_/, '') ?? null;
export const storeAccessStatus = (status: AccessStatus) => localStorage.setItem(ACCESS_KEY, status);
if (isAccessStatus(returnCode)) storeAccessStatus(returnCode);
export function storedAccessStatus(): AccessStatus | null {
  const v = localStorage.getItem(ACCESS_KEY);
  return isAccessStatus(v) ? v : null;
}
export const clearAccessStatus = () => localStorage.removeItem(ACCESS_KEY);
