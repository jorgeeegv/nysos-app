import { useSyncExternalStore } from 'react';
import type { paths } from '../api/schema';
import { getLocalUser, onLocalUserChange } from './localUser';

/**
 * Secciones del usuario: cuáles ve, en qué orden y cuál abre primero. El catálogo lo define la API
 * (nysos-api src/modules/layout/catalog.ts); aquí se guarda una copia local para arrancar al momento y sin conexión.
 */
export type Layout = paths['/account/layout/']['put']['requestBody']['content']['application/json'];
export type Section = Layout['sections'][number];
export type SectionId = Section['id'];
export type BlockId = Section['blocks'][number];

/** Plantilla genérica: lo que ve marcado un usuario nuevo. La entrada automática de gastos se activa aparte. */
export const TEMPLATE: Layout = {
  version: 1,
  home: 'inicio',
  sections: [
    { id: 'inicio', enabled: true, blocks: [] },
    { id: 'objetivos', enabled: true, blocks: [] },
    { id: 'finanzas', enabled: true, blocks: ['simulador'] },
    { id: 'fitness', enabled: true, blocks: ['rutina', 'suplementos', 'salud'] },
  ],
};

/** Todo activo: se usa si la API aún no tiene secciones o no responde y no hay copia local. */
export const FULL_LAYOUT: Layout = {
  ...TEMPLATE,
  sections: TEMPLATE.sections.map((s) => (s.id === 'finanzas' ? { ...s, blocks: ['ingesta', 'simulador'] } : s)),
};

/**
 * Quita secciones y bloques que esta versión no conoce: con la app en caché, la API puede ir por delante.
 * Si no queda ninguna activa, se enseña todo.
 */
export function knownLayout(l: Layout): Layout {
  const sections = l.sections.flatMap((s) => {
    const known = FULL_LAYOUT.sections.find((k) => k.id === s.id);
    return known ? [{ ...s, blocks: s.blocks.filter((b) => known.blocks.includes(b)) }] : [];
  });
  const active = sections.filter((s) => s.enabled);
  if (!active.length) return FULL_LAYOUT;
  return { ...l, sections, home: active.some((s) => s.id === l.home) ? l.home : active[0]!.id };
}

const ROOTS: Record<SectionId, readonly string[]> = { inicio: ['/inicio'], objetivos: ['/objetivos'], finanzas: ['/finanzas'], fitness: ['/fitness', '/entreno'] };

/** Rutas que dependen de un bloque; gana el prefijo más largo. El resto solo depende de su sección. */
const BLOCK_ROUTES: [string, SectionId, BlockId][] = [
  ['/finanzas/simulador', 'finanzas', 'simulador'],
  ['/fitness/salud', 'fitness', 'salud'],
  ['/fitness/sueno', 'fitness', 'salud'],
  ['/entreno/suplementos', 'fitness', 'suplementos'],
  ['/entreno/recordatorio', 'fitness', 'suplementos'],
  ['/entreno', 'fitness', 'rutina'],
];

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);
const section = (l: Layout, id: SectionId) => l.sections.find((s) => s.id === id && s.enabled);

export const activeSections = (l: Layout) => l.sections.filter((s) => s.enabled);
export const hasBlock = (l: Layout, id: SectionId, block: BlockId) => section(l, id)?.blocks.includes(block) ?? false;
export const homePath = (l: Layout) => `/${l.home}` as const;

/** Rutas raíz de las pestañas visibles, en orden de menú (Cuenta siempre la última). */
export const tabRoots = (l: Layout): readonly (readonly string[])[] => [...activeSections(l).map((s) => ROOTS[s.id]), ['/cuenta']];

/** ¿Se puede abrir esta ruta con las secciones activas? Las rutas fuera de las secciones siempre. */
export function routeAllowed(l: Layout, path: string): boolean {
  const block = BLOCK_ROUTES.find(([root]) => under(path, root));
  if (block) return hasBlock(l, block[1], block[2]);
  const id = (Object.keys(ROOTS) as SectionId[]).find((k) => ROOTS[k].some((r) => under(path, r)));
  return !id || Boolean(section(l, id));
}

/** Inicio resume las demás: tiene que quedar activa al menos una sección con contenido propio. */
export const canDisable = (l: Layout, id: SectionId) => id === 'inicio' || activeSections(l).some((s) => s.id !== id && s.id !== 'inicio');

/** Activa o quita una sección. Si se quita la que abre la app, pasa a serlo la primera activa. */
export function toggleSection(l: Layout, id: SectionId, enabled: boolean): Layout {
  if (!enabled && !canDisable(l, id)) return l;
  const sections = l.sections.map((s) => (s.id === id ? { ...s, enabled } : s));
  const active = sections.filter((s) => s.enabled);
  return { ...l, sections, home: active.some((s) => s.id === l.home) ? l.home : active[0]!.id };
}

export const toggleBlock = (l: Layout, id: SectionId, block: BlockId, on: boolean): Layout => ({
  ...l,
  sections: l.sections.map((s) => (s.id === id ? { ...s, blocks: on ? [...new Set([...s.blocks, block])] : s.blocks.filter((b) => b !== block) } : s)),
});

export function moveSection(l: Layout, id: SectionId, delta: -1 | 1): Layout {
  const from = l.sections.findIndex((s) => s.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= l.sections.length) return l;
  const sections = [...l.sections];
  [sections[from], sections[to]] = [sections[to]!, sections[from]!];
  return { ...l, sections };
}

// ───────────────────────── estado ─────────────────────────

/** undefined: aún no se sabe. null: usuario nuevo, toca el primer uso. */
type State = Layout | null | undefined;

const cacheKey = () => {
  const user = getLocalUser();
  return user ? `nysos/layout/${user}` : null;
};

function readCache(): State {
  try {
    const key = cacheKey();
    const raw = key && localStorage.getItem(key);
    const l = raw ? (JSON.parse(raw) as Layout) : null;
    return l?.version === 1 && Array.isArray(l.sections) ? knownLayout(l) : undefined;
  } catch {
    return undefined;
  }
}

let state: State = readCache();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

onLocalUserChange(() => {
  state = readCache();
  emit();
});

export function setLayout(value: Layout | null, { cache = true } = {}) {
  const next = value && knownLayout(value);
  state = next;
  if (cache && next) {
    try {
      const key = cacheKey();
      if (key) localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* modo privado: solo para esta sesión */
    }
  }
  emit();
}

export const getLayoutState = () => state;
/** Layout vigente fuera de React (rutas, gestos). */
export const currentLayout = () => state ?? FULL_LAYOUT;

export function useLayoutState(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
export const useLayout = () => useLayoutState() ?? FULL_LAYOUT;
