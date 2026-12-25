import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { paths } from '../../api/schema';
import { addDaysIso } from '../training/dates';

export type AppleDay = paths['/integrations/apple-health/daily']['get']['responses'][200]['content']['application/json'][number];

/** El peso no se mide a diario: se mira un mes atrás. */
const RANGE_DAYS = 30;
const statusKey = ['apple-health'] as const;

export function useAppleHealthStatus(enabled = true) {
  return useQuery({
    queryKey: statusKey,
    enabled,
    queryFn: async () => {
      const { data } = await api.GET('/integrations/apple-health/');
      if (!data) throw new Error('No se ha podido consultar la conexión con Salud');
      return data;
    },
  });
}

/** Conexión con Apple Salud y sus datos. Se piden de nuevo cuando el Atajo envía algo (cambia lastUsedAt). */
export function useAppleHealth(today: string, enabled: boolean) {
  const status = useAppleHealthStatus(enabled);
  const lastUsedAt = status.data?.lastUsedAt ?? null;
  const daily = useQuery({
    queryKey: ['apple-health-daily', today, lastUsedAt],
    enabled: enabled && Boolean(lastUsedAt),
    placeholderData: (prev) => prev,
    queryFn: async () => (await api.GET('/integrations/apple-health/daily', { params: { query: { from: addDaysIso(today, 1 - RANGE_DAYS), to: today } } })).data ?? [],
  });
  return { loading: status.isLoading || daily.isLoading, connected: status.data?.configured ?? false, lastUsedAt, rows: daily.data ?? [] };
}

export function useAppleHealthToken() {
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: async () => {
      const { data } = await api.POST('/integrations/apple-health/token');
      if (!data) throw new Error('No se ha podido crear el token. Revisa la conexión.');
      return data;
    },
    onSuccess: ({ token: _token, ...status }) => qc.setQueryData(statusKey, status),
  });
  const disconnect = useMutation({
    mutationFn: async () => {
      const { response } = await api.DELETE('/integrations/apple-health/');
      if (!response.ok) throw new Error('No se ha podido desconectar. Revisa la conexión.');
    },
    onSuccess: () => {
      qc.removeQueries({ queryKey: ['apple-health-daily'] });
      return qc.invalidateQueries({ queryKey: statusKey });
    },
  });
  return { create, disconnect };
}
