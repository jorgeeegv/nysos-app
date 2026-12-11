import { useState } from 'react';
import { PushCard } from '../training/reminders/ui';
import { toast, useConfirm } from '../training/ui';
import { useAccounts, useCreateIngestToken, useIngestToken, useNotifySettings, useRevokeIngestToken, useSaveNotifySettings, useSetIngestAccount, type NotifySettings } from '../finance/data';

const INGEST_URL = new URL('/api/finance/ingest', window.location.origin).toString();

/** Ajustes → Finanzas: avisos push y conexión con los Atajos de iOS que registran gastos solos. */
export function FinanceAlertsCard() {
  return (
    <>
      <h2>Finanzas</h2>
      <PushCard
        copy={{
          off: { title: 'Avisos de finanzas', text: 'Te avisamos cuando entre un gasto o ingreso desde el iPhone y cuando te acerques al tope del mes.' },
          on: { title: 'Avisos activados', text: 'Este dispositivo recibe los avisos de NySo’s (finanzas y suplementos).' },
        }}
      />
      <NotifyToggles />
      <ShortcutCard />
    </>
  );
}

function NotifyToggles() {
  const settings = useNotifySettings();
  const save = useSaveNotifySettings();
  const s = settings.data;
  if (!s) return settings.isError ? <p className="card muted small">No se pueden cargar los avisos sin conexión.</p> : null;
  const set = (patch: Partial<NotifySettings>) => save.mutate({ ...s, ...patch }, { onError: (e) => toast(e.message) });
  return (
    <div className="card">
      <label className="switch-row">
        <span className="grow">
          <strong>Movimientos nuevos</strong>
          <span className="muted small block-text">Cada gasto o ingreso que entre solo, para revisarlo al momento.</span>
        </span>
        <input type="checkbox" role="switch" checked={s.newTransactions} onChange={(e) => set({ newTransactions: e.target.checked })} />
      </label>
      <label className="switch-row">
        <span className="grow">
          <strong>Presupuesto</strong>
          <span className="muted small block-text">Al llegar al 80 % del tope de gasto y al superarlo. Una vez al mes cada uno.</span>
        </span>
        <input type="checkbox" role="switch" checked={s.budget} onChange={(e) => set({ budget: e.target.checked })} />
      </label>
    </div>
  );
}

/** Token del webhook y pasos para crear la automatización en Atajos. */
function ShortcutCard() {
  const info = useIngestToken();
  const accounts = useAccounts();
  const create = useCreateIngestToken();
  const setAccount = useSetIngestAccount();
  const revoke = useRevokeIngestToken();
  const confirm = useConfirm();
  const [token, setToken] = useState<string | null>(null);
  const [account, setAccountId] = useState<string>('');
  const i = info.data;
  const selected = i?.configured ? (i.defaultAccountId ?? '') : account;

  async function generate() {
    if (i?.configured && !(await confirm.ask('Generar token nuevo', 'El token actual dejará de funcionar y tendrás que pegar el nuevo en tus Atajos.', 'Generar'))) return;
    create.mutate(selected || null, { onSuccess: (r) => setToken(r.token), onError: (e) => toast(e.message) });
  }
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copiado`);
    } catch {
      toast('No se ha podido copiar; mantén pulsado para seleccionarlo');
    }
  }

  return (
    <div className="card stack-sm">
      <strong>Registrar gastos solos con Atajos</strong>
      <p className="muted small">
        Una automatización de Atajos envía cada pago a NySo’s. Entra como «por revisar» y te llega el aviso. Funciona con los pagos de Apple Pay (disparador «Transacción»)
        y con las notificaciones de CaixaBank o Cobee (disparador «Notificación», si tu iOS lo tiene).
      </p>

      <label className="field">
        Cuenta por defecto
        <select
          value={selected}
          onChange={(e) => {
            const v = e.target.value;
            if (i?.configured) setAccount.mutate(v || null, { onError: (err) => toast(err.message) });
            else setAccountId(v);
          }}
        >
          <option value="">{(accounts.data?.length ?? 0) === 1 ? 'La única que tienes' : 'Ninguna (la indica el Atajo)'}</option>
          {accounts.data?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>

      {token ? (
        <div className="stack-sm">
          <p className="small">
            <strong>Cópialo ahora:</strong> no se vuelve a mostrar.
          </p>
          <div className="token-box">{token}</div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="primary grow" onClick={() => void copy(token, 'Token')}>
              Copiar token
            </button>
            <button type="button" className="grow" onClick={() => void copy(INGEST_URL, 'URL')}>
              Copiar URL
            </button>
          </div>
        </div>
      ) : (
        <p className="muted small">
          {i?.configured
            ? `Token activo desde el ${new Date(i.createdAt!).toLocaleDateString('es-ES')}. ${i.lastUsedAt ? `Último uso: ${new Date(i.lastUsedAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Aún no se ha usado.'}`
            : 'Aún no has creado el token.'}
        </p>
      )}

      <details>
        <summary className="small">Cómo crear la automatización</summary>
        <ol className="steps">
          <li>
            Atajos → Automatización → Nueva → <strong>Transacción</strong> (elige tus tarjetas) o <strong>Notificación</strong> (app CaixaBank o Cobee). Marca «Ejecutar
            inmediatamente».
          </li>
          <li>
            Acción <strong>Obtener contenido de URL</strong>: URL <code>{INGEST_URL}</code>, método POST, cabecera <code>Authorization</code> = <code>Bearer</code> + tu token.
          </li>
          <li>
            Cuerpo JSON. Transacción: <code>amount</code> = Importe, <code>merchant</code> = Comercio, <code>card</code> = Tarjeta. Notificación: <code>text</code> = Cuerpo y{' '}
            <code>account</code> = nombre de la cuenta (p. ej. Cobee).
          </li>
          <li>Si el mismo pago llega por los dos lados en 15 minutos, se guarda una sola vez.</li>
        </ol>
      </details>

      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={i?.configured ? 'grow' : 'primary grow'} disabled={create.isPending} onClick={() => void generate()}>
          {i?.configured ? 'Generar token nuevo' : 'Crear token'}
        </button>
        {i?.configured && (
          <button
            type="button"
            className="ghost danger-text"
            disabled={revoke.isPending}
            onClick={async () => {
              if (await confirm.ask('Desconectar Atajos', 'Los Atajos dejarán de poder registrar movimientos hasta que crees otro token.', 'Desconectar')) {
                revoke.mutate(undefined, { onSuccess: () => (setToken(null), toast('Token revocado')) });
              }
            }}
          >
            Desconectar
          </button>
        )}
      </div>
      {confirm.node}
    </div>
  );
}
