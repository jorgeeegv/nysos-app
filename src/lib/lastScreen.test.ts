import { describe, expect, it } from 'vitest';
import { readLastScreen, restoreHref, screenHref, writeLastScreen } from './lastScreen';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('screenHref', () => {
  it('guarda ruta y búsqueda de las pestañas', () => {
    expect(screenHref('/finanzas/movimientos', '?month=2026-11')).toBe('/finanzas/movimientos?month=2026-11');
    expect(screenHref('/entreno/sesion/3/2', '')).toBe('/entreno/sesion/3/2');
    expect(screenHref('/cuenta', '')).toBe('/cuenta');
  });
  it('quita parámetros de un solo uso', () => {
    expect(screenHref('/finanzas', '?revisar=0b0c8f3e-2d5a-4c1e-9f7a-1234567890ab')).toBe('/finanzas');
  });
  it('no recuerda pantallas de paso ni rutas ajenas', () => {
    expect(screenHref('/entreno/recordatorio', '?s=1')).toBeNull();
    expect(screenHref('/', '')).toBeNull();
    expect(screenHref('//evil.com/finanzas', '')).toBeNull();
    expect(screenHref('/ajustes', '')).toBeNull();
  });
});

describe('restoreHref', () => {
  it('vuelve a la última pantalla o a Objetivos', () => {
    expect(restoreHref({ href: '/fitness/sueno?dia=2026-12-14', scroll: 0 })).toBe('/fitness/sueno?dia=2026-12-14');
    expect(restoreHref(null)).toBe('/objetivos');
    expect(restoreHref({ href: 'https://evil.com/finanzas', scroll: 0 })).toBe('/finanzas');
    expect(restoreHref({ href: '/nada', scroll: 0 })).toBe('/objetivos');
  });
});

describe('storage', () => {
  it('lee lo escrito y tolera datos corruptos', () => {
    const s = memory();
    writeLastScreen({ href: '/fitness', scroll: 420.6 }, s);
    expect(readLastScreen(s)).toEqual({ href: '/fitness', scroll: 421 });
    s.m.set('nysos/last-screen', '{roto');
    expect(readLastScreen(s)).toBeNull();
    s.m.set('nysos/last-screen', JSON.stringify({ href: '/cuenta', scroll: -5 }));
    expect(readLastScreen(s)).toEqual({ href: '/cuenta', scroll: 0 });
  });
});
