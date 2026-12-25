import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import type { TrainingData } from '../training/store';
import { DayActivities } from './DayActivities';
import { dayItems } from './model';
import { useWatchActivities } from './useWatchActivities';

/** Correr, nadar y demás en Fitness: lo de hoy y acceso a configurarlas. */
export function ActivitiesCard({ data, today, health }: { data: TrainingData; today: string; health: boolean }) {
  const { activities } = useWatchActivities(today, health);
  const items = dayItems(data, activities, today);
  return (
    <section className="card stack-sm" aria-labelledby="act-title">
      <Link to="/fitness/actividades" className="row between plain">
        <span>
          <span className="eyebrow block-text">Correr, nadar y más</span>
          <h2 id="act-title">Actividades de hoy</h2>
        </span>
        <ChevronRight size={18} className="muted" aria-hidden="true" />
      </Link>
      {items.length > 0 ? (
        <DayActivities items={items} date={today} />
      ) : data.activities.length > 0 ? (
        <p className="muted small">Hoy no toca ninguna.</p>
      ) : (
        <Link to="/fitness/actividades" className="button block">
          Configurar actividades
        </Link>
      )}
    </section>
  );
}
