import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, RefreshCw, Smartphone, Watch } from 'lucide-react';
import { Meter } from '../../ui/Meter';
import { ago, dayLabel, fmtSleep, latestDay, sleepQuality, stressLabel, DEFAULT_STEP_GOAL } from '../fitness/wellness';
import type { useGarminToday } from '../fitness/useGarminToday';
import type { useAppleHealth } from '../health/data';
import { RUN_SHORTCUT_URL, isIphone } from '../health/shortcut';
import { healthSummary, type Reading } from '../health/summary';
import { fmtDate } from '../training/dates';

type Props = { today: string; garmin: ReturnType<typeof useGarminToday>; apple: ReturnType<typeof useAppleHealth>; icon: ReactNode };

const num = (n: number, digits = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: digits });

/** Salud del día juntando Garmin y Apple Salud. Sin ninguna fuente, ofrece conectarlas. */
export function HealthCard({ today, garmin, apple, icon }: Props) {
  if (garmin.loading || apple.loading) return <section className="card ov-health" aria-busy="true" aria-label="Salud" />;
  if (!garmin.connected && !apple.connected)
    return (
      <section className="card stack-sm" aria-labelledby="health-title">
        <h2 id="health-title">Conecta tu salud</h2>
        <p className="muted small">Sueño, pasos, pulso y peso aparecerán aquí cada día.</p>
        <ConnectRow to="/fitness/salud" icon={<Watch size={18} />} label="Garmin" text="Desde tu cuenta de Garmin Connect." />
        <ConnectRow to="/cuenta/salud" icon={<Smartphone size={18} />} label="Salud del iPhone" text="Con un Atajo que envía los datos a NySo’s." />
      </section>
    );

  const s = healthSummary(garmin.rows, apple.rows, today);
  const when = (r: Reading | null) => (r ? dayLabel(r.day, today, fmtDate) : null);
  const sleepRow = s.sleepSeconds?.source === 'garmin' ? garmin.rows.find((r) => r.day === s.sleepSeconds!.day) : undefined;
  const score = sleepRow?.sleepScore ?? null;
  const goal = garmin.rows.find((r) => r.day === s.steps?.day)?.stepGoal ?? DEFAULT_STEP_GOAL;
  const day = latestDay(garmin.rows, today);
  const battery = day?.bodyBatteryCurrent ?? day?.bodyBatteryHigh ?? null;

  const cells: { label: string; value: ReactNode; sub: ReactNode; meter?: number }[] = [
    {
      label: 'Sueño',
      value: s.sleepSeconds ? fmtSleep(s.sleepSeconds.value) : '—',
      sub: s.sleepSeconds ? [when(s.sleepSeconds), score != null && `${score}/100`, score != null && sleepQuality(score, sleepRow!.sleepQualifier)].filter(Boolean).join(' · ') : 'Sin datos',
      meter: score != null ? score / 100 : undefined,
    },
    {
      label: 'Pasos',
      value: s.steps ? num(s.steps.value) : '—',
      sub: s.steps ? `${when(s.steps)} · meta ${num(goal)}` : 'Sin datos',
      meter: s.steps ? s.steps.value / goal : undefined,
    },
  ];
  if (s.restingHr) cells.push({ label: 'Pulso en reposo', value: <>{num(s.restingHr.value)}<small>lpm</small></>, sub: when(s.restingHr) });
  if (s.weightKg) cells.push({ label: 'Peso', value: <>{num(s.weightKg.value, 1)}<small>kg</small></>, sub: when(s.weightKg) });
  if (day && battery != null) cells.push({ label: 'Body Battery', value: battery, sub: dayLabel(day.day, today, fmtDate) });
  if (day?.stressAvg != null) cells.push({ label: 'Estrés', value: day.stressAvg, sub: [dayLabel(day.day, today, fmtDate), stressLabel(day.stressAvg)].join(' · ') });

  const updated = [
    garmin.connected && `Garmin ${garmin.syncing ? 'sincronizando…' : garmin.lastSyncAt ? ago(garmin.lastSyncAt) : 'sin datos aún'}`,
    apple.connected && `iPhone ${apple.lastUsedAt ? ago(apple.lastUsedAt) : 'sin datos aún'}`,
  ].filter(Boolean);

  return (
    <section className="card ov-health" aria-labelledby="health-title">
      <div className="row between">
        <h2 id="health-title" className="row" style={{ gap: 10 }}>
          <span className="tile-icon" aria-hidden="true">
            {icon}
          </span>
          Salud
        </h2>
        <Link to={garmin.connected ? '/fitness/salud' : '/cuenta/salud'} className="muted small ov-more">
          {garmin.connected ? 'Ver detalle' : 'Conexión'}
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <dl className="ov-metrics">
        {cells.map((c) => (
          <div key={c.label}>
            <dt>{c.label}</dt>
            <dd className="tile-value num">{c.value}</dd>
            <dd className="tile-sub">{c.sub}</dd>
            {c.meter != null && (
              <dd>
                <Meter value={c.meter} tone="accent" label={c.label} />
              </dd>
            )}
          </div>
        ))}
      </dl>
      <div className="row between">
        <p className="muted small">{updated.join(' · ')}</p>
        {apple.connected && isIphone() && (
          <a className="button small" href={RUN_SHORTCUT_URL} aria-label="Actualizar desde Salud del iPhone">
            <RefreshCw size={16} aria-hidden="true" /> iPhone
          </a>
        )}
      </div>
    </section>
  );
}

function ConnectRow({ to, icon, label, text }: { to: '/fitness/salud' | '/cuenta/salud'; icon: ReactNode; label: string; text: string }) {
  return (
    <Link to={to} className="row plain ov-connect">
      <span className="tile-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="grow">
        <strong>{label}</strong>
        <span className="muted small block-text">{text}</span>
      </span>
      <ChevronRight size={18} className="muted" aria-hidden="true" />
    </Link>
  );
}
