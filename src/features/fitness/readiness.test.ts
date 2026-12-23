import { describe, expect, it } from 'vitest';
import { readinessOf } from './readiness';
import type { SleepDetail } from './sleep';
import type { DailyRow } from './wellness';

const TODAY = '2026-12-23';
const row = (p: Partial<DailyRow>) => ({ day: TODAY, sleepSeconds: null, sleepScore: null, stressAvg: null, bodyBatteryCurrent: null, bodyBatteryAtWake: null, ...p }) as DailyRow;
const h = (n: number) => n * 3600;
const night = (hrv: Partial<SleepDetail['hrv']>, day = TODAY) =>
  ({ day, score: null, durationSeconds: null, bodyBattery: { charged: null, atWake: null }, hrv: { avg: 55, weeklyAvg: 55, status: 'BALANCED', baselineLow: 48, baselineHigh: 66, high5m: null, series: [], ...hrv } }) as unknown as SleepDetail;
const good = row({ sleepSeconds: h(7.5), sleepScore: 84, bodyBatteryAtWake: 80, bodyBatteryCurrent: 60, stressAvg: 28 });

describe('readinessOf', () => {
  it('sin datos de la noche de hoy no recomienda nada, aunque los haya de ayer', () => {
    expect(readinessOf([row({ day: '2026-12-22', sleepSeconds: h(4) })], null, TODAY, 10)).toBeNull();
    expect(readinessOf([row({ bodyBatteryCurrent: 10 })], night({}, '2026-12-22'), TODAY, 10)).toBeNull();
  });
  it('con buena recuperación deja la pauta como está', () => {
    expect(readinessOf([good], night({}), TODAY, 18)).toMatchObject({ level: 'plan', loadFactor: 1, rpeDelta: 0 });
  });
  it('una noche corta aislada solo pesa si se entrena por la tarde', () => {
    const short = [{ ...good, sleepSeconds: h(5.5) }];
    expect(readinessOf(short, night({}), TODAY, 9)?.level).toBe('plan');
    expect(readinessOf(short, night({}), TODAY, 18)?.level).toBe('ajusta');
  });
  it('dos noches cortas seguidas ajustan también por la mañana', () => {
    const rows = [row({ day: '2026-12-22', sleepSeconds: h(5) }), { ...good, sleepSeconds: h(5.5) }];
    expect(readinessOf(rows, night({}), TODAY, 9)?.level).toBe('ajusta');
  });
  it('no cuenta dos veces señales de la misma área', () => {
    const r = readinessOf([{ ...good, bodyBatteryAtWake: 45, bodyBatteryCurrent: 20, stressAvg: 60 }], night({}), TODAY, 9);
    expect(r?.signals.filter((s) => s.points)).toHaveLength(3);
    expect(r?.level).toBe('plan');
  });
  it('varias áreas mal piden sesión suave', () => {
    const r = readinessOf([{ ...good, sleepSeconds: h(5), bodyBatteryAtWake: 20 }], night({ avg: 38, status: 'UNBALANCED' }), TODAY, 18);
    expect(r).toMatchObject({ level: 'suave', rpeDelta: -2, dropSets: 1 });
  });
  it('una HRV por encima del rango no penaliza', () => {
    expect(readinessOf([good], night({ avg: 80, weeklyAvg: 75, status: 'UNBALANCED' }), TODAY, 9)?.level).toBe('plan');
  });
  it('ignora el estrés negativo (sin medir)', () => {
    expect(readinessOf([{ ...good, stressAvg: -1 }], null, TODAY, 9)?.signals.some((s) => s.key === 'stress')).toBe(false);
  });
});
