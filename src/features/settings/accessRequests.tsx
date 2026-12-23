import type { ReactNode } from 'react';
import { relative } from '../../lib/relative';
import { GoogleLogo } from '../auth/GoogleLogo';
import { toast, useConfirm } from '../training/ui';
import { ApiError, deviceLabel, useDecideAccess, type AccessAction, type AccessRequest } from './account';

const DECISIONS: Record<AccessAction, { title: string; text: (email: string) => string; button: string; done: (email: string) => string }> = {
  approve: {
    title: 'Permitir acceso',
    text: (email) => `${email} tendrá su propia cuenta en Cultus y podrá entrar con Google. No verá tus datos.`,
    button: 'Permitir',
    done: (email) => `Acceso permitido a ${email}`,
  },
  reject: {
    title: 'Denegar acceso',
    text: (email) => `${email} no podrá entrar. Queda en «Ver denegadas» y puedes permitirle el acceso cuando quieras.`,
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

/** Botones para decidir una solicitud, con confirmación. `onConfirm` cierra el panel que los contiene: taparía el aviso del resultado. */
export function useAccessDecision(onConfirm?: () => void) {
  const decide = useDecideAccess();
  const confirm = useConfirm();

  async function onDecide(r: AccessRequest, action: AccessAction) {
    const { title, text, button, done } = DECISIONS[action];
    if (!(await confirm.ask(title, text(r.email), button, action === 'approve' || action === 'unblock' ? 'primary' : 'danger'))) return;
    onConfirm?.();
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

  return { actions, node: confirm.node };
}

export function RequestList({ requests, actions }: { requests: AccessRequest[]; actions: (r: AccessRequest) => ReactNode }) {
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
