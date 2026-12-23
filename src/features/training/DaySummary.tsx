import type { PlanDay } from './excel/plan';
import type { ExerciseLog } from './store';
import { splitName } from './dates';
import { fmtNum } from './excel/notation';

/** Lo que toca ese día de un vistazo: ejercicio y pauta. Con `logs` añade lo hecho y con `onPick` salta al ejercicio. */
export function DaySummary({ day, week, logs, onPick }: { day: PlanDay; week: number; logs?: Record<number, ExerciseLog>; onPick?: (row: number) => void }) {
  return (
    <ol className="day-summary">
      {day.exercises.map((e) => {
        const log = logs?.[e.row];
        const finished = log && (log.customText != null ? Boolean(log.customText.trim()) : log.sets.length > 0 && log.sets.every((s) => s.done));
        const rpe = e.rpes[week];
        const inner = (
          <>
            <span className="ds-name">
              {splitName(e.name)[0]}
              {finished && <span aria-label="hecho"> ✓</span>}
            </span>
            <span className="ds-plan num">
              {e.prescriptions[week] || '—'}
              {rpe != null && ` @${fmtNum(rpe)}`}
            </span>
          </>
        );
        return (
          <li key={e.row}>
            {onPick ? (
              <button type="button" onClick={() => onPick(e.row)}>
                {inner}
              </button>
            ) : (
              inner
            )}
          </li>
        );
      })}
    </ol>
  );
}
