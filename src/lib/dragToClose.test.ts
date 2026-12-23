import { describe, expect, it } from 'vitest';
import { dragDirection, shouldDismiss } from './dragToClose';

describe('dragDirection', () => {
  it('espera a que el dedo se mueva lo suficiente', () => expect(dragDirection(1, 4)).toBe('pending'));
  it('solo arrastra hacia abajo', () => {
    expect(dragDirection(3, 12)).toBe('down');
    expect(dragDirection(0, -12)).toBe('other');
    expect(dragDirection(20, 12)).toBe('other');
  });
});

describe('shouldDismiss', () => {
  it('cierra por recorrido', () => {
    expect(shouldDismiss(150, 0, 800)).toBe(true);
    expect(shouldDismiss(100, 0, 800)).toBe(false);
  });
  it('en hojas bajas pide menos recorrido', () => expect(shouldDismiss(70, 0, 200)).toBe(true));
  it('cierra con un golpe rápido, pero no con un roce', () => {
    expect(shouldDismiss(40, 0.9, 800)).toBe(true);
    expect(shouldDismiss(10, 0.9, 800)).toBe(false);
  });
  it('no cierra si el dedo vuelve hacia arriba', () => expect(shouldDismiss(300, -0.4, 800)).toBe(false));
});
