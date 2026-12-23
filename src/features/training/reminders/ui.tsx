import { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, X } from 'lucide-react';
import { update, type Supplement } from '../store';
import { toast } from '../ui';
import { disablePush, enablePush, pushDiagnostics, pushState, resetPush, sendTestPush, serverKey, type PushDiagnostics, type PushState, } from './push';
import { explainPush, testSummary } from './explain';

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
  'needs-install': { title: 'Instala la app para recibir avisos', text: 'En Safari: Compartir → “Añadir a pantalla de inicio”, y abre Cultus desde el icono.' },
  denied: { title: 'Notificaciones bloqueadas', text: 'Actívalas en Ajustes de iOS → Notificaciones → Cultus.' },
  off: { title: 'Avisos de suplementos', text: 'Te avisamos a la hora que pongas; al pulsar el aviso marcas si lo has tomado.' },
  on: { title: 'Avisos activados', text: 'Recibirás un aviso diario a la hora de cada suplemento. Pulsa el aviso para marcarlo.' },
};

/** Estado de las notificaciones en este dispositivo, con el botón para activarlas (debe ser un toque del usuario). */
export function PushCard({ copy, hideWhenOn }: { copy?: Partial<Record<PushState, { title: string; text: string }>>; hideWhenOn?: boolean } = {}) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<PushDiagnostics | null>(null);
  const refreshDiag = () => void pushDiagnostics().then(setDiag).catch(() => setDiag(null));
  useEffect(() => {
    // La clave se pide ya para que «Activar» llegue a subscribe() sin esperar a la red tras el toque.
    void serverKey();
    void pushState().then(setState);
    refreshDiag();
  }, []);
  if (!state || (hideWhenOn && state === 'on')) return null;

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
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={run(async () => {
            setState(await enablePush());
            refreshDiag();
          })}
        >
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
              toast(testSummary(await sendTestPush()));
              refreshDiag();
            })}
          >
            Enviar prueba
          </button>
          <button
            type="button"
            className="small ghost"
            disabled={busy}
            title="Borra la suscripción de este dispositivo y crea una nueva"
            onClick={run(async () => {
              setState(await resetPush());
              refreshDiag();
              toast('Dispositivo registrado de nuevo');
            })}
          >
            Reactivar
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
      {diag && !hideWhenOn && state !== 'unsupported' && state !== 'needs-install' && <Diagnostics key={diag.devices.map((d) => d.lastAttemptAt).join() + diag.workerLastRunAt} diag={diag} state={state} />}
    </div>
  );
}

const ago = (iso: string | null, now: number) => {
  if (!iso) return null;
  const min = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'hace menos de 1 min';
  if (min < 60) return `hace ${min} min`;
  return new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Comprobación paso a paso de la cadena del aviso: servidor → registro → Apple → worker. */
function Diagnostics({ diag, state }: { diag: PushDiagnostics; state: PushState }) {
  const [now] = useState(() => Date.now());
  const me = diag.devices.find((d) => d.current);
  const workerAgo = diag.workerLastRunAt ? (now - new Date(diag.workerLastRunAt).getTime()) / 60_000 : null;
  const workerOk = workerAgo !== null && workerAgo < 5;
  const lastOk = me?.lastStatus != null && me.lastStatus >= 200 && me.lastStatus < 300;
  const rows: { ok: boolean | null; label: string; detail: string }[] = [
    { ok: diag.configured, label: 'Servidor', detail: diag.configured ? 'Claves de avisos configuradas' : 'Faltan las claves VAPID: make vapid-keys DOPPLER_CONFIG=prd y desplegar' },
    { ok: state === 'on', label: 'Permiso', detail: state === 'on' ? 'Concedido en este dispositivo' : state === 'denied' ? 'Bloqueado en Ajustes de iOS' : 'Sin activar' },
    { ok: diag.thisDevice, label: 'Este dispositivo', detail: diag.thisDevice ? 'Registrado en el servidor' : 'No registrado: pulsa «Activar» o «Reactivar»' },
    {
      ok: me?.lastAttemptAt ? lastOk : null,
      label: 'Último envío',
      detail: me?.lastAttemptAt ? `${ago(me.lastAttemptAt, now)} · ${explainPush(me.lastStatus, me.lastError)}` : 'Todavía no se ha enviado nada a este dispositivo',
    },
    {
      ok: diag.reminders === 0 ? null : workerOk,
      label: 'Recordatorios',
      detail: `${diag.reminders ? `${diag.reminders} con hora` : 'Ninguno con hora: ponla en «Tu lista»'} · ${diag.workerLastRunAt ? `revisados ${ago(diag.workerLastRunAt, now)}` : 'el worker no ha pasado nunca'}${!workerOk && diag.workerLastRunAt ? ' (el worker parece parado)' : ''}`,
    },
  ];
  const allOk = rows.every((r) => r.ok !== false);
  return (
    <details className="push-diag" open={!allOk}>
      <summary>Diagnóstico {allOk ? '· todo correcto' : '· hay algo que revisar'}</summary>
      <ul>
        {rows.map((r) => (
          <li key={r.label} className={r.ok === false ? 'bad' : r.ok ? 'ok' : ''}>
            <span aria-hidden>{r.ok === false ? '✕' : r.ok ? '✓' : '·'}</span>
            <span>
              <strong>{r.label}</strong> {r.detail}
            </span>
          </li>
        ))}
      </ul>
      {allOk && lastOk && (
        <p className="muted small">
          Si Apple lo acepta y no lo ves: Ajustes › Notificaciones › Cultus (Permitir, Pantalla bloqueada y Banners), y que ningún modo de Concentración lo silencie.
        </p>
      )}
    </details>
  );
}
