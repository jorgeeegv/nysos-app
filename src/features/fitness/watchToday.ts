import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { addDaysIso } from '../training/dates';
import { keepUntilSynced } from './garminQuery';
import { useWatchStatus } from '../settings/watch';
import { readinessOf } from './readiness';
import type { SleepDetail } from './sleep';

/** Estado del reloj elegido y últimos 7 días. Las claves se comparten entre pantallas para no repetir peticiones. */
export function useWatchToday(today: string, enabled: boolean) {
  const { brand, connected, loading, syncing, lastSyncAt } = useWatchStatus(enabled);
  const range = { from: addDaysIso(today, -6), to: today };
  const key = ['training-daily', range, brand, lastSyncAt];
  const daily = useQuery({
    queryKey: key,
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, key),
    enabled: enabled && Boolean(lastSyncAt),
    queryFn: async () => (await api.GET('/training/daily', { params: { query: range } })).data ?? [],
  });
  return { brand, connected, loading, syncing, lastSyncAt, rows: daily.data ?? [], rowsLoading: loading || daily.isLoading, rowsReady: daily.isSuccess };
}

/** Recomendación para el entreno de hoy. `ready` evita avisar de que faltan datos mientras aún cargan. */
export function useReadiness(today: string, enabled: boolean) {
  const watch = useWatchToday(today, enabled);
  const key = ['training-sleep', today, watch.lastSyncAt];
  const night = useQuery({
    queryKey: key,
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, key),
    enabled: enabled && Boolean(watch.lastSyncAt),
    queryFn: async () => {
      const { data, response } = await api.GET('/training/sleep', { params: { query: { day: today } } });
      if (response.status === 404) return null;
      return (data as SleepDetail | undefined) ?? null;
    },
  });
  const ready = enabled && watch.connected && watch.rowsReady && !night.isLoading;
  return { brand: watch.brand, ready, loading: watch.rowsLoading || night.isLoading, readiness: ready ? readinessOf(watch.rows, night.data, today) : null };
}
