import { describe, expect, it } from 'vitest';
import type { DailyRow } from '../fitness/wellness';
import type { AppleDay } from './data';
import { healthSummary } from './summary';

const today = '2026-12-23';
const garmin = (day: string, d: Partial<DailyRow>) => ({ day, steps: null, sleepSeconds: null, restingHr: null, ...d }) as DailyRow;
const apple = (day: string, d: Partial<AppleDay>): AppleDay => ({ day, steps: null, sleepSeconds: null, restingHr: null, weightKg: null, ...d });

describe('healthSummary', () => {
  it('el mismo día gana Garmin y no se suman los pasos', () => {
    const s = healthSummary([garmin(today, { steps: 9000 })], [apple(today, { steps: 9400 })], today);
    expect(s.steps).toEqual({ value: 9000, day: today, source: 'garmin' });
  });
  it('si Garmin aún no tiene los de hoy, usa los del iPhone', () => {
    const s = healthSummary([garmin('2026-12-22', { steps: 9000 }), garmin(today, {})], [apple(today, { steps: 1200 })], today);
    expect(s.steps).toEqual({ value: 1200, day: today, source: 'apple' });
  });
  it('el peso es el último medido y lo que falta queda vacío', () => {
    const s = healthSummary([], [apple('2026-12-10', { weightKg: 72.4 }), apple(today, { steps: 10 })], today);
    expect(s.weightKg).toMatchObject({ value: 72.4, day: '2026-12-10' });
    expect(s.sleepSeconds).toBeNull();
  });
});
