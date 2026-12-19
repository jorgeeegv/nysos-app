import type { QueryClient, QueryKey } from '@tanstack/react-query';

type Status = { syncing?: boolean } | null | undefined;

/**
 * Las consultas de datos llevan lastSyncAt como último elemento de la clave para pedirse de nuevo al terminar
 * una sincronización. Mientras llega la respuesta, se mantienen los datos anteriores de la misma consulta
 * (mismo rango o día) para que la tarjeta no se quede en «Sin datos».
 */
export function keepUntilSynced<T>(prev: T | undefined, prevQuery: { queryKey: QueryKey } | undefined, key: QueryKey): T | undefined {
  if (prev === undefined || !prevQuery) return undefined;
  const same = (k: QueryKey) => JSON.stringify(k.slice(0, -1));
  return same(prevQuery.queryKey) === same(key) ? prev : undefined;
}

/**
 * La API lanza la sincronización en segundo plano y responde 202 antes de tomar el bloqueo. Si se pide el estado
 * justo después, aún llega syncing=false y no se sondea, así que nunca se ve el lastSyncAt nuevo. Marcamos
 * syncing en local: el sondeo cada 3 s trae el estado real y, al acabar, el lastSyncAt nuevo refresca los datos.
 */
export function markSyncStarted(qc: QueryClient) {
  qc.setQueryData<Status>(['garmin-status'], (old) => (old ? { ...old, syncing: true } : old));
}
