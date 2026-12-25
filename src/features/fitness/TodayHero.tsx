import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@tanstack/react-router';
import { Dumbbell, Moon } from 'lucide-react';
import { HeroSkeleton, StripSkeleton } from '../shell/skeletons';
import { DaySummary } from '../training/DaySummary';
import { weekTag } from '../training/excel/notation';
import type { PlanDay } from '../training/excel/plan';
import { dayTitle, pendingLogs, readinessChanges, startSession, weekSummary, type BlockView } from '../training/model';
import { sessionKey, type TrainingData } from '../training/store';
import { dayItems, planTitle, targetText } from '../activities/model';
import { sportInfo } from '../activities/sports';
import { useWatchActivities } from '../activities/useWatchActivities';
import { useReadiness } from './watchToday';
import { ADVICE } from './readiness';
import { ReadinessSheet, ReadinessStrip } from './ReadinessSheet';

/** Entreno de hoy, la actividad que toque o descanso en Fitness. Inicio lo resume en DayCard. */
export function TodayHero({ data, today, health, view, slot, next, loading }: { data: TrainingData | null; today: string; health: boolean; view: BlockView | null; slot: ReturnType<typeof weekSummary>['slots'][number] | null; next: ReturnType<typeof weekSummary>['next']; loading: boolean }) {
  const { activities } = useWatchActivities(today, health);
  const others = data ? dayItems(data, activities, today) : [];
  const Icon = others.length ? sportInfo(others[0]!.plan.sport).icon : Moon;
  if (loading) return <HeroSkeleton />;
  if (!view && !others.length)
    return (
      <Link to="/entreno" className="card accent fx-hero plain">
        <p className="eyebrow">Entreno</p>
        <div className="fx-hero-title">Prepara tu rutina</div>
        <p className="small">Créala aquí o importa un Excel, y registra cada serie.</p>
      </Link>
    );
  if (view && slot?.day && slot.week != null) {
    const done = slot.status === 'done';
    const { week, day } = { week: slot.week, day: slot.day };
    return (
      <section className="card ink fx-hero" aria-label="Entreno de hoy">
        <div className="row between">
          <p className="eyebrow">Hoy toca · {weekTag(slot.week)}</p>
          <span className="tile-icon" aria-hidden="true">
            <Dumbbell size={18} />
          </span>
        </div>
        <h2 className="fx-hero-title is-day">{dayTitle(view.block, day)}</h2>
        <DaySummary day={day} week={week} />
        {!done && data && <TodayReadiness data={data} today={today} enabled={health} view={view} week={slot.week} day={slot.day} />}
        <Link onClick={slot.status ? undefined : () => startSession(view.block.id, week, day.index, today)} className={`button block ${done ? '' : 'primary'}`} to="/entreno/sesion/$week/$day" params={{ week: String(slot.week), day: String(slot.day.index) }}>
          {done ? 'Hecho · ver o editar' : slot.status === 'in_progress' ? 'Continuar entrenamiento' : 'Empezar entrenamiento'}
        </Link>
      </section>
    );
  }
  return (
    <section className="card ink fx-hero" aria-label="Hoy">
      <div className="row between">
        <p className="eyebrow">Hoy</p>
        <span className="tile-icon" aria-hidden="true">
          <Icon size={18} />
        </span>
      </div>
      {others.length ? (
        <>
          <h2 className="fx-hero-title is-day">{others.map((i) => planTitle(i.plan)).join(' + ')}</h2>
          <p className="tile-sub">{others.every((i) => i.done) ? 'Hecho' : others.map((i) => targetText(i.plan.sport, i.plan.target)).join(' + ')}</p>
          <Link className="button block" to="/fitness/actividades">
            Ver actividades
          </Link>
        </>
      ) : (
        <div className="fx-hero-title">Descanso</div>
      )}
      {view && next && (
        <Link className="button block" to="/entreno/sesion/$week/$day" params={{ week: String(next.week), day: String(next.day.index) }}>
          Pendiente: {dayTitle(view.block, next.day)} · {weekTag(next.week)}
        </Link>
      )}
    </section>
  );
}

/** Cruza la noche y el día del reloj con el entreno que toca hoy. Se aplica dentro de la sesión. */
export function TodayReadiness({ data, today, enabled, view, week, day }: { data: TrainingData; today: string; enabled: boolean; view: BlockView; week: number; day: PlanDay }) {
  const { brand, ready, loading, readiness } = useReadiness(today, enabled);
  const [open, setOpen] = useState(false);
  const applied = view.block.sessions[sessionKey(week, day.index)]?.adjusted;
  if (enabled && loading) return <StripSkeleton />;
  if (!ready) return null;
  if (!readiness) return <p className="tile-sub">Sin datos de esta noche: {brand === 'garmin' ? 'sincroniza Garmin' : 'ejecuta tu Atajo'} para ajustar el entreno.</p>;
  return (
    <>
      <ReadinessStrip level={applied?.level ?? readiness.level} applied={Boolean(applied)} onOpen={() => setOpen(true)} />
      {/* En el body: dentro de la tarjeta oscura heredaría sus colores. */}
      {createPortal(
      <ReadinessSheet open={open} onClose={() => setOpen(false)} readiness={applied ? { ...readiness, ...ADVICE[applied.level] } : readiness} changes={open ? readinessChanges(day, pendingLogs(data, view, week, day), applied?.level ?? readiness.level, applied) : []}>
        <Link className="button primary block" to="/entreno/sesion/$week/$day" params={{ week: String(week), day: String(day.index) }}>
          {applied || readiness.level === 'plan' ? 'Ir al entreno' : 'Ir al entreno para aplicarlo'}
        </Link>
      </ReadinessSheet>,
        document.body,
      )}
    </>
  );
}
