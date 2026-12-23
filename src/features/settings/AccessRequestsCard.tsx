import { useEffect } from 'react';
import { relative } from '../../lib/relative';
import { GoogleLogo } from '../auth/GoogleLogo';
import { PushCard } from '../training/reminders/ui';
import { toast, useConfirm } from '../training/ui';
import { ApiError, deviceLabel, useAccessRequests, useDecideAccess, type AccessRequest } from './account';

const PUSH_COPY = {
  off: { title: 'Avisos de solicitudes', text: 'Recibe una notificación en este dispositivo cuando alguien pida acceso.' },
};

/** Solicitudes de acceso (solo administrador): quien intenta entrar sin usuario espera aquí a que se apruebe. */
export function AccessRequestsCard() {
  const requests = useAccessRequests(true);
  const decide = useDecideAccess();
  const confirm = useConfirm();
  const loaded = requests.isSuccess;
  const pending = requests.data?.filter((r) => r.status === 'pending') ?? [];
  const rejected = requests.data?.filter((r) => r.status === 'rejected') ?? [];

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

  async function onDecide(r: AccessRequest, approve: boolean) {
    const ok = approve
      ? await confirm.ask('Permitir acceso', `${r.email} tendrá su propia cuenta en Cultus y podrá entrar${r.method === 'google' ? ' con Google' : ' con la contraseña que eligió'}. No verá tus datos.`, 'Permitir', 'primary')
      : await confirm.ask('Denegar acceso', `${r.email} no podrá entrar ni volver a pedirlo. Puedes cambiar de idea en «Denegadas».`, 'Denegar');
    if (!ok) return;
    decide.mutate(
      { id: r.id, approve },
      {
        onSuccess: () => toast(approve ? `Acceso permitido a ${r.email}` : 'Solicitud denegada'),
        onError: (err) =>
          toast(
            err instanceof ApiError && err.code === 'email_taken'
              ? 'Ya existe un usuario con ese email'
              : err instanceof ApiError && err.code === 'not_found'
                ? 'Esa solicitud ya estaba decidida'
                : 'No se ha podido guardar',
          ),
      },
    );
  }

  return (
    <>
      <h2 id="solicitudes">Solicitudes de acceso</h2>
      <div className="card stack-sm">
        {requests.isPending && <p className="muted small">Cargando…</p>}
        {requests.isError && !requests.data && <p className="muted small">No disponible sin conexión.</p>}
        {loaded && pending.length === 0 && <p className="muted small">Nadie está esperando. Cuando alguien entre por primera vez con Google, aparecerá aquí para que lo valides.</p>}
        {pending.length > 0 && (
          <ul className="list compact">
            {pending.map((r) => (
              <li key={r.id} className="stack-sm">
                <Requester request={r} />
                <div className="row">
                  <button type="button" className="small grow" disabled={decide.isPending} onClick={() => void onDecide(r, false)}>
                    Denegar
                  </button>
                  <button type="button" className="small grow primary" disabled={decide.isPending} onClick={() => void onDecide(r, true)}>
                    Permitir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {rejected.length > 0 && (
          <details>
            <summary className="muted small">Denegadas ({rejected.length})</summary>
            <ul className="list compact">
              {rejected.map((r) => (
                <li key={r.id} className="row between">
                  <Requester request={r} />
                  <button type="button" className="small" disabled={decide.isPending} onClick={() => void onDecide(r, true)}>
                    Permitir
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <PushCard copy={PUSH_COPY} hideWhenOn />
      {confirm.node}
    </>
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
