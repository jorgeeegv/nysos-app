import type { DailyRow } from '../fitness/wellness';
import type { AppleDay } from './data';

export type HealthSource = 'garmin' | 'apple';
export type Reading = { value: number; day: string; source: HealthSource };
export type HealthSummary = Record<'sleepSeconds' | 'steps' | 'restingHr' | 'weightKg', Reading | null>;

/**
 * Último dato de cada métrica juntando las dos fuentes: gana el día más reciente y, a igualdad, Garmin, porque
 * Garmin Connect ya copia lo suyo en Salud. Nunca se suman, para no contar dos veces los mismos pasos.
 */
export function healthSummary(garmin: DailyRow[], apple: AppleDay[], today: string): HealthSummary {
  const last = <R extends { day: string }>(rows: R[], get: (r: R) => number | null, source: HealthSource): Reading | null =>
    rows.reduce<Reading | null>((best, r) => {
      const value = get(r);
      return value && r.day <= today && (!best || r.day > best.day) ? { value, day: r.day, source } : best;
    }, null);
  const pick = (g: Reading | null, a: Reading | null) => (g && a ? (a.day > g.day ? a : g) : (g ?? a));
  const both = (key: 'sleepSeconds' | 'steps' | 'restingHr') =>
    pick(
      last(garmin, (r) => r[key], 'garmin'),
      last(apple, (r) => r[key], 'apple'),
    );
  return { sleepSeconds: both('sleepSeconds'), steps: both('steps'), restingHr: both('restingHr'), weightKg: last(apple, (r) => r.weightKg, 'apple') };
}
