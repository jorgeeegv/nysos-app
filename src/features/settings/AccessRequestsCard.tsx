import { useEffect, useState } from 'react';
import { SkLines } from '../../ui/Skeleton';
import { PushCard } from '../training/reminders/ui';
import { Sheet } from '../training/ui';
import { RequestList, useAccessDecision } from './accessRequests';
import { useAccessRequests } from './account';

const PUSH_COPY = {
  off: { title: 'Avisos de solicitudes', text: 'Recibe una notificación en este dispositivo cuando alguien pida acceso.' },
};

/** Solicitudes de acceso (solo administrador): quien intenta entrar sin usuario espera aquí a que se apruebe. */
export function AccessRequestsCard() {
  const requests = useAccessRequests(true);
  const [showRejected, setShowRejected] = useState(false);
  const { actions, node } = useAccessDecision(() => setShowRejected(false));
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

  return (
    <>
      <h2 id="solicitudes">Solicitudes de acceso</h2>
      <div className="card stack-sm">
        {requests.isLoading && <SkLines />}
        {!requests.isLoading && !requests.data && <p className="muted small">No disponible sin conexión.</p>}
        {loaded && pending.length === 0 && <p className="muted small">Nadie está esperando. Cuando alguien entre por primera vez con Google, aparecerá aquí para que lo valides.</p>}
        <RequestList requests={pending} actions={(r) => actions(r, ['reject', 'block', 'approve'])} />
        {requests.data && (
          <button type="button" className="small" aria-haspopup="dialog" onClick={() => setShowRejected(true)}>
            Ver denegadas ({rejected.length})
          </button>
        )}
      </div>
      <PushCard copy={PUSH_COPY} hideWhenOn />
      <Sheet open={showRejected} onClose={() => setShowRejected(false)} title="Solicitudes denegadas">
        {rejected.length === 0 && <p className="muted">No has denegado ninguna solicitud.</p>}
        <RequestList requests={rejected} actions={(r) => actions(r, ['block', 'approve'])} />
      </Sheet>
      {node}
    </>
  );
}
