import { describe, expect, it } from 'vitest';
import type { ActivityPlan, TrainingData } from '../training/store';
import { activityFacts, activityHistory, dayItems, fmtSpeed, targetText, type WatchActivity } from './model';

const NONE = { movingSeconds: null, avgSpeedMs: null, cadence: null, powerW: null, swolf: null, poolLengthM: null, sets: null, reps: null, trainingEffect: null };
const watch = (sport: WatchActivity['sport'], date: string, extra: Partial<WatchActivity> = {}): WatchActivity => ({
  id: `${sport}-${date}`,
  source: 'garmin',
  sport,
  type: sport,
  name: null,
  startedAt: new Date(`${date}T10:00:00`).toISOString(),
  durationS: 1800,
  distanceM: null,
  avgHr: null,
  maxHr: null,
  elevationGainM: null,
  calories: null,
  metrics: NONE,
  ...extra,
});
const plan = (id: string, sport: ActivityPlan['sport'], days: number[]): ActivityPlan => ({ id, sport, days, focus: '', target: { kind: 'free' }, note: '' });
const data = (activities: ActivityPlan[], activityLogs: TrainingData['activityLogs'] = []): TrainingData => ({ version: 1, blocks: [], activeId: null, supplements: [], intakes: {}, activities, activityLogs });
const FRIDAY = '2026-12-25';

describe('formato por deporte', () => {
  it('ritmo, velocidad y objetivos', () => {
    expect(fmtSpeed('running', 1000 / 330)).toBe('5:30 /km');
    expect(fmtSpeed('running', 1000 / 299.6)).toBe('5:00 /km');
    expect(fmtSpeed('swimming', 0.8)).toBe('2:05 /100 m');
    expect(fmtSpeed('cycling', 8.333)).toBe('30 km/h');
    expect(fmtSpeed('strength', 1)).toBeNull();
    expect(targetText('swimming', { kind: 'distance', meters: 1500 })).toMatch(/^1\.?500 m$/);
    expect(targetText('running', { kind: 'distance', meters: 8500 })).toBe('8,5 km');
    expect(targetText('running', { kind: 'intervals', reps: 6, by: 'distance', work: 800, restS: 90 })).toBe('6 × 800 m · descanso 1:30 min');
    expect(targetText('cardio', { kind: 'intervals', reps: 8, by: 'time', work: 40, restS: 0 })).toBe('8 × 40 s');
  });

  it('enseña solo las métricas que tiene cada deporte', () => {
    const swim = watch('swimming', FRIDAY, { distanceM: 1000, metrics: { ...NONE, avgSpeedMs: 0.8, swolf: 40, poolLengthM: 25 } });
    expect(activityFacts(swim).map(([k]) => k)).toEqual(['Duración', 'Distancia', 'Ritmo', 'SWOLF', 'Piscina']);
    expect(activityFacts(watch('strength', FRIDAY, { metrics: { ...NONE, sets: 18, reps: 160 } })).map(([k]) => k)).toEqual(['Duración', 'Series', 'Repeticiones']);
  });
});

describe('plan y seguimiento', () => {
  it('marca lo previsto con la actividad del reloj del mismo deporte y día', () => {
    const d = data([plan('a', 'running', [4]), plan('b', 'swimming', [4]), plan('c', 'cycling', [0])]);
    const items = dayItems(d, [watch('running', FRIDAY), watch('swimming', '2026-12-24')], FRIDAY);
    expect(items.map((i) => [i.plan.id, i.done])).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });

  it('una sola actividad no cumple dos planes', () => {
    const items = dayItems(data([plan('a', 'running', [4]), plan('b', 'running', [4])]), [watch('running', FRIDAY)], FRIDAY);
    expect(items.map((i) => i.done)).toEqual([true, false]);
  });

  it('no repite en el historial lo marcado a mano que también trae el reloj', () => {
    const log = (planId: string, sport: ActivityPlan['sport'], date: string) => ({ planId, sport, date, focus: '', minutes: 30, meters: null });
    const d = data([], [log('a', 'running', FRIDAY), log('b', 'mobility', '2026-12-24')]);
    const items = activityHistory(d, [watch('running', FRIDAY)], '2026-12-01');
    expect(items.map((i) => [i.sport, Boolean(i.activity)])).toEqual([
      ['running', true],
      ['mobility', false],
    ]);
  });
});
