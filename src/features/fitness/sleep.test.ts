import { describe, expect, it } from 'vitest';
import { isoDay, phaseRows, qualifierLabel, type SleepDetail } from './sleep';

const item = (optimalStart: number | null = null, optimalEnd: number | null = null, qualifier: string | null = null) => ({ value: null, qualifier, optimalStart, optimalEnd, idealStartSeconds: null, idealEndSeconds: null });

describe('sleep', () => {
  it('calcula el % de cada fase sobre el tiempo dormido y lleva el rango ideal', () => {
    const d = { phases: { deep: 3600, light: 3600 * 4, rem: 3600 * 2, awake: 1800, unmeasurable: null, remCapable: true }, ideal: { deep: item(16, 33, 'FAIR'), light: item(), rem: item(21, 31) } } as unknown as SleepDetail;
    const rows = phaseRows(d);
    expect(rows.map((r) => r.key)).toEqual(['deep', 'rem', 'light', 'awake']);
    expect(Math.round(rows[0]!.pct)).toBe(14);
    expect(rows[0]).toMatchObject({ ideal: { from: 16, to: 33 }, qualifier: 'FAIR' });
    expect(rows[2]!.ideal).toBeNull();
  });

  it('sin fases no pinta nada', () => {
    expect(phaseRows({ phases: { deep: null, light: null, rem: null, awake: null }, ideal: { deep: item(), light: item(), rem: item() } } as unknown as SleepDetail)).toEqual([]);
  });

  it('traduce calificaciones y mueve el día', () => {
    expect(qualifierLabel('GOOD')).toBe('Bueno');
    expect(qualifierLabel('INVALID')).toBeNull();
    expect(isoDay('2026-03-01', -1)).toBe('2026-02-28');
  });
});
