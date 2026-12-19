import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { toast } from '../training/ui';
import { markSyncStarted } from './garminQuery';

const clock = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

/** Pide a la API una sincronización ya (force). La API sigue protegiendo a Garmin: sync en curso, 429 y 2 min de suelo. */
export function useGarminSyncNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await api.POST('/integrations/garmin/sync', { body: { force: true } });
      if (error || !data) throw new Error('No se pudo contactar con la API');
      return data;
    },
    onSuccess: (r) => {
      if (r.started || r.reason === 'running') return markSyncStarted(qc);
      if (r.reason === 'rate_limited') toast(r.nextSyncAt ? `Garmin pide esperar hasta las ${clock(r.nextSyncAt)}` : 'Garmin pide esperar un poco');
      else toast(r.nextSyncAt ? `Acabas de sincronizar. Prueba a las ${clock(r.nextSyncAt)}` : 'Ya está al día');
    },
    onError: () => toast('No se pudo sincronizar. Revisa la conexión'),
  });
}
