import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Copy, Plus, X } from 'lucide-react';
import { SubHeader } from '../../ui/Tile';
import { getLocalUser } from '../../lib/localUser';
import { useTraining } from './TrainingLayout';
import { importBlock } from './model';
import { MAX_DAYS, MAX_WEEKS, buildRoutineXlsx, routineError, routineFromPlan, type Routine, type RoutineDay, type RoutineExercise } from './excel/build';
import { MAX_SETS } from './excel/notation';
import { fmtDate, localIso, mondayOf } from './dates';
import { toast } from './ui';

const newExercise = (): RoutineExercise => ({ name: '', sets: 3, reps: '10', rpe: null });
const newDay = (): RoutineDay => ({ focus: '', exercises: [newExercise()] });
const blank = (): Routine => ({ name: '', weeks: 4, days: [newDay()] });

// El borrador sobrevive a que iOS descargue la app en segundo plano a medio escribir.
const draftKey = () => `nysos/rutina-borrador/${getLocalUser() ?? ''}`;
function readDraft(): Routine {
  try {
    return (JSON.parse(localStorage.getItem(draftKey()) ?? 'null') as Routine | null) ?? blank();
  } catch {
    return blank();
  }
}

/** Crear una rutina sin Excel. Al guardar se genera el .xlsx y se convierte en el bloque en uso. */
export function RoutinePage() {
  const { view } = useTraining();
  const navigate = useNavigate();
  const [routine, setRoutine] = useState(readDraft);
  const [start, setStart] = useState(() => mondayOf(localIso()));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(draftKey(), JSON.stringify(routine));
    } catch {
      /* sin borrador */
    }
  }, [routine]);

  const change = (next: Routine) => {
    setRoutine(next);
    setError(null);
  };
  const setDay = (i: number, day: RoutineDay) => change({ ...routine, days: routine.days.map((d, k) => (k === i ? day : d)) });

  function create() {
    const problem = routineError(routine);
    if (problem) return setError(problem);
    const { fileName, bytes } = buildRoutineXlsx(routine);
    try {
      importBlock(fileName, bytes, start, view?.block ?? null);
    } catch {
      return setError('No se ha podido crear la rutina');
    }
    localStorage.removeItem(draftKey());
    toast('Rutina creada');
    void navigate({ to: '/entreno', replace: true });
  }

  return (
    <section className="stack">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow="Entreno" title="Crear rutina" />

      {view && (
        <button type="button" onClick={() => change(routineFromPlan(view.plan, view.block.subtitles))}>
          <Copy size={18} aria-hidden="true" /> Partir de la rutina actual
        </button>
      )}

      <div className="card stack-sm">
        <label className="field">
          Nombre
          <input value={routine.name} maxLength={60} placeholder="Fuerza, volumen…" onChange={(e) => change({ ...routine, name: e.target.value })} />
        </label>
        <div className="row">
          <label className="field grow">
            Semanas
            <select value={routine.weeks} onChange={(e) => change({ ...routine, weeks: Number(e.target.value) })}>
              {Array.from({ length: MAX_WEEKS }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="field grow">
            Empieza el
            <input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </label>
        </div>
      </div>

      {routine.days.map((day, i) => (
        <DayEditor
          key={i}
          index={i}
          day={day}
          onChange={(d) => setDay(i, d)}
          onRemove={routine.days.length > 1 ? () => change({ ...routine, days: routine.days.filter((_, k) => k !== i) }) : undefined}
        />
      ))}

      {routine.days.length < MAX_DAYS && (
        <button type="button" onClick={() => change({ ...routine, days: [...routine.days, newDay()] })}>
          <Plus size={18} aria-hidden="true" /> Añadir día
        </button>
      )}

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="button" className="primary" onClick={create}>
        Crear rutina
      </button>
      <p className="muted small">
        Desde el {fmtDate(start, { weekday: 'long', day: 'numeric', month: 'long' })}. Qué día de la semana toca cada entreno se cambia luego en Ajustes. La rutina se guarda solo en
        este dispositivo y puedes exportarla a Excel.
      </p>
    </section>
  );
}

function DayEditor({ index, day, onChange, onRemove }: { index: number; day: RoutineDay; onChange: (d: RoutineDay) => void; onRemove?: () => void }) {
  const setExercise = (k: number, e: RoutineExercise) => onChange({ ...day, exercises: day.exercises.map((x, j) => (j === k ? e : x)) });
  return (
    <section className="card stack-sm" aria-labelledby={`dia-${index}`}>
      <div className="row between">
        <h2 id={`dia-${index}`}>Día {index + 1}</h2>
        {onRemove && (
          <button type="button" className="small danger-text" onClick={onRemove}>
            Quitar día
          </button>
        )}
      </div>
      <label className="field">
        Qué se trabaja (opcional)
        <input value={day.focus} maxLength={60} placeholder="Pierna, empuje…" onChange={(e) => onChange({ ...day, focus: e.target.value })} />
      </label>
      <ol className="routine-list">
        {day.exercises.map((e, k) => (
          <ExerciseEditor
            key={k}
            label={`Ejercicio ${k + 1} del día ${index + 1}`}
            exercise={e}
            onChange={(x) => setExercise(k, x)}
            onRemove={day.exercises.length > 1 ? () => onChange({ ...day, exercises: day.exercises.filter((_, j) => j !== k) }) : undefined}
          />
        ))}
      </ol>
      <button type="button" className="small" onClick={() => onChange({ ...day, exercises: [...day.exercises, newExercise()] })}>
        <Plus size={16} aria-hidden="true" /> Añadir ejercicio
      </button>
    </section>
  );
}

function ExerciseEditor({ label, exercise: e, onChange, onRemove }: { label: string; exercise: RoutineExercise; onChange: (e: RoutineExercise) => void; onRemove?: () => void }) {
  return (
    <li className="routine-ex" aria-label={label}>
      <div className="row">
        <input className="grow" aria-label={`Nombre · ${label}`} value={e.name} maxLength={120} placeholder="Ejercicio" onChange={(ev) => onChange({ ...e, name: ev.target.value })} />
        {onRemove && (
          <button type="button" className="icon ghost" aria-label={`Quitar · ${label}`} onClick={onRemove}>
            <X size={18} />
          </button>
        )}
      </div>
      <div className="routine-nums">
        {e.custom != null ? (
          <label className="field wide">
            Pauta
            <input value={e.custom} maxLength={80} onChange={(ev) => onChange({ ...e, custom: ev.target.value })} />
          </label>
        ) : (
          <>
            <label className="field">
              Series
              <select value={e.sets} onChange={(ev) => onChange({ ...e, sets: Number(ev.target.value) })}>
                {Array.from({ length: MAX_SETS }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Reps
              <input value={e.reps} maxLength={7} placeholder="8-10" onChange={(ev) => onChange({ ...e, reps: ev.target.value })} />
            </label>
          </>
        )}
        <label className="field">
          RPE
          <select value={e.rpe ?? ''} onChange={(ev) => onChange({ ...e, rpe: ev.target.value ? Number(ev.target.value) : null })}>
            <option value="">—</option>
            {[...new Set([5, 6, 7, 8, 9, 10, ...(e.rpe != null ? [e.rpe] : [])])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
          </select>
        </label>
      </div>
    </li>
  );
}
