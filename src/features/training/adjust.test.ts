import { describe, expect, it } from 'vitest';
import { ADVICE } from '../fitness/readiness';
import { adjustLog, pendingText, restoreLog, scaleWeight } from './adjust';
import { plannedWeights } from './model';
import type { ExerciseLog, SetEntry } from './store';

const set = (p: Partial<SetEntry> = {}): SetEntry => ({ weightKg: 60, reps: '8', rpe: 8, done: false, ...p });
const log = (sets: SetEntry[], p: Partial<ExerciseLog> = {}): ExerciseLog => ({ sets, note: '', customText: null, ...p });

describe('ajuste por recuperación', () => {
  it('redondea a pesos cargables y nunca sube', () => {
    expect([60, 100, 22.5, 10, 1].map((k) => scaleWeight(k, 0.96))).toEqual([57.5, 95, 22.5, 10, 1]);
    expect(scaleWeight(61, 1)).toBe(61);
  });
  it('solo cambia las series pendientes', () => {
    const out = adjustLog(log([set({ done: true }), set(), set()]), ADVICE.ajusta);
    expect(out.sets.map((s) => [s.weightKg, s.rpe])).toEqual([[60, 8], [57.5, 7], [57.5, 7]]);
  });
  it('la sesión suave quita una serie solo si hay 3 o más y la última está pendiente', () => {
    expect(adjustLog(log([set(), set(), set()]), ADVICE.suave).sets).toHaveLength(2);
    expect(adjustLog(log([set(), set()]), ADVICE.suave).sets).toHaveLength(2);
    expect(adjustLog(log([set(), set(), set({ done: true })]), ADVICE.suave).sets).toHaveLength(3);
  });
  it('no baja de RPE 5 ni sube uno que ya era menor', () => {
    expect(adjustLog(log([set({ rpe: 6 }), set({ rpe: 4 })]), ADVICE.suave).sets.map((s) => s.rpe)).toEqual([5, 4]);
  });
  it('respeta el peso corporal, la pista de RPE y el texto a mano', () => {
    expect(adjustLog(log([set({ weightKg: null, reps: '', rpe: 9, hint: 'RPE 9' })]), ADVICE.ajusta).sets[0]).toMatchObject({ weightKg: null, hint: 'RPE 8', rpe: 8 });
    const manual = log([], { customText: '60x8' });
    expect(adjustLog(manual, ADVICE.suave)).toBe(manual);
  });
  it('deshacer recupera lo pendiente y conserva lo hecho', () => {
    const before = log([set(), set(), set()]);
    const after = adjustLog(before, ADVICE.suave);
    const worked = { ...after, note: 'bien', sets: after.sets.map((s, i) => (i === 0 ? { ...s, done: true } : s)) };
    const back = restoreLog(worked, before);
    expect(back.note).toBe('bien');
    expect(back.sets.map((s) => [s.weightKg, s.done])).toEqual([[55, true], [60, false], [60, false]]);
  });
  it('la semana siguiente parte del peso previsto, no del rebajado', () => {
    const before = log([set(), set()]);
    expect(plannedWeights([set({ weightKg: 57.5 }), set({ weightKg: 62.5 })], before).map((s) => s.weightKg)).toEqual([60, 62.5]);
  });
  it('resume lo pendiente', () => {
    expect(pendingText(log([set({ weightKg: 55 }), set({ weightKg: 57.5 }), set({ done: true })]))).toBe('2 series · 55–57,5 kg · RPE 8');
    expect(pendingText(log([set({ done: true })]))).toBe('');
  });
});
