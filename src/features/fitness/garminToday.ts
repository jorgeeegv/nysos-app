import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { addDaysIso } from '../training/dates';
import { keepUntilSynced } from './garminQuery';
import { readinessOf } from './readiness';
import type { SleepDetail } from './sleep';

/** Estado de Garmin y últimos 7 días. Las claves se comparten entre pantallas para no repetir peticiones. */
export function useGarminToday(today: string, enabled: boolean) {
  const status = useQuery({
    queryKey: ['garmin-status'],
    enabled,
    queryFn: async () => (await api.GET('/integrations/garmin')).data,
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.syncing ? 3000 : false),
  });
  const range = { from: addDaysIso(today, -6), to: today };
  const daily = useQuery({
    queryKey: ['training-daily', range, status.data?.lastSyncAt],
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, ['training-daily', range, status.data?.lastSyncAt]),
    enabled: enabled && Boolean(status.data?.lastSyncAt),
    queryFn: async () => (await api.GET('/training/daily', { params: { query: range } })).data ?? [],
  });
  return {
    connected: status.data?.connected ?? false,
    loading: status.isLoading,
    syncing: status.data?.syncing ?? false,
    lastSyncAt: status.data?.lastSyncAt ?? null,
    rows: daily.data ?? [],
    rowsReady: daily.isSuccess,
  };
}

/** Recomendación para el entreno de hoy. `ready` evita avisar de que faltan datos mientras aún cargan. */
export function useReadiness(today: string, enabled: boolean) {
  const garmin = useGarminToday(today, enabled);
  const key = ['training-sleep', today, garmin.lastSyncAt];
  const night = useQuery({
    queryKey: key,
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, key),
    enabled: enabled && Boolean(garmin.lastSyncAt),
    queryFn: async () => {
      const { data, response } = await api.GET('/training/sleep', { params: { query: { day: today } } });
      if (response.status === 404) return null;
      return (data as SleepDetail | undefined) ?? null;
    },
  });
  const ready = enabled && garmin.connected && garmin.rowsReady && !night.isLoading;
  return { ready, readiness: ready ? readinessOf(garmin.rows, night.data, today) : null };
}
