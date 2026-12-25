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
import { useReadiness } from './watchToday';
import { ADVICE } from './readiness';
import { ReadinessSheet, ReadinessStrip } from './ReadinessSheet';

/** Entreno de hoy (o descanso). Lo comparten Inicio y Fitness. */
export function TodayHero({ data, today, health, view, slot, next, loading }: { data: TrainingData | null; today: string; health: boolean; view: BlockView | null; slot: ReturnType<typeof weekSummary>['slots'][number] | null; next: ReturnType<typeof weekSummary>['next']; loading: boolean }) {
  if (loading) return <HeroSkeleton />;
  if (!view)
    return (
      <Link to="/entreno" className="card accent fx-hero plain">
        <p className="eyebrow">Entreno</p>
        <div className="fx-hero-title">Prepara tu rutina</div>
        <p className="small">Créala aquí o importa un Excel, y registra cada serie.</p>
      </Link>
    );
  if (slot?.day && slot.week != null) {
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
          <Moon size={18} />
        </span>
      </div>
      <div className="fx-hero-title">Descanso</div>
      {next && (
        <Link className="button block" to="/entreno/sesion/$week/$day" params={{ week: String(next.week), day: String(next.day.index) }}>
          Pendiente: {dayTitle(view.block, next.day)} · {weekTag(next.week)}
        </Link>
      )}
    </section>
  );
}

/** Cruza la noche y el día del reloj con el entreno que toca hoy. Se aplica dentro de la sesión. */
function TodayReadiness({ data, today, enabled, view, week, day }: { data: TrainingData; today: string; enabled: boolean; view: BlockView; week: number; day: PlanDay }) {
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
