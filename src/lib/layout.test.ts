import { describe, expect, it } from 'vitest';
import { FULL_LAYOUT, TEMPLATE, moveSection, routeAllowed, tabRoots, toggleBlock, toggleSection } from './layout';
import { transitionTypes } from './transition';
import { swipeTarget } from './swipe';

const only = (...ids: string[]) => ['objetivos', 'finanzas', 'fitness'].filter((id) => !ids.includes(id)).reduce((l, id) => toggleSection(l, id as 'fitness', false), FULL_LAYOUT);

describe('secciones', () => {
  it('oculta rutas de secciones y bloques desactivados, pero nunca Cuenta', () => {
    const l = toggleBlock(only('fitness'), 'fitness', 'rutina', false);
    expect(['/fitness', '/fitness/salud', '/entreno/suplementos', '/cuenta', '/'].every((p) => routeAllowed(l, p))).toBe(true);
    expect(['/finanzas', '/finanzas/simulador', '/objetivos', '/entreno', '/entreno/plan'].some((p) => routeAllowed(l, p))).toBe(false);
  });
  it('la plantilla no activa la entrada automática de gastos', () => {
    expect(TEMPLATE.sections.find((s) => s.id === 'finanzas')?.blocks).toEqual(['simulador']);
  });
  it('no deja quitar la última sección y recoloca el inicio', () => {
    const l = only('finanzas');
    expect(l.home).toBe('finanzas');
    expect(toggleSection(l, 'finanzas', false)).toBe(l);
  });
  it('menú, gesto y animación siguen el orden elegido', () => {
    const roots = tabRoots(moveSection(only('finanzas', 'fitness'), 'fitness', -1));
    expect(roots.map((r) => r[0])).toEqual(['/fitness', '/finanzas', '/cuenta']);
    expect(transitionTypes('/finanzas', '/entreno/plan', roots)).toEqual(['tab-back']);
    expect(swipeTarget('/entreno', { x0: 300, y0: 0, x1: 150, y1: 0, ms: 200, width: 390 }, roots)).toBe('/finanzas');
  });
});
