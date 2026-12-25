import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { keepUntilSynced } from '../fitness/garminQuery';
import { useWatchStatus } from '../settings/watch';
import { addDaysIso } from '../training/dates';
import type { WatchActivity } from './model';

const NONE: WatchActivity[] = [];
export const HISTORY_DAYS = 30;

/** Actividades del reloj de los últimos 30 días. La clave se comparte entre pantallas para no repetir la petición. */
export function useWatchActivities(today: string, enabled = true) {
  const { brand, lastSyncAt } = useWatchStatus(enabled);
  // La API filtra por día UTC: se pide uno más por delante para no perder las de madrugada.
  const range = { from: addDaysIso(today, -HISTORY_DAYS), to: today };
  const key = ['training-activities', range, brand, lastSyncAt];
  const q = useQuery({
    queryKey: key,
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, key),
    enabled: enabled && Boolean(lastSyncAt),
    queryFn: async () => {
      const { data } = await api.GET('/training/activities', { params: { query: range } });
      if (!data) throw new Error('No se han podido leer las actividades');
      // Con la API sin actualizar faltan el deporte y las métricas: esas no se pueden pintar.
      return data.filter((a) => a.sport && a.metrics);
    },
  });
  const activities = q.data ?? NONE;
  return useMemo(() => ({ activities, loading: q.isLoading, ready: q.isSuccess, failed: q.isError }), [activities, q.isLoading, q.isSuccess, q.isError]);
}
