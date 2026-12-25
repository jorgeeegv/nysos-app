import { useState } from 'react';
import { Check } from 'lucide-react';
import { Sheet, toast } from '../training/ui';
import { activityFacts, logActivity, planTitle, targetAsLog, targetText, unlogActivity, type DayItem } from './model';
import { sportInfo } from './sports';

/** Actividades previstas un día, con su botón de hecho. Las que trae el reloj se marcan solas. */
export function DayActivities({ items, date, future = false }: { items: DayItem[]; date: string; future?: boolean }) {
  const [logging, setLogging] = useState<DayItem | null>(null);
  return (
    <>
      <ul className="act-list">
        {items.map((item) => {
          const { plan, log, activity, done } = item;
          const Icon = sportInfo(plan.sport).icon;
          const title = planTitle(plan);
          const sub = activity
            ? activityFacts(activity)
                .slice(0, 3)
                .map(([, v]) => v)
                .join(' · ')
            : [targetText(plan.sport, plan.target), plan.note].filter(Boolean).join(' · ');
          return (
            <li key={plan.id} className="act-row">
              <span className="tile-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <span className="grow">
                <strong>{title}</strong>
                <small>{sub}</small>
              </span>
              {activity ? (
                <span className="pill done">Del reloj</span>
              ) : future ? null : (
                <button
                  type="button"
                  className={`icon act-check ${done ? 'on' : ''}`}
                  aria-pressed={done}
                  aria-label={`${title}: ${done ? 'hecha, quitar' : 'marcar como hecha'}`}
                  onClick={() => (log ? unlogActivity(plan.id, date) : setLogging(item))}
                >
                  <Check size={20} strokeWidth={2.6} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <Sheet open={logging != null} onClose={() => setLogging(null)} title={logging ? planTitle(logging.plan) : ''}>
        {logging && <LogForm item={logging} date={date} onDone={() => setLogging(null)} />}
      </Sheet>
    </>
  );
}

function LogForm({ item: { plan }, date, onDone }: { item: DayItem; date: string; onDone: () => void }) {
  const { speed } = sportInfo(plan.sport);
  const meters = speed === '100m';
  const planned = targetAsLog(plan.target);
  const [minutes, setMinutes] = useState(planned.minutes ? String(planned.minutes) : '');
  const [distance, setDistance] = useState(planned.meters ? String(meters ? planned.meters : planned.meters / 1000).replace('.', ',') : '');
  const num = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const d = num(distance);
        logActivity({ planId: plan.id, date, sport: plan.sport, focus: plan.focus, minutes: num(minutes), meters: d ? Math.round(meters ? d : d * 1000) : null });
        toast('Actividad registrada');
        onDone();
      }}
    >
      <p className="muted small">Los dos datos son opcionales.</p>
      <div className={speed ? 'act-nums two' : 'act-nums one'}>
        <label className="field">
          Tiempo (min)
          <input inputMode="decimal" value={minutes} maxLength={5} onChange={(e) => setMinutes(e.target.value.replace(/[^\d.,]/g, ''))} />
        </label>
        {speed && (
          <label className="field">
            Distancia ({meters ? 'm' : 'km'})
            <input inputMode="decimal" value={distance} maxLength={7} onChange={(e) => setDistance(e.target.value.replace(/[^\d.,]/g, ''))} />
          </label>
        )}
      </div>
      <div className="sheet-actions">
        <button type="submit" className="primary">
          Marcar como hecha
        </button>
        <button type="button" className="ghost" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
