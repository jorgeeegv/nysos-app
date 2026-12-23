import { describe, expect, it } from 'vitest';
import { FULL_LAYOUT, TEMPLATE, knownLayout, moveSection, routeAllowed, tabRoots, toggleBlock, toggleSection } from './layout';
import type { Layout } from './layout';
import { transitionTypes } from './transition';
import { swipeTarget } from './swipe';

const only = (...ids: string[]) => ['objetivos', 'finanzas', 'fitness'].filter((id) => !ids.includes(id)).reduce((l, id) => toggleSection(l, id as 'fitness', false), toggleSection(FULL_LAYOUT, 'inicio', false));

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
  it('Inicio se puede quitar, pero no quedarse sola', () => {
    const l = toggleSection(only('fitness'), 'inicio', true);
    expect(toggleSection(l, 'fitness', false)).toBe(l);
    expect(toggleSection(l, 'inicio', false).home).toBe('fitness');
  });
  it('menú, gesto y animación siguen el orden elegido', () => {
    const roots = tabRoots(moveSection(moveSection(only('finanzas', 'fitness'), 'fitness', -1), 'fitness', -1));
    expect(roots.map((r) => r[0])).toEqual(['/fitness', '/finanzas', '/cuenta']);
    expect(transitionTypes('/finanzas', '/entreno/plan', roots)).toEqual(['tab-back']);
    expect(swipeTarget('/entreno', { x0: 300, y0: 0, x1: 150, y1: 0, ms: 200, width: 390 }, roots)).toBe('/finanzas');
  });
  it('ignora secciones y bloques de una API más nueva', () => {
    const [objetivos, finanzas, , fitness] = FULL_LAYOUT.sections;
    const nueva = { id: 'futura', enabled: true, blocks: ['resumen'] };
    const l = { version: 1, home: 'futura', sections: [nueva, objetivos, finanzas, { ...fitness, blocks: ['rutina', 'futuro'] }] } as unknown as Layout;
    expect(knownLayout(l)).toEqual({ version: 1, home: 'objetivos', sections: [objetivos, finanzas, { ...fitness, blocks: ['rutina'] }] });
    expect(knownLayout({ version: 1, home: 'futura', sections: [nueva] } as unknown as Layout)).toBe(FULL_LAYOUT);
    expect(knownLayout(FULL_LAYOUT)).toEqual(FULL_LAYOUT);
  });
});
