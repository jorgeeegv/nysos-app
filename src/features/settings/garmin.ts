import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

/** Página de Garmin Connect donde se crea la clave (enlace de la guía oficial de la Personal API). */
export const GARMIN_KEY_URL = 'https://connect.garmin.com/app/settings/personalApiToken';

const KEY_REJECTED = 'Garmin no acepta la clave guardada: ha caducado o la has eliminado. Crea otra y cámbiala.';

/** Texto para el último error de sincronización que guarda la API (en inglés). */
export function garminErrorText(lastError: string): string {
  if (/rejected the API key|unauthorized/i.test(lastError)) return KEY_REJECTED;
  if (/rate limited/i.test(lastError)) return 'Garmin pide esperar un poco antes de volver a sincronizar.';
  return 'La última sincronización ha fallado. Se reintentará al abrir Fitness.';
}

/** Texto para un fallo al guardar la clave. */
export function garminSaveErrorText(code: string | undefined, status?: number): string {
  if (status === 429) return 'Demasiados intentos seguidos. Espera un minuto y prueba otra vez.';
  if (code === 'garmin_key_rejected') return 'Garmin no acepta esta clave. Comprueba que la has copiado entera o crea otra.';
  if (code === 'garmin_unavailable') return 'Garmin no responde ahora mismo. Prueba de nuevo en unos minutos.';
  return 'No se ha podido guardar la clave. Revisa la conexión y prueba otra vez.';
}

/** Estado de la conexión con Garmin. La API nunca devuelve la clave, solo si hay una guardada. */
export function useGarminStatus(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['garmin-status'],
    queryFn: async () => (await api.GET('/integrations/garmin')).data ?? null,
    refetchInterval: (q) => (q.state.data?.syncing ? 3000 : false),
  });
}

export function useSaveGarminKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { apiKey: string; keyExpiresOn: string | null }) => {
      const { data, error, response } = await api.PUT('/integrations/garmin', { body });
      if (!data) throw new Error(garminSaveErrorText(error?.error, response.status));
      return data;
    },
    onSuccess: (status) => qc.setQueryData(['garmin-status'], status),
  });
}
