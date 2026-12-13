import type { paths } from '../../api/schema';

export type SleepDetail = paths['/training/sleep']['get']['responses'][200]['content']['application/json'];
export type Factor = SleepDetail['factors'][number];

const QUALIFIER: Record<string, string> = { EXCELLENT: 'Excelente', GOOD: 'Bueno', FAIR: 'Aceptable', POOR: 'Malo' };
export const qualifierLabel = (k: string | null | undefined) => (k ? (QUALIFIER[k] ?? null) : null);
/** Tono de la etiqueta: amarillo solo para lo mejor, para que destaque. */
export const qualifierTone = (k: string | null | undefined) => (k === 'EXCELLENT' ? 'top' : k === 'GOOD' ? 'good' : k === 'FAIR' ? 'fair' : k === 'POOR' ? 'poor' : '');

export const FACTOR_LABEL: Record<Factor['key'], { label: string; hint: string }> = {
  totalDuration: { label: 'Duración', hint: 'Horas dormidas frente a lo que necesitas' },
  deepPercentage: { label: 'Sueño profundo', hint: 'Recuperación física' },
  remPercentage: { label: 'Sueño REM', hint: 'Memoria y recuperación mental' },
  lightPercentage: { label: 'Sueño ligero', hint: 'Transición entre fases' },
  stress: { label: 'Estrés', hint: 'Estrés medio mientras dormías' },
  awakeCount: { label: 'Despertares', hint: 'Veces que te despertaste' },
  restlessness: { label: 'Inquietud', hint: 'Movimiento durante la noche' },
};
export const FACTOR_ORDER: Factor['key'][] = ['totalDuration', 'deepPercentage', 'remPercentage', 'lightPercentage', 'stress', 'awakeCount', 'restlessness'];

const HRV: Record<string, string> = { BALANCED: 'Equilibrada', UNBALANCED: 'Desequilibrada', LOW: 'Baja', POOR: 'Mala' };
export const hrvLabel = (k: string | null) => (k ? (HRV[k] ?? null) : null);
const BREATH: Record<string, string> = { NONE: 'Ninguna', LOW: 'Pocas', MEDIUM: 'Moderadas', HIGH: 'Muchas' };
export const breathLabel = (k: string | null) => (k ? (BREATH[k] ?? null) : null);

export const fmtDur = (s: number | null | undefined) => (s == null ? '—' : `${Math.floor(s / 3600)}h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}m`);

export type PhaseRow = { key: 'deep' | 'light' | 'rem' | 'awake'; label: string; seconds: number; pct: number; ideal: { from: number; to: number } | null; qualifier: string | null };

/** Fases con su % real y el rango ideal de Garmin (en % del sueño), listas para pintar. */
export function phaseRows(d: SleepDetail): PhaseRow[] {
  const p = d.phases;
  const total = (p.deep ?? 0) + (p.light ?? 0) + (p.rem ?? 0) + (p.awake ?? 0);
  if (!total) return [];
  const asleep = (p.deep ?? 0) + (p.light ?? 0) + (p.rem ?? 0) || total;
  const row = (key: PhaseRow['key'], label: string, seconds: number | null, ideal?: SleepDetail['ideal']['deep']): PhaseRow => ({
    key,
    label,
    seconds: seconds ?? 0,
    // Garmin calcula el % de cada fase sobre el tiempo dormido (sin despierto).
    pct: key === 'awake' ? ((seconds ?? 0) / total) * 100 : ((seconds ?? 0) / asleep) * 100,
    ideal: ideal && ideal.optimalStart != null && ideal.optimalEnd != null ? { from: ideal.optimalStart, to: ideal.optimalEnd } : null,
    qualifier: ideal?.qualifier ?? null,
  });
  return [row('deep', 'Profundo', p.deep, d.ideal.deep), row('rem', 'REM', p.rem, d.ideal.rem), row('light', 'Ligero', p.light, d.ideal.light), row('awake', 'Despierto', p.awake)];
}

export const isoDay = (iso: string, delta: number) => {
  const d = new Date(`${iso}T12:00`);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
