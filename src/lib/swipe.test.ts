import { describe, expect, it } from 'vitest';
import { swipeTarget } from './swipe';

const s = (x0: number, x1: number, dy = 0, ms = 250) => ({ x0, y0: 300, x1, y1: 300 + dy, ms, width: 390 });

describe('swipeTarget', () => {
  it('izquierda va a la siguiente pestaña y derecha a la anterior', () => {
    expect(swipeTarget('/objetivos', s(300, 150))).toBe('/finanzas');
    expect(swipeTarget('/fitness', s(100, 260))).toBe('/finanzas');
    expect(swipeTarget('/entreno/plan', s(300, 150))).toBe('/cuenta');
  });
  it('no da la vuelta en los extremos', () => {
    expect(swipeTarget('/objetivos', s(100, 260))).toBeNull();
    expect(swipeTarget('/cuenta', s(300, 150))).toBeNull();
  });
  it('respeta el gesto de atrás de iOS desde los bordes', () => {
    expect(swipeTarget('/finanzas', s(10, 200))).toBeNull();
    expect(swipeTarget('/finanzas', s(380, 200))).toBeNull();
  });
  it('ignora gestos cortos, lentos o verticales', () => {
    expect(swipeTarget('/finanzas', s(200, 160))).toBeNull();
    expect(swipeTarget('/finanzas', s(300, 150, 0, 1200))).toBeNull();
    expect(swipeTarget('/finanzas', s(300, 150, 140))).toBeNull();
  });
  it('fuera de las pestañas no hace nada', () => {
    expect(swipeTarget('/desconocida', s(300, 150))).toBeNull();
  });
});
