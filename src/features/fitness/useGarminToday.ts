import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { addDaysIso } from '../training/dates';
import { keepUntilSynced } from './garminQuery';

/** Estado de Garmin y sus datos de los últimos 7 días. */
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
    enabled: Boolean(status.data?.lastSyncAt),
    queryFn: async () => (await api.GET('/training/daily', { params: { query: range } })).data ?? [],
  });
  return {
    connected: status.data?.connected ?? false,
    loading: status.isLoading,
    syncing: status.data?.syncing ?? false,
    lastSyncAt: status.data?.lastSyncAt ?? null,
    rows: daily.data ?? [],
  };
}
