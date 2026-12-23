import { useEffect, type ReactNode } from 'react';
import { relative } from '../../lib/relative';
import { GoogleLogo } from '../auth/GoogleLogo';
import { PushCard } from '../training/reminders/ui';
import { toast, useConfirm } from '../training/ui';
import { ApiError, deviceLabel, useAccessRequests, useDecideAccess, type AccessAction, type AccessRequest } from './account';

const PUSH_COPY = {
  off: { title: 'Avisos de solicitudes', text: 'Recibe una notificación en este dispositivo cuando alguien pida acceso.' },
};

const DECISIONS: Record<AccessAction, { title: string; text: (email: string) => string; button: string; done: (email: string) => string }> = {
  approve: {
    title: 'Permitir acceso',
    text: (email) => `${email} tendrá su propia cuenta en Cultus y podrá entrar con Google. No verá tus datos.`,
    button: 'Permitir',
    done: (email) => `Acceso permitido a ${email}`,
  },
  reject: {
    title: 'Denegar acceso',
    text: (email) => `${email} no podrá entrar. Queda en «Denegadas» y puedes permitirle el acceso cuando quieras.`,
    button: 'Denegar',
    done: () => 'Solicitud denegada',
  },
  block: {
    title: 'Bloquear cuenta',
    text: (email) => `${email} no podrá entrar ni pedir acceso, y no podrás permitírselo sin desbloquearla antes.`,
    button: 'Bloquear',
    done: () => 'Cuenta bloqueada',
  },
  unblock: {
    title: 'Desbloquear cuenta',
    text: (email) => `La solicitud de ${email} vuelve a quedar pendiente para que decidas.`,
    button: 'Desbloquear',
    done: () => 'Cuenta desbloqueada',
  },
};

/** Solicitudes de acceso (solo administrador): quien intenta entrar sin usuario espera aquí a que se apruebe. */
export function AccessRequestsCard() {
  const requests = useAccessRequests(true);
  const decide = useDecideAccess();
  const confirm = useConfirm();
  const loaded = requests.isSuccess;
  const pending = requests.data?.filter((r) => r.status === 'pending') ?? [];
  const rejected = requests.data?.filter((r) => r.status === 'rejected') ?? [];
  const blocked = requests.data?.filter((r) => r.status === 'blocked') ?? [];

  // El aviso push abre /cuenta#solicitudes: la sección se pinta después de cargar, así que se lleva a la vista a mano.
  // Con Cuenta ya abierta solo cambia el hash, sin recargar.
  useEffect(() => {
    if (!loaded) return;
    const show = () => {
      if (window.location.hash === '#solicitudes') document.getElementById('solicitudes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    show();
    window.addEventListener('hashchange', show);
    return () => window.removeEventListener('hashchange', show);
  }, [loaded]);

  async function onDecide(r: AccessRequest, action: AccessAction) {
    const { title, text, button, done } = DECISIONS[action];
    if (!(await confirm.ask(title, text(r.email), button, action === 'approve' || action === 'unblock' ? 'primary' : 'danger'))) return;
    decide.mutate(
      { id: r.id, action },
      {
        onSuccess: () => toast(done(r.email)),
        onError: (err) =>
          toast(
            err instanceof ApiError && err.code === 'email_taken'
              ? 'Ya existe un usuario con ese email'
              : err instanceof ApiError && err.code === 'not_found'
                ? 'Esa solicitud ya ha cambiado'
                : 'No se ha podido guardar',
          ),
      },
    );
  }
  const actions = (r: AccessRequest, list: AccessAction[]) => (
    <div className="row">
      {list.map((action) => (
        <button key={action} type="button" className={`small grow${action === 'approve' ? ' primary' : ''}`} disabled={decide.isPending} onClick={() => void onDecide(r, action)}>
          {DECISIONS[action].button}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <h2 id="solicitudes">Solicitudes de acceso</h2>
      <div className="card stack-sm">
        {requests.isPending && <p className="muted small">Cargando…</p>}
        {requests.isError && !requests.data && <p className="muted small">No disponible sin conexión.</p>}
        {loaded && pending.length === 0 && <p className="muted small">Nadie está esperando. Cuando alguien entre por primera vez con Google, aparecerá aquí para que lo valides.</p>}
        <RequestList requests={pending} actions={(r) => actions(r, ['reject', 'block', 'approve'])} />
        {rejected.length > 0 && (
          <details>
            <summary className="muted small">Denegadas ({rejected.length})</summary>
            <RequestList requests={rejected} actions={(r) => actions(r, ['block', 'approve'])} />
          </details>
        )}
        {blocked.length > 0 && (
          <details>
            <summary className="muted small">Bloqueadas ({blocked.length})</summary>
            <RequestList requests={blocked} actions={(r) => actions(r, ['unblock'])} />
          </details>
        )}
      </div>
      <PushCard copy={PUSH_COPY} hideWhenOn />
      {confirm.node}
    </>
  );
}

function RequestList({ requests, actions }: { requests: AccessRequest[]; actions: (r: AccessRequest) => ReactNode }) {
  if (requests.length === 0) return null;
  return (
    <ul className="list compact">
      {requests.map((r) => (
        <li key={r.id} className="stack-sm">
          <Requester request={r} />
          {actions(r)}
        </li>
      ))}
    </ul>
  );
}

function Requester({ request: r }: { request: AccessRequest }) {
  return (
    <span className="break">
      <strong className="row">
        {r.method === 'google' && <GoogleLogo size={14} />}
        {r.email}
      </strong>
      <small className="muted">
        {r.method === 'google' ? 'Con Google' : 'Con contraseña'} · {deviceLabel(r.userAgent)} · {relative(r.lastAttemptAt)}
        {r.attempts > 1 && ` · ${r.attempts} intentos`}
      </small>
    </span>
  );
}
