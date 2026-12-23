import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useGarminStatus } from './garmin';

export type WatchBrand = 'garmin' | 'xiaomi';
export const WATCH_NAME: Record<WatchBrand, string> = { garmin: 'Garmin', xiaomi: 'Xiaomi' };
export const WATCH_INGEST_URL = new URL('/api/integrations/watch/ingest', window.location.origin).toString();

const KEY = ['watch'];

/** Reloj elegido. En Xiaomi se vuelve a pedir al recuperar el foco, que es cuando el Atajo puede haber enviado datos. */
export function useWatch(enabled = true) {
  return useQuery({ queryKey: KEY, enabled, queryFn: async () => (await api.GET('/integrations/watch')).data ?? null });
}

export function useSetWatchBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (brand: WatchBrand) => {
      const { data } = await api.PUT('/integrations/watch', { body: { brand } });
      if (!data) throw new Error('No se ha podido cambiar el reloj. Revisa la conexión.');
      return data;
    },
    onSuccess: (data) => qc.setQueryData(KEY, data),
  });
}

export function useCreateWatchToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, response } = await api.POST('/integrations/watch/token');
      if (!data) throw new Error(response.status === 429 ? 'Demasiados intentos seguidos. Espera un minuto.' : 'No se ha podido crear el token. Revisa la conexión.');
      return data;
    },
    onSuccess: ({ token: _token, ...info }) => qc.setQueryData(KEY, info),
  });
}

/** Estado común a los dos relojes para Fitness, Salud y Sueño. */
export function useWatchStatus(enabled = true) {
  const watch = useWatch(enabled);
  const garmin = useGarminStatus(enabled);
  const brand: WatchBrand = watch.data?.brand ?? 'garmin';
  const xiaomi = brand === 'xiaomi';
  return {
    brand,
    loading: watch.isLoading || (!xiaomi && garmin.isLoading),
    /** Sin red no se sabe si hay reloj conectado. */
    offline: !watch.data || (!xiaomi && !garmin.data),
    connected: xiaomi ? Boolean(watch.data?.tokenCreatedAt) : (garmin.data?.connected ?? false),
    syncing: xiaomi ? false : (garmin.data?.syncing ?? false),
    lastSyncAt: (xiaomi ? watch.data?.lastReceivedAt : garmin.data?.lastSyncAt) ?? null,
    garmin: xiaomi ? null : (garmin.data ?? null),
  };
}
