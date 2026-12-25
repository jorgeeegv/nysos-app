import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { SubHeader } from '../../../ui/Tile';
import { TrainingSkeleton } from '../../shell/skeletons';
import { Check, X } from 'lucide-react';
import { useTrainingStore } from '../store';
import { fmtDate, localIso } from '../dates';
import { toast } from '../ui';
import { setIntake } from './sync';
import type { ReminderSearch } from './search';

/**
 * Se abre al pulsar el aviso. iOS no permite botones en las notificaciones de una web app, así que aquí se marca
 * con un toque. En Android/escritorio los botones del aviso llegan como ?accion= y se aplican solos.
 */
export function ReminderPage({ search }: { search: ReminderSearch }) {
  const store = useTrainingStore();
  const navigate = useNavigate();
  const day = search.dia ?? localIso();
  const ids = useMemo(() => (search.ids ?? '').split(',').filter(Boolean), [search.ids]);
  const applied = useRef(false);

  const data = store.status === 'ready' ? store.data : null;
  const supplements = data?.supplements;
  const items = useMemo(() => (supplements ?? []).filter((s) => (ids.length ? ids.includes(s.id) : Boolean(s.reminder))), [supplements, ids]);
  const taken = new Set(data?.intakes[day] ?? []);
  const allDone = items.length > 0 && items.every((s) => taken.has(s.id));

  useEffect(() => {
    if (!data || applied.current || !search.accion) return;
    applied.current = true;
    for (const s of items) setIntake(day, s.id, search.accion === 'taken');
    toast(search.accion === 'taken' ? 'Marcado como tomado' : 'Marcado como no tomado');
    void navigate({ to: '/fitness', replace: true });
  }, [data, items, day, search.accion, navigate]);

  if (store.status !== 'ready') return <TrainingSkeleton path="/entreno/recordatorio" />;

  const finish = (text: string) => {
    toast(text);
    void navigate({ to: '/fitness', replace: true });
  };

  return (
    <section className="stack training reminder-page">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow={day === localIso() ? 'Hoy' : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })} title="¿Lo has tomado?" />

      {items.length === 0 ? (
        <p className="muted">Este suplemento ya no está en tu lista.</p>
      ) : (
        <ul className="stack-sm reminder-list">
          {items.map((s) => {
            const on = taken.has(s.id);
            return (
              <li key={s.id} className={`card reminder-item ${on ? 'is-taken' : ''}`}>
                <span className="emoji" aria-hidden>
                  {s.emoji}
                </span>
                <div className="grow">
                  <strong>{s.name}</strong>
                  <p className="muted small">{[s.dose, s.reminder && `aviso ${s.reminder}`].filter(Boolean).join(' · ') || ' '}</p>
                </div>
                {items.length > 1 && (
                  <div className="reminder-choice" role="group" aria-label={s.name}>
                    <button type="button" className="small ghost" aria-label={`${s.name}: no tomado`} onClick={() => setIntake(day, s.id, false)}>
                      <X size={18} />
                    </button>
                    <button type="button" className="small check" aria-pressed={on} aria-label={`${s.name}: tomado`} onClick={() => setIntake(day, s.id, true)}>
                      <Check size={18} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {items.length > 0 && (
        <div className="sheet-actions reminder-actions">
          {!allDone && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                for (const s of items) setIntake(day, s.id, true);
                finish(items.length > 1 ? 'Todo tomado' : 'Marcado como tomado');
              }}
            >
              {items.length > 1 ? 'Tomados todos' : 'Tomado'}
            </button>
          )}
          <button type="button" className={allDone ? 'primary' : 'ghost'} onClick={() => finish(allDone ? 'Guardado' : 'De acuerdo, sin tomar')}>
            {allDone ? 'Listo' : items.length > 1 ? 'Ahora no' : 'No lo he tomado'}
          </button>
        </div>
      )}
    </section>
  );
}
