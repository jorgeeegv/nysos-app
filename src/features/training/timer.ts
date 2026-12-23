import type { ExerciseLog } from './store';

/** Se guardan marcas de hora, no un contador: el tiempo sigue bien aunque iOS suspenda o cierre la app. */
export type SessionTime = { durationS: number; betweenSetsS: number | null };

/** Un entreno abierto más de esto es un cronómetro olvidado. */
const MAX_MS = 12 * 3600_000;
/** Si se guarda mucho después de la última serie, el entreno acabó con ella. */
const IDLE_MS = 30 * 60_000;

export const isRunning = (startedAt: number | undefined, now: number): startedAt is number => startedAt != null && now - startedAt < MAX_MS;

/** "7:05" o "1:07:05". */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
}

/** "52 min" o "1 h 05 min". */
export function fmtMinutes(s: number): string {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

/** Última serie marcada desde `since`, en cualquier ejercicio. */
export function lastSetAt(logs: Record<number, ExerciseLog>, since: number): number | null {
  const at = Object.values(logs).flatMap((l) => l.sets.flatMap((s) => (s.done && s.doneAt != null && s.doneAt >= since ? [s.doneAt] : [])));
  return at.length ? Math.max(...at) : null;
}

/** Tiempo desde la serie anterior del mismo ejercicio hasta cada serie; null si falta alguna marca o van desordenadas. */
export function gapsOf(log: ExerciseLog): (number | null)[] {
  return log.sets.map((s, i) => {
    const prev = log.sets[i - 1];
    if (!s.done || !prev?.done || s.doneAt == null || prev.doneAt == null || s.doneAt < prev.doneAt) return null;
    return s.doneAt - prev.doneAt;
  });
}

export function sessionTime(startedAt: number, logs: Record<number, ExerciseLog>, now: number): SessionTime {
  const last = lastSetAt(logs, startedAt);
  const end = last != null && now - last > IDLE_MS ? last : now;
  const gaps = Object.values(logs).flatMap((l) => gapsOf(l).filter((g): g is number => g != null));
  return {
    durationS: Math.round((end - startedAt) / 1000),
    betweenSetsS: gaps.length ? Math.round(gaps.reduce((a, g) => a + g, 0) / gaps.length / 1000) : null,
  };
}
