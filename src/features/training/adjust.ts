import type { Advice } from '../fitness/readiness';
import { fmtNum } from './excel/notation';
import type { ExerciseLog, SetEntry } from './store';

/** Por debajo de este RPE ya no se baja más: la serie es de calentamiento o ya es suave. */
const MIN_RPE = 5;

/** Redondea a un peso que se pueda cargar: saltos de 2,5 kg desde 20 kg y de 1 kg por debajo. */
export function scaleWeight(kg: number, factor: number): number {
  if (factor === 1) return kg;
  const step = kg >= 20 ? 2.5 : 1;
  return Math.min(kg, Math.max(step, Math.round((kg * factor) / step) * step));
}

const lowerRpe = (rpe: number, delta: number) => (rpe <= MIN_RPE ? rpe : Math.max(MIN_RPE, rpe + delta));

function adjustSet(s: SetEntry, a: Advice): SetEntry {
  if (s.done) return s;
  const rpe = s.rpe == null ? null : lowerRpe(s.rpe, a.rpeDelta);
  return {
    ...s,
    weightKg: s.weightKg == null ? null : scaleWeight(s.weightKg, a.loadFactor),
    rpe,
    // La pauta "60xRPE 9" enseña el RPE como pista de repeticiones.
    ...(s.hint?.startsWith('RPE ') && rpe != null ? { hint: `RPE ${fmtNum(rpe)}` } : {}),
  };
}

/** Aplica la recomendación a las series pendientes; las hechas y el texto a mano no se tocan. */
export function adjustLog(log: ExerciseLog, a: Advice): ExerciseLog {
  if (log.customText != null || a.level === 'plan') return log;
  const drop = log.sets.length >= 3 && !log.sets.at(-1)!.done ? a.dropSets : 0;
  return { ...log, sets: log.sets.slice(0, log.sets.length - drop).map((s) => adjustSet(s, a)) };
}

/** Devuelve las series pendientes a como estaban antes de ajustar, sin perder lo ya hecho ni la nota. */
export function restoreLog(log: ExerciseLog, before: ExerciseLog | undefined): ExerciseLog {
  if (!before || log.customText != null) return log;
  return { ...log, sets: [...log.sets.map((s, i) => (s.done ? s : (before.sets[i] ?? s))), ...before.sets.slice(log.sets.length)] };
}

/** Resumen de lo pendiente: "3 series · 57,5 kg · RPE 7". Vacío si no queda nada. */
export function pendingText(log: ExerciseLog): string {
  if (log.customText != null) return '';
  const sets = log.sets.filter((s) => !s.done);
  if (!sets.length) return '';
  const span = (values: (number | null)[]) => {
    const v = values.filter((x): x is number => x != null);
    if (!v.length) return null;
    const [lo, hi] = [Math.min(...v), Math.max(...v)];
    return lo === hi ? fmtNum(lo) : `${fmtNum(lo)}–${fmtNum(hi)}`;
  };
  const kg = span(sets.map((s) => s.weightKg));
  const rpe = span(sets.map((s) => s.rpe));
  return [`${sets.length} ${sets.length === 1 ? 'serie' : 'series'}`, kg && `${kg} kg`, rpe && `RPE ${rpe}`].filter(Boolean).join(' · ');
}
