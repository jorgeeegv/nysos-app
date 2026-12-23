import { Link } from '@tanstack/react-router';
import { Dumbbell, Moon } from 'lucide-react';
import { dayTitle, weekSummary, type BlockView } from '../training/model';
import { weekTag } from '../training/excel/notation';

/** Entreno de hoy (o descanso). Lo comparten Inicio y Fitness. */
export function TodayHero({ view, slot, next, loading }: { view: BlockView | null; slot: ReturnType<typeof weekSummary>['slots'][number] | null; next: ReturnType<typeof weekSummary>['next']; loading: boolean }) {
  if (loading) return <section className="card ink fx-hero" aria-busy="true" />;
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
    const sub = dayTitle(view.block, slot.day).replace(slot.day.label, '').replace(/^ · /, '');
    return (
      <section className="card ink fx-hero" aria-label="Entreno de hoy">
        <div className="row between">
          <p className="eyebrow">Hoy toca · {weekTag(slot.week)}</p>
          <span className="tile-icon" aria-hidden="true">
            <Dumbbell size={18} />
          </span>
        </div>
        <div className="fx-hero-title">{slot.day.label}</div>
        <p className="tile-sub">
          {sub ? `${sub} · ` : ''}
          {slot.day.exercises.length} ejercicios
        </p>
        <Link className={`button block ${done ? '' : 'primary'}`} to="/entreno/sesion/$week/$day" params={{ week: String(slot.week), day: String(slot.day.index) }}>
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
