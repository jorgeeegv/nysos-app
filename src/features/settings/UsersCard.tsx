import { useState } from 'react';
import { SkRows } from '../../ui/Skeleton';
import { relative } from '../../lib/relative';
import { Sheet, toast, useConfirm } from '../training/ui';
import { RequestList, useAccessDecision } from './accessRequests';
import { useAccessRequests, useManagedUsers, useManageUser, type ManagedUser, type UserAction } from './account';

const ACTIONS: Record<UserAction, { title: string; text: (u: ManagedUser) => string; button: string; done: (email: string) => string }> = {
  block: {
    title: 'Bloquear usuario',
    text: (u) => `${u.email} saldrá de todos sus dispositivos y no podrá entrar. Sus datos se conservan por si lo desbloqueas.`,
    button: 'Bloquear',
    done: (email) => `${email} bloqueado`,
  },
  unblock: {
    title: 'Desbloquear usuario',
    text: (u) => `${u.email} podrá volver a entrar y encontrará sus datos como estaban.`,
    button: 'Desbloquear',
    done: (email) => `${email} desbloqueado`,
  },
  delete: {
    title: 'Eliminar usuario',
    text: (u) =>
      `Se borrarán la cuenta de ${u.email} y todos sus datos del servidor. No se puede deshacer. ${u.blockedAt ? 'Seguirá bloqueado: no podrá volver a pedir acceso.' : 'Podrá volver a pedir acceso; si no quieres, bloquéalo antes.'}`,
    button: 'Eliminar',
    done: (email) => `${email} eliminado`,
  },
};

/**
 * Usuarios con acceso (solo administrador). El administrador no aparece: no puede bloquearse ni eliminarse.
 * «Bloqueados» junta a los usuarios bloqueados y las solicitudes bloqueadas: ninguno de los dos puede entrar.
 */
export function UsersCard() {
  const users = useManagedUsers();
  const requests = useAccessRequests(true);
  const manage = useManageUser();
  const confirm = useConfirm();
  const [showBlocked, setShowBlocked] = useState(false);
  const closeBlocked = () => setShowBlocked(false);
  const decision = useAccessDecision(closeBlocked);
  const active = users.data?.filter((u) => !u.blockedAt) ?? [];
  const blocked = users.data?.filter((u) => u.blockedAt) ?? [];
  const blockedRequests = requests.data?.filter((r) => r.status === 'blocked') ?? [];

  async function run(u: ManagedUser, action: UserAction) {
    const { title, text, button, done } = ACTIONS[action];
    if (!(await confirm.ask(title, text(u), button, action === 'unblock' ? 'primary' : 'danger'))) return;
    closeBlocked();
    manage.mutate({ id: u.id, action }, { onSuccess: () => toast(done(u.email)), onError: () => toast('No se ha podido guardar') });
  }
  const list = (items: ManagedUser[], actions: UserAction[]) =>
    items.length > 0 && (
      <ul className="list compact">
        {items.map((u) => (
          <li key={u.id} className="stack-sm">
            <span className="break">
              <strong>{u.email}</strong>
              <small className="muted block-text">
                {u.displayName && `${u.displayName} · `}
                {u.blockedAt ? `Bloqueado ${relative(u.blockedAt)}` : u.lastSeenAt ? `Última actividad ${relative(u.lastSeenAt)}` : 'Aún no ha entrado'}
              </small>
            </span>
            <div className="row">
              {actions.map((action) => (
                <button key={action} type="button" className={`small grow${action === 'delete' ? ' danger-text' : ''}`} disabled={manage.isPending} onClick={() => void run(u, action)}>
                  {ACTIONS[action].button}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <h2>Usuarios</h2>
      <div className="card stack-sm">
        {users.isLoading && <SkRows n={2} className="list compact" end={false} />}
        {!users.isLoading && !users.data && <p className="muted small">No disponible sin conexión.</p>}
        {users.data && active.length === 0 && (
          <p className="muted small">{blocked.length > 0 ? 'Nadie más tiene acceso ahora mismo.' : 'Solo tú tienes cuenta. Aquí verás a quien permitas entrar.'}</p>
        )}
        {list(active, ['block', 'delete'])}
        {users.data && requests.data && (
          <button type="button" className="small" aria-haspopup="dialog" onClick={() => setShowBlocked(true)}>
            Ver bloqueados ({blocked.length + blockedRequests.length})
          </button>
        )}
      </div>
      <Sheet open={showBlocked} onClose={closeBlocked} title="Usuarios bloqueados">
        {blocked.length + blockedRequests.length === 0 && <p className="muted">No has bloqueado a nadie.</p>}
        {list(blocked, ['unblock', 'delete'])}
        {blockedRequests.length > 0 && (
          <>
            {blocked.length > 0 && <h3>Sin cuenta</h3>}
            <RequestList requests={blockedRequests} actions={(r) => decision.actions(r, ['unblock'])} />
          </>
        )}
      </Sheet>
      {confirm.node}
      {decision.node}
    </>
  );
}
