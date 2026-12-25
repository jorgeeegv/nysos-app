import type { ReactNode } from 'react';
import { Link, type LinkProps } from '@tanstack/react-router';
import { Dumbbell, Footprints, Moon, Wallet } from 'lucide-react';
import { formatCents, formatEuros, formatPct } from '../../lib/money';
import { Meter } from '../../ui/Meter';
import { dayItems, planTitle, targetText } from '../activities/model';
import { sportInfo } from '../activities/sports';
import { useWatchActivities } from '../activities/useWatchActivities';
import { useTransactions } from '../finance/data';
import { TodayReadiness } from '../fitness/TodayHero';
import type { useWatchToday } from '../fitness/watchToday';
import { DEFAULT_STEP_GOAL, dayLabel, fmtSleep } from '../fitness/wellness';
import type { useAppleHealth } from '../health/data';
import { healthSummary } from '../health/summary';
import { DayWorkoutSkeleton } from '../shell/skeletons';
import { fmtDate } from '../training/dates';
import { weekTag } from '../training/excel/notation';
import { dayTitle, startSession, type BlockView, type weekSummary } from '../training/model';
import type { TrainingData } from '../training/store';
import { daySpend } from './day';

type Training = { data: TrainingData | null; view: BlockView | null; week: ReturnType<typeof weekSummary> | null; loading: boolean };
type Health = { watch: ReturnType<typeof useWatchToday>; apple: ReturnType<typeof useAppleHealth> };
type Props = { today: string; /** null: bloque desactivado. */ training: Training | null; health: Health | null; finance: boolean };

/** Resumen del día en una sola tarjeta: entreno, sueño, pasos y gasto de hoy. Cada parte aparece solo si está activa. */
export function DayCard({ today, training, health, finance }: Props) {
  // Sin ninguna fuente conectada, HealthCard ya ofrece conectarla: aquí no se enseñan huecos.
  const showHealth = health && (health.watch.rowsLoading || health.apple.loading || health.watch.connected || health.apple.connected);
  if (!training && !showHealth && !finance) return null;
  return (
    <section className="card ink ov-day" aria-label="Resumen de hoy">
      {training ? <Workout {...training} today={today} health={health != null} /> : <p className="eyebrow">Hoy</p>}
      {(showHealth || finance) && (
        <div className="ov-day-metrics">
          {showHealth && <HealthMetrics {...health} today={today} />}
          {finance && <SpendMetric today={today} />}
        </div>
      )}
    </section>
  );
}

function Workout({ data, view, week, loading, today, health }: Training & { today: string; health: boolean }) {
  const { activities } = useWatchActivities(today, health);
  if (loading) return <DayWorkoutSkeleton />;
  const others = data ? dayItems(data, activities, today) : [];
  if (!view && !others.length)
    return (
      <div className="ov-day-workout">
        <Head eyebrow="Entreno" title="Prepara tu rutina" icon={<Dumbbell size={18} />} />
        <Link to="/entreno" className="button primary block">
          Crear o importar
        </Link>
      </div>
    );

  const slot = week?.slots.find((s) => s.date === today);
  if (view && slot?.day && slot.week != null) {
    const { day, week: w, status } = slot;
    const params = { week: String(w), day: String(day.index) };
    const n = day.exercises.length;
    return (
      <div className="ov-day-workout">
        <Head eyebrow={`Hoy toca · ${weekTag(w)}`} title={dayTitle(view.block, day)} sub={`${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}`} icon={<Dumbbell size={18} />} />
        {status !== 'done' && data && <TodayReadiness data={data} today={today} enabled={health} view={view} week={w} day={day} />}
        <Link to="/entreno/sesion/$week/$day" params={params} className={`button block ${status === 'done' ? '' : 'primary'}`} onClick={status ? undefined : () => startSession(view.block.id, w, day.index, today)}>
          {status === 'done' ? 'Hecho · ver o editar' : status === 'in_progress' ? 'Continuar entrenamiento' : 'Empezar entrenamiento'}
        </Link>
      </div>
    );
  }

  const next = week?.next;
  const Sport = others.length ? sportInfo(others[0]!.plan.sport).icon : Moon;
  return (
    <div className="ov-day-workout">
      {others.length ? (
        <>
          <Head
            eyebrow="Hoy toca"
            title={others.map((i) => planTitle(i.plan)).join(' + ')}
            sub={others.every((i) => i.done) ? 'Hecho' : others.map((i) => targetText(i.plan.sport, i.plan.target)).join(' + ')}
            icon={<Sport size={18} />}
          />
          <Link className="button block" to="/fitness/actividades">
            Ver actividades
          </Link>
        </>
      ) : (
        <Head eyebrow="Hoy" title="Descanso" icon={<Moon size={18} />} />
      )}
      {view && next && (
        <Link className="button block" to="/entreno/sesion/$week/$day" params={{ week: String(next.week), day: String(next.day.index) }}>
          Pendiente: {dayTitle(view.block, next.day)} · {weekTag(next.week)}
        </Link>
      )}
    </div>
  );
}

function Head({ eyebrow, title, sub, icon }: { eyebrow: string; title: string; sub?: string; icon: ReactNode }) {
  return (
    <div className="row between ov-day-head">
      <div className="grow">
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {sub && <p className="tile-sub">{sub}</p>}
      </div>
      <span className="tile-icon" aria-hidden="true">
        {icon}
      </span>
    </div>
  );
}

function HealthMetrics({ watch, apple, today }: Health & { today: string }) {
  const { sleepSeconds: sleep, steps } = healthSummary(watch.rows, apple.rows, today);
  const empty = watch.rowsLoading || apple.loading ? 'Cargando…' : 'Sin datos';
  // Si aún no ha llegado lo de hoy se enseña lo último, diciendo de qué día es.
  const when = (day: string) => (day === today ? null : dayLabel(day, today, fmtDate));
  const sleepRow = sleep?.source === 'garmin' ? watch.rows.find((r) => r.day === sleep.day) : undefined;
  const score = sleepRow?.sleepScore ?? null;
  const goal = watch.rows.find((r) => r.day === steps?.day)?.stepGoal ?? DEFAULT_STEP_GOAL;
  const detail: LinkProps = { to: watch.connected ? '/fitness/salud' : '/cuenta/salud' };
  return (
    <>
      <Metric
        link={sleepRow ? { to: '/fitness/sueno', search: { dia: sleepRow.day } } : detail}
        icon={<Moon size={14} />}
        label="Sueño"
        value={sleep ? fmtSleep(sleep.value) : '—'}
        sub={sleep ? [when(sleep.day), score != null && `${score}/100`].filter(Boolean).join(' · ') || 'anoche' : empty}
        meter={score != null ? score / 100 : undefined}
      />
      <Metric
        link={detail}
        icon={<Footprints size={14} />}
        label="Pasos"
        value={steps ? steps.value.toLocaleString('es-ES', { maximumFractionDigits: 0 }) : '—'}
        sub={steps ? [when(steps.day), formatPct(Math.round((steps.value / goal) * 100) / 100)].filter(Boolean).join(' · ') : empty}
        meter={steps ? steps.value / goal : undefined}
      />
    </>
  );
}

function SpendMetric({ today }: { today: string }) {
  const txs = useTransactions(today.slice(0, 7));
  const spend = txs.data ? daySpend(txs.data, today) : null;
  return (
    <Metric
      link={{ to: '/finanzas/movimientos' }}
      icon={<Wallet size={14} />}
      label="Gasto"
      // Desde 100 € los céntimos no caben en un tercio de pantalla.
      value={spend ? (spend.cents < 100_00 && spend.cents % 100 ? formatCents(spend.cents) : formatEuros(spend.cents)) : '—'}
      sub={spend ? (spend.count ? `${spend.count} ${spend.count === 1 ? 'gasto' : 'gastos'}` : 'Sin gastos') : txs.isLoading ? 'Cargando…' : 'Sin conexión'}
    />
  );
}

function Metric({ link, icon, label, value, sub, meter }: { link: LinkProps; icon: ReactNode; label: string; value: string; sub: string; meter?: number | undefined }) {
  return (
    <Link {...link} className="plain ov-day-metric">
      <span className="tile-sub ov-day-label">
        <span aria-hidden="true">{icon}</span>
        {label}
      </span>
      <span className="num ov-day-value">{value}</span>
      <span className="tile-sub num">{sub}</span>
      {meter != null && <Meter value={meter} label={label} />}
    </Link>
  );
}
