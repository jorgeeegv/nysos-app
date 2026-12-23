import { useEffect, useState } from 'react';
import { fmtClock } from './timer';

/** Cronómetro del entreno y tiempo desde la última serie. Aparte para que el tic no repinte la sesión entera. */
export function SessionTimer({ startedAt, lastSetAt }: { startedAt: number; lastSetAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    // iOS congela los intervalos en segundo plano: al volver se actualiza al momento.
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [startedAt, lastSetAt]);
  return (
    <div className="session-timer">
      <div role="timer" aria-label="Tiempo de entreno">
        <small>Entreno</small>
        <b>{fmtClock(now - startedAt)}</b>
      </div>
      <div role="timer" aria-label="Tiempo desde la última serie" className={lastSetAt == null ? '' : 'on'}>
        <small>Entre series</small>
        <b>{lastSetAt == null ? '—' : fmtClock(now - lastSetAt)}</b>
      </div>
    </div>
  );
}
