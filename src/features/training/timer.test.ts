import { describe, expect, it } from 'vitest';
import { guessGroups } from './muscles';
import { fmtClock, fmtMinutes, gapsOf, isRunning, lastSetAt, sessionTime } from './timer';
import type { ExerciseLog } from './store';

const MIN = 60_000;
const log = (...at: (number | null)[]): ExerciseLog => ({ note: '', customText: null, sets: at.map((t) => ({ weightKg: 60, reps: '8', rpe: 8, done: t != null, ...(t != null ? { doneAt: t } : {}) })) });

describe('cronómetro', () => {
  it('formatea el tiempo', () => {
    expect([0, 65_000, 3_905_000, -5].map(fmtClock)).toEqual(['0:00', '1:05', '1:05:05', '0:00']);
    expect([10, 3120, 3900].map(fmtMinutes)).toEqual(['1 min', '52 min', '1 h 05 min']);
  });
  it('mide entre series del mismo ejercicio e ignora las que faltan o van desordenadas', () => {
    expect(gapsOf(log(MIN, 3 * MIN, null, 9 * MIN))).toEqual([null, 2 * MIN, null, null]);
    expect(gapsOf(log(3 * MIN, MIN))).toEqual([null, null]);
  });
  it('resume duración y media, sin contar el cambio de ejercicio', () => {
    const logs = { 1: log(2 * MIN, 4 * MIN), 2: log(20 * MIN, 24 * MIN) };
    expect(sessionTime(0, logs, 30 * MIN)).toEqual({ durationS: 1800, betweenSetsS: 180 });
    expect(lastSetAt(logs, 0)).toBe(24 * MIN);
    expect(lastSetAt(logs, 25 * MIN)).toBeNull();
  });
  it('si se guarda horas después, acaba en la última serie', () => {
    expect(sessionTime(0, { 1: log(10 * MIN, 50 * MIN) }, 300 * MIN).durationS).toBe(3000);
  });
  it('descarta un cronómetro olvidado', () => {
    expect(isRunning(0, 13 * 60 * MIN)).toBe(false);
    expect(isRunning(undefined, 5)).toBe(false);
  });
});

describe('guessGroups', () => {
  it.each([
    [['Sentadilla trasera', 'Curl femoral tumbado', 'Extensión de cuádriceps', 'Elevación de talones'], 'Pierna'],
    [['Press banca', 'Aperturas', 'Press francés'], 'Pecho y tríceps'],
    [['Remo con barra', 'Jalón al pecho', 'Curl con barra'], 'Espalda y bíceps'],
    [['Sentadilla', 'Press banca', 'Remo con barra'], 'Cuerpo completo'],
    [['Cosa rara'], ''],
  ])('%j → %s', (names, out) => expect(guessGroups(names)).toBe(out));
});
