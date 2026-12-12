import type { paths } from '../../api/schema';

export type DailyRow = paths['/training/daily']['get']['responses'][200]['content']['application/json'][number];

export const DEFAULT_STEP_GOAL = 10_000;

export const fmtSleep = (s: number) => `${Math.floor(s / 3600)}h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}m`;

/** Garmin califica la puntuación de sueño con 4 tramos (Excelente 90-100, Buena 80-89, Aceptable 60-79, Mala <60). */
const QUALIFIER: Record<string, string> = { EXCELLENT: 'Excelente', GOOD: 'Buena', FAIR: 'Aceptable', POOR: 'Mala' };

export function sleepQuality(score: number | null, key: string | null): string | null {
  if (key && QUALIFIER[key]) return QUALIFIER[key];
  if (score == null) return null;
  return score >= 90 ? 'Excelente' : score >= 80 ? 'Buena' : score >= 60 ? 'Aceptable' : 'Mala';
}

export type Phase = { key: 'deep' | 'light' | 'rem' | 'awake'; label: string; seconds: number; share: number };

/** Fases en el orden en que se pintan. Si Garmin no las manda, lista vacía (la tarjeta oculta la barra). */
export function sleepPhases(d: Pick<DailyRow, 'sleepDeepSeconds' | 'sleepLightSeconds' | 'sleepRemSeconds' | 'sleepAwakeSeconds'>): Phase[] {
  const raw = [
    { key: 'deep', label: 'Profundo', seconds: d.sleepDeepSeconds ?? 0 },
    { key: 'light', label: 'Ligero', seconds: d.sleepLightSeconds ?? 0 },
    { key: 'rem', label: 'REM', seconds: d.sleepRemSeconds ?? 0 },
    { key: 'awake', label: 'Despierto', seconds: d.sleepAwakeSeconds ?? 0 },
  ] as const;
  const total = raw.reduce((a, p) => a + p.seconds, 0);
  if (!total) return [];
  return raw.map((p) => ({ ...p, share: p.seconds / total }));
}

/** El sueño de Garmin se fecha el día en que te despiertas: se usa el más reciente con datos. */
export function latestSleep(rows: DailyRow[]): DailyRow | null {
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.sleepSeconds || rows[i]!.sleepScore != null) return rows[i]!;
  return null;
}

/** "hace 5 min", "hace 2 h", "hace 3 d". */
export function ago(iso: string, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}
