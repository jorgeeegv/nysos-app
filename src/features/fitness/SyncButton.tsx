import { RefreshCw } from 'lucide-react';
import { useGarminSyncNow } from './useGarminSyncNow';
import { ago } from './wellness';

/** Botón de sincronizar con el estado de la última sync al lado. `syncing` viene del estado de Garmin (polling). */
export function SyncButton({ syncing, lastSyncAt, compact }: { syncing: boolean; lastSyncAt: string | null; compact?: boolean }) {
  const sync = useGarminSyncNow();
  const busy = syncing || sync.isPending;
  return (
    <div className={`sync-row ${compact ? 'compact' : ''}`}>
      {!compact && (
        <span className="muted small" aria-live="polite">
          {busy ? 'Sincronizando con Garmin…' : lastSyncAt ? `Garmin · ${ago(lastSyncAt)}` : 'Garmin · pendiente'}
        </span>
      )}
      <button type="button" className="sync-btn" onClick={() => sync.mutate()} disabled={busy} aria-label={busy ? 'Sincronizando con Garmin' : 'Sincronizar con Garmin'}>
        <RefreshCw size={15} className={busy ? 'spin' : ''} aria-hidden="true" />
        {!compact && <span>{busy ? 'Sincronizando' : 'Sincronizar'}</span>}
      </button>
    </div>
  );
}
