import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { markSyncStarted } from './garminQuery';

/** Al deslizar entre pestañas la pantalla se monta un instante antes de quedarse: hasta entonces no se pide nada. */
const SETTLE_MS = 700;
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * Garmin only syncs while Fitness is open and the app is visible. The API decides whether it is due
 * (last sync older than GARMIN_MIN_SYNC_HOURS, no sync running, no Garmin cooldown); here we only ask
 * when the screen mounts, when the app comes back to the foreground, and when the next window opens.
 * `enabled` es false con otro reloj elegido.
 */
export function useGarminAutoSync(enabled = true) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const request = async () => {
      clearTimeout(timer);
      if (cancelled || document.visibilityState !== 'visible') return;
      const { data, response } = await api.POST('/integrations/garmin/sync', { body: {} });
      if (cancelled || !data) return;
      if (response.status === 202) markSyncStarted(qc);
      if (data.nextSyncAt) {
        const wait = new Date(data.nextSyncAt).getTime() - Date.now() + 1000;
        if (wait > 0) timer = setTimeout(() => void request(), Math.min(wait, MAX_TIMER_MS));
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void request();
      else clearTimeout(timer);
    };

    timer = setTimeout(() => void request(), SETTLE_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [qc, enabled]);
}
