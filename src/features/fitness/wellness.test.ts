import { describe, expect, it } from 'vitest';
import { ago, dayLabel, latestDay, fmtSleep, latestSleep, sleepPhases, sleepQuality, stressLabel, stressMix, type DailyRow } from './wellness';

const row = (p: Partial<DailyRow>): DailyRow => ({ day: '2026-12-12', steps: null, restingHr: null, sleepSeconds: null, sleepScore: null, stressAvg: null, bodyBatteryHigh: null, bodyBatteryLow: null, respirationAvg: null, spo2Avg: null, hrvLastNightAvg: null, caloriesTotal: null, intensityMinutes: null, sleepDeepSeconds: null, sleepLightSeconds: null, sleepRemSeconds: null, sleepAwakeSeconds: null, sleepStart: null, sleepEnd: null, sleepQualifier: null, stepGoal: null, stressMax: null, stressRestPct: null, stressLowPct: null, stressMediumPct: null, stressHighPct: null, bodyBatteryCurrent: null, bodyBatteryCharged: null, bodyBatteryDrained: null, bodyBatteryAtWake: null, ...p });

describe('wellness', () => {
  it('formatea la duración del sueño', () => expect(fmtSleep(25_500)).toBe('7h 05m'));

  it('traduce la calificación de Garmin o la deduce de la puntuación', () => {
    expect(sleepQuality(70, 'GOOD')).toBe('Buena');
    expect(sleepQuality(92, null)).toBe('Excelente');
    expect(sleepQuality(59, null)).toBe('Mala');
    expect(sleepQuality(null, null)).toBeNull();
  });

  it('reparte las fases y devuelve vacío si no hay', () => {
    const p = sleepPhases(row({ sleepDeepSeconds: 3600, sleepLightSeconds: 3600, sleepRemSeconds: 0, sleepAwakeSeconds: null }));
    expect(p.map((x) => x.share)).toEqual([0.5, 0.5, 0, 0]);
    expect(sleepPhases(row({}))).toEqual([]);
  });

  it('usa la última noche con datos', () => {
    const rows = [row({ day: '2026-12-10', sleepScore: 80 }), row({ day: '2026-12-11', sleepSeconds: 100 }), row({ day: '2026-12-12' })];
    expect(latestSleep(rows)?.day).toBe('2026-12-11');
    expect(latestSleep([row({})])).toBeNull();
  });

  it('dice hace cuánto', () => {
    const now = Date.parse('2026-12-12T12:00:00Z');
    expect(ago('2026-12-12T11:59:40Z', now)).toBe('ahora');
    expect(ago('2026-12-12T11:20:00Z', now)).toBe('hace 40 min');
    expect(ago('2026-12-12T09:00:00Z', now)).toBe('hace 3 h');
  });

  it('etiqueta el estrés con los tramos de Garmin y reparte el día', () => {
    expect([10, 26, 60, 80, null].map(stressLabel)).toEqual(['En reposo', 'Bajo', 'Medio', 'Alto', null]);
    expect(stressMix(row({ stressRestPct: 50, stressLowPct: 30, stressMediumPct: 15, stressHighPct: 5 })).map((s) => s.pct)).toEqual([50, 30, 15, 5]);
    expect(stressMix(row({}))).toEqual([]);
  });
});

describe('día sin datos de Garmin', () => {
  const fmt = (d: string) => d.slice(5);
  it('usa el último día con datos si hoy llega vacío', () => {
    const rows = [row({ day: '2026-12-17', steps: 10735 }), row({ day: '2026-12-18', steps: 7401 }), row({ day: '2026-12-19' })];
    expect(latestDay(rows, '2026-12-19')?.day).toBe('2026-12-18');
    expect(latestDay([...rows.slice(0, 2), row({ day: '2026-12-19', steps: 12 })], '2026-12-19')?.day).toBe('2026-12-19');
    expect(latestDay([row({ day: '2026-12-19' })], '2026-12-19')).toBeNull();
  });
  it('etiqueta hoy, ayer o la fecha', () => {
    expect(dayLabel('2026-12-19', '2026-12-19', fmt)).toBe('hoy');
    expect(dayLabel('2026-12-18', '2026-12-19', fmt)).toBe('ayer');
    expect(dayLabel('2026-12-31', '2027-01-01', fmt)).toBe('ayer');
    expect(dayLabel('2026-12-15', '2026-12-19', fmt)).toBe('12-15');
  });
});
