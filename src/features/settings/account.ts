import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { paths } from '../../api/schema';
import { setTheme, type ThemePreference } from '../../lib/theme';

type Body<P extends keyof paths, M extends 'patch' | 'put'> =
  NonNullable<paths[P][M]> extends { requestBody: { content: { 'application/json': infer B } } } ? B : never;

export type Account = { id: string; email: string; displayName: string | null; theme: ThemePreference; createdAt: string; isAdmin: boolean; hasPassword: boolean };
export type Session = { id: string; createdAt: string; lastUsedAt: string; userAgent: string | null; current: boolean };
export type ProfilePatch = Body<'/account/', 'patch'>;

/** Error de la API con su código ("invalid_password", "email_taken"...). */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const fail = (error: unknown, response: Response): never => {
  const code = (error as { error?: string } | undefined)?.error ?? 'unknown';
  throw new ApiError(code, response.status);
};

export const accountKey = ['account'] as const;
const sessionsKey = ['account', 'sessions'] as const;

export function useAccount() {
  return useQuery({
    queryKey: accountKey,
    queryFn: async (): Promise<Account> => {
      const { data, error, response } = await api.GET('/account/');
      if (!data) return fail(error, response);
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: ProfilePatch): Promise<Account> => {
      const { data, error, response } = await api.PATCH('/account/', { body });
      if (!data) return fail(error, response);
      return data;
    },
    onSuccess: (account) => qc.setQueryData(accountKey, account),
  });
}

/** Cambia el tema al momento en este dispositivo y lo guarda en la cuenta para el resto. */
export function useChangeTheme() {
  const update = useUpdateAccount();
  return (theme: ThemePreference) => {
    setTheme(theme);
    update.mutate({ theme });
  };
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Body<'/account/password', 'put'>) => {
      const { error, response } = await api.PUT('/account/password', { body });
      if (!response.ok) fail(error, response);
    },
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: sessionsKey }), qc.invalidateQueries({ queryKey: accountKey, exact: true })]),
  });
}

/** Elimina la cuenta en el servidor. Los datos del dispositivo los borra quien llama. */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: async (body: { currentPassword?: string; confirmEmail?: string }) => {
      const { error, response } = await api.DELETE('/account/', { body });
      if (!response.ok) fail(error, response);
    },
  });
}

export function useSessions() {
  return useQuery({
    queryKey: sessionsKey,
    queryFn: async (): Promise<Session[]> => {
      const { data, error, response } = await api.GET('/account/sessions');
      if (!data) return fail(error, response);
      return data;
    },
  });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | 'others') => {
      const { response } =
        id === 'others'
          ? await api.POST('/account/sessions/revoke-others')
          : await api.DELETE('/account/sessions/{id}', { params: { path: { id } } });
      if (!response.ok) throw new ApiError('revoke_failed', response.status);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionsKey }),
  });
}

/** "iPhone · Safari" a partir del User-Agent; suficiente para reconocer el dispositivo. */
export function deviceLabel(ua: string | null): string {
  if (!ua) return 'Dispositivo desconocido';
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'Mac'
          : /Windows/.test(ua)
            ? 'Windows'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Otro';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\/|FxiOS/.test(ua)
      ? 'Firefox'
      : /Chrome\/|CriOS/.test(ua)
        ? 'Chrome'
        : /Safari\/|AppleWebKit/.test(ua)
          ? 'Safari'
          : null;
  return browser ? `${os} · ${browser}` : os;
}

export type AccessRequest = {
  id: string;
  method: 'google' | 'password';
  email: string;
  userAgent: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'blocked';
  attempts: number;
  createdAt: string;
  lastAttemptAt: string;
  decidedAt: string | null;
};
const accessKey = ['account', 'access-requests'] as const;

/** Solicitudes de acceso, también las ya decididas (solo administrador). Se refresca al volver a la app y cada minuto. */
export function useAccessRequests(enabled: boolean) {
  return useQuery({
    queryKey: accessKey,
    enabled,
    queryFn: async (): Promise<AccessRequest[]> => {
      const { data, error, response } = await api.GET('/account/access-requests/', { params: { query: { status: 'all' } } });
      if (!data) return fail(error, response);
      return data;
    },
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

/** Cuántas solicitudes esperan decisión; 0 si no eres el administrador. */
export function usePendingAccessCount(): number {
  const isAdmin = useAccount().data?.isAdmin ?? false;
  const requests = useAccessRequests(isAdmin);
  return isAdmin ? (requests.data?.filter((r) => r.status === 'pending').length ?? 0) : 0;
}

export type AccessAction = 'approve' | 'reject' | 'block' | 'unblock';
const STATUS_AFTER: Record<AccessAction, AccessRequest['status']> = { approve: 'approved', reject: 'rejected', block: 'blocked', unblock: 'pending' };

export function useDecideAccess() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: AccessAction }) => {
      const { error, response } = await api.POST(`/account/access-requests/{id}/${action}`, { params: { path: { id } } });
      if (!response.ok) fail(error, response);
    },
    onSuccess: (_data, { id, action }) => {
      qc.setQueryData<AccessRequest[]>(accessKey, (list) => list?.map((r) => (r.id === id ? { ...r, status: STATUS_AFTER[action] } : r)));
      if (action === 'approve') return qc.invalidateQueries({ queryKey: usersKey });
    },
    // Otro dispositivo pudo decidirla antes: la lista del servidor manda.
    onError: () => qc.invalidateQueries({ queryKey: accessKey }),
  });
}

export type ManagedUser = { id: string; email: string; displayName: string | null; createdAt: string; blockedAt: string | null; lastSeenAt: string | null };
const usersKey = ['account', 'users'] as const;

/** Usuarios con acceso, sin el administrador (solo él puede pedirlos). */
export function useManagedUsers() {
  return useQuery({
    queryKey: usersKey,
    queryFn: async (): Promise<ManagedUser[]> => {
      const { data, error, response } = await api.GET('/account/users/');
      if (!data) return fail(error, response);
      return data;
    },
    refetchOnWindowFocus: true,
  });
}

export type UserAction = 'block' | 'unblock' | 'delete';
export function useManageUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: UserAction }) => {
      const params = { path: { id } };
      const { error, response } =
        action === 'delete' ? await api.DELETE('/account/users/{id}', { params }) : await api.POST(`/account/users/{id}/${action}`, { params });
      if (!response.ok) fail(error, response);
    },
    // Eliminar a un bloqueado deja su solicitud bloqueada: cambian las dos listas.
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: usersKey }), qc.invalidateQueries({ queryKey: accessKey })]),
  });
}
