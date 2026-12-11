import { describe, expect, it } from 'vitest';
import { estimate, type GoalLike } from './estimate';

const weight: GoalLike = {
  kind: 'weight',
  unit: 'kg',
  startValue: 84,
  targetValue: 78,
  startDate: '2026-10-01',
  deadline: '2027-03-01',
  entries: [
    { recordedOn: '2026-10-31', value: 83 },
    { recordedOn: '2026-11-30', value: 82 },
  ],
};

describe('estimate', () => {
  it('proyecta la fecha con la tendencia del histórico (1 kg cada 30 días)', () => {
    const e = estimate(weight, '2026-11-30');
    expect(e.current).toBe(82);
    expect(e.progress).toBeCloseTo(2 / 6);
    expect(e.ratePerDay).toBeCloseTo(-1 / 30, 5);
    expect(e.rateSource).toBe('history');
    expect(e.eta).toBe('2027-03-30'); // 4 kg a 1/30 kg/día = 120 días
    expect(e.onTrack).toBe(false);
    expect(e.requiredPerDay).toBeCloseTo(-4 / 91, 5);
  });

  it('si la tendencia va en contra no hay fecha estimada', () => {
    const e = estimate({ ...weight, entries: [{ recordedOn: '2026-11-01', value: 85 }] }, '2026-11-01');
    expect(e.eta).toBeNull();
    expect(e.onTrack).toBe(false);
  });

  it('sin histórico, un objetivo de ahorro usa el ahorro mensual del presupuesto', () => {
    const goal: GoalLike = { kind: 'savings', unit: 'EUR', startValue: 0, targetValue: 600_000, startDate: '2026-12-01', deadline: null, entries: [] };
    const e = estimate(goal, '2026-12-01', 50_000);
    expect(e.rateSource).toBe('budget');
    expect(e.eta).toBe('2027-12-01');
    expect(e.onTrack).toBeNull();
  });

  it('marca como conseguido cuando se alcanza o se supera', () => {
    const e = estimate({ ...weight, entries: [{ recordedOn: '2026-12-01', value: 77.5 }] }, '2026-12-05');
    expect(e.reached).toBe(true);
    expect(e.progress).toBe(1);
    expect(e.eta).toBe('2026-12-01');
    expect(e.onTrack).toBe(true);
  });
});
