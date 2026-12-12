/** Rutas raíz de cada pestaña del menú inferior, en su orden visual. */
export const TAB_ROOTS = [['/objetivos'], ['/finanzas'], ['/fitness', '/entreno'], ['/cuenta']] as const;

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

/** Pestaña (0-3) a la que pertenece una ruta; -1 si ninguna. */
export const tabIndex = (path: string) => TAB_ROOTS.findIndex((roots) => roots.some((r) => under(path, r)));

const depth = (path: string) => path.split('/').filter(Boolean).length;

export type TransitionType = 'tab-forward' | 'tab-back' | 'push' | 'pop';

/**
 * Tipo de transición entre dos rutas: entre pestañas desliza según su orden en el menú;
 * dentro de una pestaña, entrar a un detalle avanza y volver retrocede. Misma ruta: sin animación.
 */
export function transitionTypes(from: string | undefined, to: string): TransitionType[] | false {
  if (!from || from === to) return false;
  const a = tabIndex(from);
  const b = tabIndex(to);
  if (a !== b && a >= 0 && b >= 0) return [b > a ? 'tab-forward' : 'tab-back'];
  return [depth(to) >= depth(from) ? 'push' : 'pop'];
}
