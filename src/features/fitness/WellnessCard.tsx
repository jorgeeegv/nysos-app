import { Link } from '@tanstack/react-router';
import { BatteryCharging, ChevronRight, Footprints, Moon, Zap } from 'lucide-react';
import type { WatchBrand } from '../settings/watch';
import { WellnessSkeleton } from '../shell/skeletons';
import { SyncButton } from './SyncButton';
import { Ring } from '../../ui/Meter';
import { WEEKDAYS_SHORT, addDaysIso, fmtDate } from '../training/dates';
import { DEFAULT_STEP_GOAL, dayLabel, fmtSleep, ago, hasDayData, latestDay, latestSleep, sleepPhases, sleepQuality, stressLabel, stressMix, type DailyRow } from './wellness';

type Props = {
  brand: WatchBrand;
  rowsLoading: boolean;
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
export function WellnessCard({ brand, rowsLoading, connected, syncing, lastSyncAt, rows, today }: Props) {
  if (rowsLoading) return <WellnessSkeleton />;
  if (!connected)
    return (
      <Link to="/fitness/salud" className="card row between plain">
        <span>
          <strong>Conecta tu reloj</strong>
          <small className="muted block-text">Sueño y pasos de tu Garmin o Xiaomi, cada día.</small>
        </span>
        <ChevronRight size={18} className="muted" aria-hidden="true" />
      </Link>
    );

  const night = latestSleep(rows);
  // Hasta que el reloj sincroniza con Garmin Connect, la ficha de hoy llega vacía: se enseña el último día con datos.
  const hasToday = hasDayData(rows.find((r) => r.day === today));
  const todayRow = latestDay(rows, today);
  const when = todayRow ? dayLabel(todayRow.day, today, fmtDate) : 'hoy';
  const scoreRow = rows.find((r) => r.day === today && r.sleepScore != null) ?? night;
  const scoreWhen = scoreRow ? dayLabel(scoreRow.day, today, fmtDate) : 'hoy';
  const phases = night ? sleepPhases(night) : [];
  const score = night?.sleepScore ?? null;
  const quality = night ? sleepQuality(score, night.sleepQualifier) : null;
  const steps = todayRow?.steps ?? null;
  const goal = todayRow?.stepGoal ?? DEFAULT_STEP_GOAL;
  const todayScore = scoreRow?.sleepScore ?? null;
  const stress = todayRow?.stressAvg ?? null;
  const mix = todayRow ? stressMix(todayRow) : [];
  // Valor más reciente; si Garmin no lo manda, el máximo del día.
  const battery = todayRow?.bodyBatteryCurrent ?? todayRow?.bodyBatteryHigh ?? null;
  const stepPct = steps != null ? Math.round((steps / goal) * 100) : 0;
  const week = lastDays(rows, today, 7);
  const peak = Math.max(goal, ...week.map((d) => d.steps ?? 0));

  return (
    <section className="card wellness" aria-label="Sueño y pasos">
      <Link to="/fitness/sueno" search={{ dia: night?.day }} className="wl-link plain" aria-label="Ver el desglose del sueño">
        <div className="wl-sleep">
          {brand === 'garmin' && (
            <Ring
              value={(score ?? 0) / 100}
              size={84}
              stroke={8}
              accent
              label={score != null ? `Puntuación de sueño ${score} de 100` : 'Sin puntuación de sueño'}
              text={score != null ? String(score) : '—'}
            />
          )}
          <div className="wl-sleep-body">
            <p className="eyebrow">
              <Moon size={12} aria-hidden="true" /> {night && night.day !== today ? `Sueño · ${dayLabel(night.day, today, fmtDate)}` : 'Sueño · anoche'}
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

      {/* Puntuación, estrés y Body Battery son métricas de Garmin. */}
      {brand === 'garmin' && (
        <>
          <Link to="/fitness/sueno" search={{ dia: scoreRow?.day ?? today }} className="wl-link plain" aria-label={`Ver la puntuación de sueño de ${scoreWhen}`}>
            <div className="wl-today">
              <div className="wl-today-head">
                <p className="eyebrow">
                  <Moon size={12} aria-hidden="true" /> Puntuación · {scoreWhen}
                </p>
                <div className="wl-big num">
                  {todayScore ?? '—'}
                  {todayScore != null && <small>/100</small>}
                </div>
                <p className="muted small">{todayScore != null ? (sleepQuality(todayScore, scoreRow?.sleepQualifier ?? null) ?? '') : 'Aún sin puntuar: sincroniza'}</p>
              </div>
              <div className="wl-spark" role="img" aria-label={`Puntuación de sueño de los últimos 7 días: ${week.map((d) => d.score ?? 'sin dato').join(', ')}`}>
                <div className="wl-bars">
                  {week.map((d) => (
                    <i key={d.day} className={[d.day === today ? 'today' : '', (d.score ?? 0) >= 80 ? 'hit' : ''].join(' ')} style={{ height: `${d.score == null ? 6 : Math.max(6, d.score)}%` }} />
                  ))}
                </div>
                <div className="wl-days" aria-hidden="true">
                  {week.map((d) => (
                    <small key={d.day} className={d.day === today ? 'today' : ''}>
                      {d.score ?? '·'}
                    </small>
                  ))}
                </div>
              </div>
            </div>
          </Link>

          <Link to="/fitness/salud" className="wl-link plain" aria-label="Ver estrés y Body Battery en Salud">
            <div className="wl-duo">
              <div className="wl-mini">
                <p className="eyebrow">
                  <Zap size={12} aria-hidden="true" /> Estrés · {when}
                </p>
                <div className="wl-big num">
                  {stress ?? '—'}
                  {stress != null && <small>/100</small>}
                </div>
                <p className="muted small">{stressLabel(stress) ?? 'Sin datos'}</p>
                {mix.length > 0 && (
                  <div className="wl-bar wl-stress" role="img" aria-label={mix.map((m) => `${m.label} ${Math.round(m.pct)}%`).join(', ')}>
                    {mix
                      .filter((m) => m.pct > 0)
                      .map((m) => (
                        <span key={m.key} className={`st-${m.key}`} style={{ flexGrow: m.pct }} />
                      ))}
                  </div>
                )}
              </div>
              <div className="wl-mini">
                <p className="eyebrow">
                  <BatteryCharging size={12} aria-hidden="true" /> Body Battery{when !== 'hoy' ? ` · ${when}` : ''}
                </p>
                <div className="wl-big num">
                  {battery ?? '—'}
                  {battery != null && <small>/100</small>}
                </div>
                <p className="muted small num">
                  {[todayRow?.bodyBatteryCharged != null && `+${todayRow.bodyBatteryCharged}`, todayRow?.bodyBatteryDrained != null && `−${todayRow.bodyBatteryDrained}`].filter(Boolean).join(' · ') || 'Sin datos'}
                </p>
                {battery != null && (
                  <div className="wl-bb" role="img" aria-label={`Body Battery ${battery} de 100${todayRow?.bodyBatteryLow != null && todayRow.bodyBatteryHigh != null ? `, entre ${todayRow.bodyBatteryLow} y ${todayRow.bodyBatteryHigh} ${when}` : ''}`}>
                    {todayRow?.bodyBatteryLow != null && todayRow.bodyBatteryHigh != null && (
                      <em style={{ left: `${todayRow.bodyBatteryLow}%`, width: `${Math.max(2, todayRow.bodyBatteryHigh - todayRow.bodyBatteryLow)}%` }} />
                    )}
                    <span style={{ width: `${battery}%` }} />
                  </div>
                )}
              </div>
            </div>
          </Link>
        </>
      )}

      <Link to="/fitness/salud" className="wl-link plain" aria-label="Ver salud y pasos">
        <div className="wl-steps">
          <div className="wl-steps-head">
            <p className="eyebrow">
              <Footprints size={12} aria-hidden="true" /> Pasos · {when}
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

      {brand === 'garmin' && !hasToday && !syncing && lastSyncAt && (
        <p className="muted small wl-note">Garmin aún no tiene datos de hoy. Sincroniza el reloj en Garmin Connect y vuelve a pulsar Sincronizar.</p>
      )}
      {brand === 'garmin' ? (
        <SyncButton syncing={syncing} lastSyncAt={lastSyncAt} />
      ) : (
        <p className="muted small wl-note">{lastSyncAt ? `Xiaomi · ${ago(lastSyncAt)}. Se actualiza con tu Atajo.` : 'Xiaomi · esperando los primeros datos del Atajo.'}</p>
      )}
    </section>
  );
}

/** Últimos n días hasta hoy, rellenando huecos para que la gráfica no salte. */
function lastDays(rows: DailyRow[], today: string, n: number) {
  const by = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: n }, (_, i) => {
    const day = addDaysIso(today, i - n + 1);
    return { day, steps: by.get(day)?.steps ?? null, score: by.get(day)?.sleepScore ?? null };
  });
}
