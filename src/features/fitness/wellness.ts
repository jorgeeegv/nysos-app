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

/** Tramos de estrés de Garmin: 0-25 reposo, 26-50 bajo, 51-75 medio, 76-100 alto. */
export function stressLabel(avg: number | null): string | null {
  if (avg == null) return null;
  return avg <= 25 ? 'En reposo' : avg <= 50 ? 'Bajo' : avg <= 75 ? 'Medio' : 'Alto';
}

export type StressSlice = { key: 'rest' | 'low' | 'medium' | 'high'; label: string; pct: number };

/** Reparto del día por tramos de estrés; vacío si Garmin no lo manda. */
export function stressMix(d: Pick<DailyRow, 'stressRestPct' | 'stressLowPct' | 'stressMediumPct' | 'stressHighPct'>): StressSlice[] {
  const s: StressSlice[] = [
    { key: 'rest', label: 'Reposo', pct: d.stressRestPct ?? 0 },
    { key: 'low', label: 'Bajo', pct: d.stressLowPct ?? 0 },
    { key: 'medium', label: 'Medio', pct: d.stressMediumPct ?? 0 },
    { key: 'high', label: 'Alto', pct: d.stressHighPct ?? 0 },
  ];
  return s.some((x) => x.pct > 0) ? s : [];
}

/** ¿Garmin ya mandó datos de actividad de ese día? Hasta que el reloj sincroniza, la ficha de hoy llega vacía. */
export const hasDayData = (r: DailyRow | null | undefined): r is DailyRow =>
  Boolean(r) && (r!.steps != null || r!.stressAvg != null || r!.bodyBatteryCurrent != null || r!.bodyBatteryHigh != null);

/** Hoy si tiene datos; si no, el día más reciente que los tenga (para no dejar la tarjeta en blanco). */
export function latestDay(rows: DailyRow[], today: string): DailyRow | null {
  const t = rows.find((r) => r.day === today);
  if (hasDayData(t)) return t;
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.day <= today && hasDayData(rows[i])) return rows[i]!;
  return null;
}

/** "hoy", "ayer" o "18 dic". */
export function dayLabel(day: string, today: string, fmt: (iso: string) => string): string {
  if (day === today) return 'hoy';
  const y = new Date(`${today}T12:00`);
  y.setDate(y.getDate() - 1);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  return day === yesterday ? 'ayer' : fmt(day);
}
