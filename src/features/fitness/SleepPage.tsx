import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Activity, BatteryCharging, ChevronLeft, ChevronRight, HeartPulse, Moon, Waves, Wind, Zap, BedDouble, AlarmClock } from 'lucide-react';
import { api } from '../../api/client';
import { Ring } from '../../ui/Meter';
import { SubHeader } from '../../ui/Tile';
import { fmtDate, localIso } from '../training/dates';
import { SleepSkeleton } from '../shell/skeletons';
import { useGarminAutoSync } from './useGarminAutoSync';
import { SyncButton } from './SyncButton';
import { FACTOR_LABEL, FACTOR_ORDER, breathLabel, fmtDur, hrvLabel, isoDay, phaseRows, qualifierLabel, qualifierTone, type SleepDetail } from './sleep';
import { useWatchStatus } from '../settings/watch';
import { keepUntilSynced } from './garminQuery';

export function SleepPage({ day }: { day?: string }) {
  const { brand, loading, syncing, lastSyncAt } = useWatchStatus();
  useGarminAutoSync(!loading && brand === 'garmin');
  const today = localIso();
  const current = day && day <= today ? day : today;
  const q = useQuery({
    // Con lastSyncAt en la clave, al terminar una sync se vuelve a pedir la noche.
    queryKey: ['training-sleep', current, lastSyncAt],
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, ['training-sleep', current, lastSyncAt]),
    queryFn: async () => {
      const { data, response } = await api.GET('/training/sleep', { params: { query: { day: current } } });
      if (response.status === 404) return null;
      return (data as SleepDetail | undefined) ?? null;
    },
    staleTime: 5 * 60_000,
  });
  const d = q.data;

  return (
    <section className="stack sleep">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow={current === today ? 'Anoche' : fmtDate(current, { weekday: 'long', day: 'numeric', month: 'long' })} title="Sueño">
        {brand === 'garmin' && <SyncButton compact syncing={syncing} lastSyncAt={lastSyncAt} />}
      </SubHeader>

      <nav className="sl-days" aria-label="Cambiar de noche">
        <Link className="sl-day-btn" to="/fitness/sueno" search={{ dia: isoDay(current, -1) }} aria-label="Noche anterior">
          <ChevronLeft size={20} />
        </Link>
        <span className="sl-day-label">{fmtDate(current, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        {current < today ? (
          <Link className="sl-day-btn" to="/fitness/sueno" search={{ dia: isoDay(current, 1) }} aria-label="Noche siguiente">
            <ChevronRight size={20} />
          </Link>
        ) : (
          <span className="sl-day-btn off" aria-hidden="true">
            <ChevronRight size={20} />
          </span>
        )}
      </nav>

      {loading || q.isLoading ? (
        <SleepSkeleton />
      ) : !d || (d.score == null && !d.durationSeconds) ? (
        <section className="card stack-sm">
          <h2>Sin datos de esta noche</h2>
          <p className="muted small">{brand === 'garmin' ? 'Garmin aún no la ha enviado o no llevabas el reloj. Se actualiza al abrir Fitness.' : 'Tu Atajo aún no la ha enviado o no llevabas el reloj.'}</p>
        </section>
      ) : (
        <SleepBody d={d} />
      )}
    </section>
  );
}

function SleepBody({ d }: { d: SleepDetail }) {
  const phases = phaseRows(d);
  const factors = FACTOR_ORDER.map((k) => d.factors.find((f) => f.key === k)).filter((f) => f != null);
  // Un Xiaomi solo manda horas y fases: sin mediciones nocturnas no se pinta una rejilla vacía.
  const hasBody = [d.heartRate.avg, d.hrv.avg, d.respiration.avg, d.spo2.avg, d.stress.avg, d.bodyBattery.charged, d.awakeCount].some((v) => v != null);
  const needPct = d.durationSeconds && d.needSeconds ? Math.round((d.durationSeconds / d.needSeconds) * 100) : null;

  return (
    <>
      <section className="card ink sl-hero" aria-label="Resumen de la noche">
        {d.score != null && <Ring value={d.score / 100} size={124} stroke={11} accent label={`Puntuación de sueño ${d.score} de 100`} text={String(d.score)} />}
        <div className="sl-hero-body">
          {qualifierLabel(d.qualifier) && <span className={`q-chip ${qualifierTone(d.qualifier)}`}>{qualifierLabel(d.qualifier)}</span>}
          <div className="sl-dur num">{fmtDur(d.durationSeconds)}</div>
          <p className="sl-sub num">
            {d.needSeconds ? `de ${fmtDur(d.needSeconds)} que necesitabas` : 'dormido'}
            {needPct != null && ` · ${needPct}%`}
          </p>
          {d.start && d.end && (
            <p className="sl-sub num">
              <Moon size={13} aria-hidden="true" /> {d.start} – {d.end}
              {d.napSeconds ? ` · siesta ${fmtDur(d.napSeconds)}` : ''}
            </p>
          )}
        </div>
      </section>

      {phases.length > 0 && (
        <section className="card stack-sm" aria-labelledby="ph-title">
          <div className="row between">
            <h2 id="ph-title">Fases</h2>
            {phases.some((p) => p.ideal) && <span className="muted small">Banda = rango ideal</span>}
          </div>
          <div className="wl-bar sl-stack" role="img" aria-label={phases.map((p) => `${p.label} ${fmtDur(p.seconds)}`).join(', ')}>
            {phases.filter((p) => p.seconds > 0).map((p) => (
              <span key={p.key} className={`ph-${p.key}`} style={{ flexGrow: p.seconds }} />
            ))}
          </div>
          <ul className="sl-phases">
            {phases.map((p) => (
              <li key={p.key}>
                <div className="row between">
                  <span className="sl-ph-name">
                    <i className={`ph-${p.key}`} aria-hidden="true" />
                    {p.label}
                  </span>
                  <span className="num">
                    <b>{fmtDur(p.seconds)}</b> <span className="muted">· {Math.round(p.pct)}%</span>
                  </span>
                </div>
                <div className="sl-track" aria-hidden="true">
                  {p.ideal && <em className="sl-ideal" style={{ left: `${p.ideal.from}%`, width: `${Math.max(1, p.ideal.to - p.ideal.from)}%` }} />}
                  <span className={`sl-fill ph-${p.key}`} style={{ width: `${Math.min(100, p.pct)}%` }} />
                </div>
                {(p.ideal || p.qualifier) && (
                  <small className="muted">
                    {p.ideal ? `Ideal ${Math.round(p.ideal.from)}–${Math.round(p.ideal.to)}%` : ''}
                    {p.qualifier && qualifierLabel(p.qualifier) ? ` · ${qualifierLabel(p.qualifier)}` : ''}
                  </small>
                )}
              </li>
            ))}
          </ul>
          {d.phases.remCapable === false && <p className="muted small">Tu reloj no mide REM: Garmin lo estima.</p>}
        </section>
      )}

      {factors.length > 0 && (
        <section className="card stack-sm" aria-labelledby="fx-title">
          <h2 id="fx-title">Calidad del sueño</h2>
          <p className="muted small">Lo que pesa en tu puntuación de Garmin.</p>
          <ul className="sl-factors">
            {factors.map((f) => (
              <li key={f.key}>
                <span className="grow">
                  <strong>{FACTOR_LABEL[f.key].label}</strong>
                  <small>{FACTOR_LABEL[f.key].hint}</small>
                </span>
                {f.value != null && <span className="num sl-fval">{f.value}</span>}
                {qualifierLabel(f.qualifier) && <span className={`q-chip ${qualifierTone(f.qualifier)}`}>{qualifierLabel(f.qualifier)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasBody && (
        <section aria-labelledby="body-title" className="stack-sm">
          <h2 id="body-title" className="sl-section-title">
            Tu cuerpo esta noche
          </h2>
          <div className="sl-grid">
            <Metric icon={<HeartPulse size={16} />} label="FC media" value={d.heartRate.avg} unit="ppm" sub={[d.heartRate.resting != null && `reposo ${d.heartRate.resting}`, d.heartRate.resting7d != null && `7 d ${d.heartRate.resting7d}`].filter(Boolean).join(' · ')} />
            <Metric icon={<Activity size={16} />} label="HRV" value={d.hrv.avg} unit="ms" sub={[hrvLabel(d.hrv.status), d.hrv.baselineLow != null && d.hrv.baselineHigh != null && `base ${d.hrv.baselineLow}–${d.hrv.baselineHigh}`].filter(Boolean).join(' · ')}>
              {d.hrv.series.length > 2 && <Spark points={d.hrv.series} band={d.hrv.baselineLow != null && d.hrv.baselineHigh != null ? [d.hrv.baselineLow, d.hrv.baselineHigh] : null} label="HRV durante la noche" />}
            </Metric>
            <Metric icon={<Wind size={16} />} label="Respiración" value={d.respiration.avg} unit="rpm" sub={d.respiration.min != null && d.respiration.max != null ? `${d.respiration.min}–${d.respiration.max} rpm` : ''} />
            <Metric icon={<Waves size={16} />} label="SpO₂" value={d.spo2.avg} unit="%" sub={[d.spo2.min != null && `mín ${d.spo2.min}%`, breathLabel(d.breathingDisruption) && `alteraciones: ${breathLabel(d.breathingDisruption)!.toLowerCase()}`].filter(Boolean).join(' · ')} />
            <Metric icon={<Zap size={16} />} label="Estrés" value={d.stress.avg != null ? Math.round(d.stress.avg) : null} unit="/100" sub={d.stress.avg != null ? (d.stress.avg < 25 ? 'En reposo' : d.stress.avg < 50 ? 'Bajo' : 'Alto') : ''} />
            <Metric icon={<BatteryCharging size={16} />} label="Body Battery" value={d.bodyBattery.charged != null ? `+${d.bodyBattery.charged}` : null} unit="" sub={d.bodyBattery.atWake != null ? `${d.bodyBattery.atWake} al despertar` : ''} />
            <Metric icon={<AlarmClock size={16} />} label="Despertares" value={d.awakeCount} unit="" sub={d.phases.awake != null ? `${fmtDur(d.phases.awake)} despierto` : ''} />
            {d.hrv.high5m != null && <Metric icon={<Activity size={16} />} label="HRV pico" value={d.hrv.high5m} unit="ms" sub={d.hrv.weeklyAvg != null ? `media 7 d ${d.hrv.weeklyAvg} ms` : 'mejor tramo de 5 min'} />}
          </div>
        </section>
      )}

      {(d.recommendedBedtime || d.optimalWindow) && (
        <section className="card accent sl-tip" aria-label="Recomendación">
          <BedDouble size={22} aria-hidden="true" />
          <div>
            {d.recommendedBedtime && (
              <p>
                <b>Acuéstate hoy entre {d.recommendedBedtime.start} y {d.recommendedBedtime.end}</b>
              </p>
            )}
            {d.optimalWindow && (
              <p className="small">
                Tu ventana óptima de sueño: {d.optimalWindow.start} – {d.optimalWindow.end}
              </p>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function Metric({ icon, label, value, unit, sub, children }: { icon: ReactNode; label: string; value: number | string | null; unit: string; sub?: string; children?: ReactNode }) {
  return (
    <div className={`card sl-metric ${value == null ? 'empty' : ''}`}>
      <span className="sl-m-head">
        {icon}
        {label}
      </span>
      <b className="num">
        {value == null ? '—' : typeof value === 'number' ? value.toLocaleString('es-ES') : value}
        {value != null && unit && <small>{unit}</small>}
      </b>
      {children}
      {sub && <small className="muted">{sub}</small>}
    </div>
  );
}

/** Línea mínima en SVG (sin librería): la HRV de la noche con la banda de su línea base. */
function Spark({ points, band, label }: { points: [number, number][]; band: [number, number] | null; label: string }) {
  const W = 120;
  const H = 32;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]).concat(band ?? []);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs) || x0 + 1;
  const y0 = Math.min(...ys) * 0.95;
  const y1 = Math.max(...ys) * 1.05;
  const X = (x: number) => ((x - x0) / (x1 - x0 || 1)) * W;
  const Y = (y: number) => H - ((y - y0) / (y1 - y0 || 1)) * H;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  return (
    <svg className="sl-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      {band && <rect x="0" width={W} y={Y(band[1])} height={Math.max(1, Y(band[0]) - Y(band[1]))} className="band" />}
      <path d={d} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
