import { Link } from '@tanstack/react-router';
import { ChevronRight, Footprints, Moon, RefreshCw } from 'lucide-react';
import { Ring } from '../../ui/Meter';
import { WEEKDAYS_SHORT, addDaysIso, fmtDate } from '../training/dates';
import { DEFAULT_STEP_GOAL, ago, fmtSleep, latestSleep, sleepPhases, sleepQuality, type DailyRow } from './wellness';

type Props = {
  loading: boolean;
  connected: boolean;
  syncing: boolean;
  lastSyncAt: string | null;
  rows: DailyRow[];
  today: string;
};

/**
 * Sueño (puntuación de Garmin + fases) y pasos de hoy en una sola tarjeta, entre el bloque de Hoy y los accesos.
 * Mobile first: cabe en 320 px (iPhone SE) sin recortar cifras.
 */
export function WellnessCard({ loading, connected, syncing, lastSyncAt, rows, today }: Props) {
  if (loading) return <section className="card wellness" aria-busy="true" aria-label="Sueño y pasos" />;
  if (!connected)
    return (
      <Link to="/fitness/salud" className="card row between plain">
        <span>
          <strong>Conecta Garmin</strong>
          <small className="muted block-text">Puntuación de sueño y pasos de tu reloj, cada día.</small>
        </span>
        <ChevronRight size={18} className="muted" aria-hidden="true" />
      </Link>
    );

  const night = latestSleep(rows);
  const todayRow = rows.find((r) => r.day === today) ?? null;
  const phases = night ? sleepPhases(night) : [];
  const score = night?.sleepScore ?? null;
  const quality = night ? sleepQuality(score, night.sleepQualifier) : null;
  const steps = todayRow?.steps ?? null;
  const goal = todayRow?.stepGoal ?? DEFAULT_STEP_GOAL;
  const stepPct = steps != null ? Math.round((steps / goal) * 100) : 0;
  const week = lastDays(rows, today, 7);
  const peak = Math.max(goal, ...week.map((d) => d.steps ?? 0));

  return (
    <section className="card wellness" aria-label="Sueño y pasos">
      <Link to="/fitness/sueno" search={{ dia: night?.day }} className="wl-link plain" aria-label="Ver el desglose del sueño">
        <div className="wl-sleep">
          <Ring
            value={(score ?? 0) / 100}
            size={84}
            stroke={8}
            accent
            label={score != null ? `Puntuación de sueño ${score} de 100` : 'Sin puntuación de sueño'}
            text={score != null ? String(score) : '—'}
          />
          <div className="wl-sleep-body">
            <p className="eyebrow">
              <Moon size={12} aria-hidden="true" /> {night && night.day !== today ? `Sueño · ${fmtDate(night.day)}` : 'Sueño · anoche'}
            </p>
            <div className="wl-big num">{night?.sleepSeconds ? fmtSleep(night.sleepSeconds) : '—'}</div>
            <p className="muted small num">{[quality, night?.sleepStart && night.sleepEnd ? `${night.sleepStart} – ${night.sleepEnd}` : null].filter(Boolean).join(' · ') || 'Sin datos de anoche'}</p>
          </div>
        </div>

        {phases.length > 0 && (
          <div className="wl-phases">
            <div className="wl-bar" role="img" aria-label={phases.map((p) => `${p.label} ${fmtSleep(p.seconds)}`).join(', ')}>
              {phases
                .filter((p) => p.share > 0)
                .map((p) => (
                  <span key={p.key} className={`ph-${p.key}`} style={{ flexGrow: p.share }} />
                ))}
            </div>
            <ul className="wl-legend" aria-hidden="true">
              {phases.map((p) => (
                <li key={p.key}>
                  <i className={`ph-${p.key}`} />
                  {p.label} <b className="num">{fmtSleep(p.seconds)}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Link>

      <Link to="/fitness/salud" className="wl-link plain" aria-label="Ver salud y pasos">
        <div className="wl-steps">
          <div className="wl-steps-head">
            <p className="eyebrow">
              <Footprints size={12} aria-hidden="true" /> Pasos · hoy
            </p>
            <div className="wl-big num">{steps != null ? steps.toLocaleString('es-ES') : '—'}</div>
            <p className="muted small num">
              {stepPct}% de {goal.toLocaleString('es-ES')}
            </p>
          </div>
          <div className="wl-spark" role="img" aria-label={`Pasos de los últimos 7 días: ${week.map((d) => (d.steps ?? 0).toLocaleString('es-ES')).join(', ')}`}>
            <div className="wl-bars">
              <em className="wl-goal" style={{ bottom: `${(goal / peak) * 100}%` }} />
              {week.map((d) => (
                <i
                  key={d.day}
                  className={[d.day === today ? 'today' : '', (d.steps ?? 0) >= goal ? 'hit' : ''].join(' ')}
                  style={{
                    height: `${Math.max(6, ((d.steps ?? 0) / peak) * 100)}%`,
                  }}
                />
              ))}
            </div>
            <div className="wl-days" aria-hidden="true">
              {week.map((d) => (
                <small key={d.day} className={d.day === today ? 'today' : ''}>
                  {WEEKDAYS_SHORT[(new Date(`${d.day}T12:00`).getDay() + 6) % 7]}
                </small>
              ))}
            </div>
          </div>
        </div>
      </Link>

      <p className="wl-sync muted small" aria-live="polite">
        <RefreshCw size={12} className={syncing ? 'spin' : ''} aria-hidden="true" />
        {syncing ? 'Sincronizando con Garmin…' : lastSyncAt ? `Garmin · ${ago(lastSyncAt)}` : 'Garmin · pendiente'}
      </p>
    </section>
  );
}

/** Últimos n días hasta hoy, rellenando huecos para que la gráfica no salte. */
function lastDays(rows: DailyRow[], today: string, n: number) {
  const by = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: n }, (_, i) => {
    const day = addDaysIso(today, i - n + 1);
    return { day, steps: by.get(day)?.steps ?? null };
  });
}
