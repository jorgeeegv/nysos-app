import { useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import { fmtDate } from '../training/dates';
import { toast } from '../training/ui';
import { GARMIN_KEY_URL, garminErrorText, useGarminStatus, useSaveGarminKey } from './garmin';

/** Cuenta → Garmin: la clave guardada no se muestra nunca, solo se puede cambiar. */
export function GarminCard() {
  const status = useGarminStatus();
  const [changing, setChanging] = useState(false);
  const s = status.data;

  return (
    <>
      <h2>Garmin</h2>
      {status.isPending && <p className="card muted small">Cargando…</p>}
      {!status.isPending && !s && <p className="card muted small">No disponible sin conexión.</p>}
      {s && (!s.connected || changing) && (
        <GarminKeyForm replacing={s.connected} onDone={() => setChanging(false)} onCancel={s.connected ? () => setChanging(false) : undefined} />
      )}
      {s?.connected && !changing && (
        <div className="card stack-sm">
          <div className="row between">
            <strong>Clave de API</strong>
            <span className="pill done">Guardada</span>
          </div>
          <p className="muted small">
            <span aria-hidden="true">•••••••••••• · </span>
            {s.keyExpiresAt ? `Caduca el ${fmtDate(s.keyExpiresAt.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Sin fecha de caducidad anotada.'} Por seguridad no se puede ver, solo
            cambiar.
          </p>
          {s.lastError && !s.syncing && (
            <p role="alert" className="error small">
              {garminErrorText(s.lastError)}
            </p>
          )}
          <button type="button" onClick={() => setChanging(true)}>
            Cambiar clave
          </button>
        </div>
      )}
    </>
  );
}

/** Campo para pegar la clave, con el enlace para crearla y la guía justo debajo. */
export function GarminKeyForm({ replacing = false, onDone, onCancel }: { replacing?: boolean; onDone?: () => void; onCancel?: () => void }) {
  const save = useSaveGarminKey();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    save.mutate(
      { apiKey: String(f.get('apiKey')).trim(), keyExpiresOn: String(f.get('expires') || '') || null },
      {
        onSuccess: () => {
          form.reset();
          toast(replacing ? 'Clave de Garmin cambiada' : 'Garmin conectado');
          onDone?.();
        },
      },
    );
  }

  return (
    <form className="card stack-sm" onSubmit={onSubmit}>
      <label className="field">
        {replacing ? 'Clave nueva' : 'Tu clave de API de Garmin'}
        <input name="apiKey" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} required minLength={10} maxLength={4096} placeholder="Pega aquí la clave" />
      </label>
      <a className="row small" href={GARMIN_KEY_URL} target="_blank" rel="noreferrer">
        Crear la clave en Garmin Connect <ExternalLink size={14} aria-hidden="true" />
      </a>
      <details className="shortcut-guide" open={!replacing}>
        <summary>Cómo conseguirla, paso a paso</summary>
        <ol className="steps">
          <li>Abre el enlace de arriba e inicia sesión con la cuenta de Garmin que usa tu reloj.</li>
          <li>
            Pulsa <strong>Create Key</strong> (Crear clave) y acepta las condiciones.
          </li>
          <li>
            Elige cuánto quieres que dure y pulsa <strong>Create</strong>. Al caducar tendrás que crear otra.
          </li>
          <li>Copia la clave en ese momento: Garmin solo la enseña una vez.</li>
          <li>
            Vuelve aquí, pégala en el campo y pulsa <strong>{replacing ? 'Cambiar clave' : 'Conectar'}</strong>.
          </li>
        </ol>
      </details>
      <label className="field">
        Fecha de caducidad (opcional)
        <input name="expires" type="date" />
      </label>
      <p className="muted small">Se comprueba con Garmin y se guarda cifrada en tu cuenta. Después nadie puede verla en la app, solo cambiarla.</p>
      {save.isError && (
        <p role="alert" className="error small">
          {save.error.message}
        </p>
      )}
      <div className="row">
        {onCancel && (
          <button type="button" className="grow" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className="grow primary" disabled={save.isPending}>
          {save.isPending ? 'Comprobando con Garmin…' : replacing ? 'Cambiar clave' : 'Conectar'}
        </button>
      </div>
    </form>
  );
}
