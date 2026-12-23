import { relative } from '../../lib/relative';
import { toast, useConfirm } from '../training/ui';
import { useManagedUsers, useManageUser, type ManagedUser, type UserAction } from './account';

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

/** Usuarios con acceso (solo administrador). El administrador no aparece: no puede bloquearse ni eliminarse. */
export function UsersCard() {
  const users = useManagedUsers();
  const manage = useManageUser();
  const confirm = useConfirm();

  async function run(u: ManagedUser, action: UserAction) {
    const { title, text, button, done } = ACTIONS[action];
    if (!(await confirm.ask(title, text(u), button, action === 'unblock' ? 'primary' : 'danger'))) return;
    manage.mutate({ id: u.id, action }, { onSuccess: () => toast(done(u.email)), onError: () => toast('No se ha podido guardar') });
  }

  return (
    <>
      <h2>Usuarios</h2>
      <div className="card stack-sm">
        {users.isPending && <p className="muted small">Cargando…</p>}
        {users.isError && !users.data && <p className="muted small">No disponible sin conexión.</p>}
        {users.data?.length === 0 && <p className="muted small">Solo tú tienes cuenta. Aquí verás a quien permitas entrar.</p>}
        {!!users.data?.length && (
          <ul className="list compact">
            {users.data.map((u) => (
              <li key={u.id} className="stack-sm">
                <span className="break">
                  <strong>{u.email}</strong>
                  {u.blockedAt && <span className="pill">Bloqueado</span>}
                  <small className="muted block-text">
                    {u.displayName && `${u.displayName} · `}
                    {u.lastSeenAt ? `Última actividad ${relative(u.lastSeenAt)}` : 'Aún no ha entrado'}
                  </small>
                </span>
                <div className="row">
                  {(u.blockedAt ? (['unblock', 'delete'] as const) : (['block', 'delete'] as const)).map((action) => (
                    <button key={action} type="button" className={`small grow${action === 'delete' ? ' danger-text' : ''}`} disabled={manage.isPending} onClick={() => void run(u, action)}>
                      {ACTIONS[action].button}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {confirm.node}
    </>
  );
}
