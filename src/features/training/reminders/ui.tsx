import { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, X } from 'lucide-react';
import { update, type Supplement } from '../store';
import { toast } from '../ui';
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from './push';

/** Hora del aviso diario de un suplemento (input nativo: en iPhone abre la rueda de hora). */
export function ReminderTimeInput({ supplement: s }: { supplement: Supplement }) {
  const set = (reminder: string | null) => update((d) => ({ ...d, supplements: d.supplements.map((x) => (x.id === s.id ? { ...x, reminder } : x)) }));
  return (
    <div className={`reminder-time ${s.reminder ? 'on' : ''}`}>
      <Bell size={16} aria-hidden />
      <label className="grow">
        <span className="sr-only">Hora del aviso de {s.name}</span>
        <input className="reminder-input" type="time" step={300} value={s.reminder ?? ''} onChange={(e) => set(e.target.value || null)} />
      </label>
      {s.reminder ? (
        <button type="button" className="icon ghost" aria-label={`Quitar aviso de ${s.name}`} onClick={() => set(null)}>
          <X size={16} />
        </button>
      ) : (
        <span className="muted reminder-hint">Sin aviso</span>
      )}
    </div>
  );
}

const COPY: Record<PushState, { title: string; text: string }> = {
  unsupported: { title: 'Avisos no disponibles', text: 'Este navegador no admite notificaciones web.' },
  'needs-install': { title: 'Instala la app para recibir avisos', text: 'En Safari: Compartir → “Añadir a pantalla de inicio”, y abre NySo’s desde el icono.' },
  denied: { title: 'Notificaciones bloqueadas', text: 'Actívalas en Ajustes de iOS → Notificaciones → NySo’s.' },
  off: { title: 'Avisos de suplementos', text: 'Te avisamos a la hora que pongas; al pulsar el aviso marcas si lo has tomado.' },
  on: { title: 'Avisos activados', text: 'Recibirás un aviso diario a la hora de cada suplemento. Pulsa el aviso para marcarlo.' },
};

/** Estado de las notificaciones en este dispositivo, con el botón para activarlas (debe ser un toque del usuario). */
export function PushCard({ copy }: { copy?: Partial<Record<PushState, { title: string; text: string }>> } = {}) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void pushState().then(setState);
  }, []);
  if (!state) return null;

  const run = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se ha podido completar');
    } finally {
      setBusy(false);
    }
  };
  const { title, text } = copy?.[state] ?? COPY[state];
  const Icon = state === 'on' ? BellRing : state === 'off' ? Bell : BellOff;

  return (
    <div className={`card push-card ${state === 'on' ? 'is-on' : ''}`} role="status">
      <div className="row push-card-head">
        <span className="push-card-icon" aria-hidden>
          <Icon size={18} />
        </span>
        <div className="grow">
          <strong>{title}</strong>
          <p className="muted small">{text}</p>
        </div>
      </div>
      {state === 'off' && (
        <button type="button" className="primary" disabled={busy} onClick={run(async () => setState(await enablePush()))}>
          Activar notificaciones
        </button>
      )}
      {state === 'on' && (
        <div className="row push-card-actions">
          <button
            type="button"
            className="small grow"
            disabled={busy}
            onClick={run(async () => {
              const n = await sendTestPush();
              toast(n ? 'Aviso de prueba enviado' : 'No hay dispositivos registrados');
            })}
          >
            Enviar prueba
          </button>
          <button
            type="button"
            className="small ghost"
            disabled={busy}
            onClick={run(async () => {
              await disablePush();
              setState(await pushState());
            })}
          >
            Desactivar
          </button>
        </div>
      )}
    </div>
  );
}
