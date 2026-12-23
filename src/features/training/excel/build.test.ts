import { describe, expect, it } from 'vitest';
import { buildRoutineXlsx, routineError, routineFromPlan, type Routine, type RoutineExercise } from './build';
import { prescriptionToSets } from './notation';
import { detectPlan } from './plan';
import { readSheet, writeEdits } from './xlsx';

const ex = (name: string, p: Partial<RoutineExercise> = {}): RoutineExercise => ({ name, sets: 4, reps: '10', rpe: null, ...p });
const routine: Routine = {
  name: 'Fuerza & <base>',
  weeks: 4,
  days: [
    { focus: 'Pierna', exercises: [ex('Sentadilla', { rpe: 8 }), ex('Prensa', { sets: 2, reps: '8-10' })] },
    { focus: '', exercises: [ex('Press banca', { custom: '60x6 2x8x55' })] },
  ],
};
const planOf = (r: Routine) => detectPlan(readSheet(buildRoutineXlsx(r).bytes));

describe('rutina creada en la app', () => {
  it('genera un Excel que se lee como uno importado', () => {
    const plan = planOf(routine);
    expect(plan).toMatchObject({ title: 'RUTINA Fuerza & <base>', weekNumbers: [1, 2, 3, 4] });
    expect(plan.days.map((d) => [d.label, d.subtitle, d.exercises.map((e) => e.name)])).toEqual([
      ['DÍA 1', 'Pierna', ['Sentadilla', 'Prensa']],
      ['DÍA 2', '', ['Press banca']],
    ]);
    expect(plan.days[0]!.exercises[0]).toMatchObject({ prescriptions: ['4x10', '4x10', '4x10', '4x10'], rpes: [8, 8, 8, 8] });
    expect(prescriptionToSets(plan.days[0]!.exercises[1]!.prescriptions[0]!, null).map((s) => s.hint)).toEqual(['8-10', '8-10']);
  });
  it.each([1, 2, 12])('numera bien %i semanas', (weeks) => {
    expect(planOf({ ...routine, weeks }).weekNumbers).toEqual(Array.from({ length: weeks }, (_, i) => i + 1));
  });
  it('admite escribir el registro en su columna', () => {
    const { bytes } = buildRoutineXlsx(routine);
    const { logRef } = detectPlan(readSheet(bytes)).days[0]!.exercises[0]!;
    const out = readSheet(writeEdits(bytes, { [logRef]: 'S1: 60x10\nS2: 62,5x10' }));
    expect(out.cells.get(logRef)?.value).toBe('S1: 60x10\nS2: 62,5x10');
  });
  it('se puede copiar para el siguiente bloque', () => {
    const copy = routineFromPlan(planOf(routine));
    expect(copy).toMatchObject({ name: routine.name, weeks: 4, days: [routine.days[0], { focus: '' }] });
    expect(copy.days[1]!.exercises[0]).toMatchObject({ name: 'Press banca', custom: '60x6 2x8x55' });
  });
  it('avisa de lo que falta', () => {
    expect(routineError(routine)).toBeNull();
    expect(routineError({ ...routine, name: ' ' })).toMatch(/nombre/);
    expect(routineError({ ...routine, days: [{ focus: '', exercises: [] }] })).toMatch(/día 1/);
    for (const reps of ['', '0', '10-8', 'muchas']) expect(routineError({ ...routine, days: [{ focus: '', exercises: [ex('Remo', { reps })] }] })).toMatch(/Remo/);
  });
});
