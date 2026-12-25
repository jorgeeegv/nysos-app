import { Link } from '@tanstack/react-router';
import { ChevronRight, HeartPulse } from 'lucide-react';
import { Txt } from '../../ui/Skeleton';
import { ago } from '../fitness/wellness';
import { useAppleHealthStatus } from './data';

/** Cuenta › Salud del iPhone: estado y acceso a la pantalla de conexión. */
export function AppleHealthLink() {
  const { data, isLoading, isError } = useAppleHealthStatus();
  const text = isError ? 'Sin conexión' : !data?.configured ? 'Trae sueño, pasos, peso y pulso a Cultus.' : data.lastUsedAt ? `Conectada · actualizada ${ago(data.lastUsedAt)}` : 'Falta ejecutar el Atajo por primera vez.';
  return (
    <>
      <h2>Salud del iPhone</h2>
      <Link to="/cuenta/salud" className="card row between plain">
        <span className="tile-icon" aria-hidden="true">
          <HeartPulse size={18} />
        </span>
        <span className="grow">
          <strong>Apple Salud</strong>
          <span className="muted small block-text">{isLoading ? <Txt w="85%" /> : text}</span>
        </span>
        <ChevronRight size={18} className="muted" aria-hidden="true" />
      </Link>
    </>
  );
}
