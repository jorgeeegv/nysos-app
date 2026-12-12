import { describe, expect, it } from 'vitest';
import { tabIndex, transitionTypes } from './transition';

describe('transitionTypes', () => {
  it('desliza según el orden de las pestañas', () => {
    expect(transitionTypes('/objetivos', '/finanzas')).toEqual(['tab-forward']);
    expect(transitionTypes('/cuenta', '/fitness')).toEqual(['tab-back']);
    expect(transitionTypes('/entreno/plan', '/objetivos')).toEqual(['tab-back']);
  });
  it('dentro de una pestaña avanza al entrar y retrocede al volver', () => {
    expect(transitionTypes('/finanzas', '/finanzas/movimientos')).toEqual(['push']);
    expect(transitionTypes('/fitness/salud', '/fitness')).toEqual(['pop']);
    expect(transitionTypes('/fitness', '/entreno/plan')).toEqual(['push']);
  });
  it('sin origen o misma ruta no anima', () => {
    expect(transitionTypes(undefined, '/objetivos')).toBe(false);
    expect(transitionTypes('/objetivos', '/objetivos')).toBe(false);
  });
  it('no confunde prefijos', () => {
    expect(tabIndex('/finanzasx')).toBe(-1);
    expect(tabIndex('/entreno')).toBe(2);
  });
});
