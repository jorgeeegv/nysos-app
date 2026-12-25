import { describe, expect, it } from 'vitest';
import { neighborTab, settleMs, shouldChangeTab, swipeAxis } from './swipe';

describe('swipeAxis', () => {
  it('espera a tener recorrido suficiente', () => {
    expect(swipeAxis(5, 3)).toBe('pending');
  });
  it('solo cuenta como horizontal si lo es claramente', () => {
    expect(swipeAxis(-20, 6)).toBe('x');
    expect(swipeAxis(20, 18)).toBe('y');
    expect(swipeAxis(2, -20)).toBe('y');
  });
});

describe('neighborTab', () => {
  it('da la pestaña siguiente y la anterior, también desde una pantalla interior', () => {
    expect(neighborTab('/objetivos', 1)).toBe('/finanzas');
    expect(neighborTab('/fitness', -1)).toBe('/inicio');
    expect(neighborTab('/entreno/plan', 1)).toBe('/cuenta');
  });
  it('no da la vuelta en los extremos', () => {
    expect(neighborTab('/objetivos', -1)).toBeNull();
    expect(neighborTab('/cuenta', 1)).toBeNull();
  });
  it('fuera de las pestañas no hay vecina', () => {
    expect(neighborTab('/desconocida', 1)).toBeNull();
  });
});

describe('shouldChangeTab', () => {
  it('cambia por recorrido o por golpe rápido', () => {
    expect(shouldChangeTab(170, 0, 390)).toBe(true);
    expect(shouldChangeTab(40, 0.6, 390)).toBe(true);
  });
  it('vuelve si se queda corto o el dedo ya iba de vuelta', () => {
    expect(shouldChangeTab(100, 0.1, 390)).toBe(false);
    expect(shouldChangeTab(15, 0.9, 390)).toBe(false);
    expect(shouldChangeTab(300, -0.4, 390)).toBe(false);
  });
});

describe('settleMs', () => {
  it('va más rápido cuanto más rápido iba el dedo, dentro de unos límites', () => {
    expect(settleMs(300, 0)).toBe(420);
    expect(settleMs(300, 5)).toBe(200);
    expect(settleMs(200, 1.5)).toBe(300);
    expect(settleMs(0, 1)).toBe(0);
  });
});
