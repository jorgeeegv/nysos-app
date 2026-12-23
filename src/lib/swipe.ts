import { TAB_ROOTS, tabIndex } from './transition';

/** Margen de los bordes: ahí iOS (Safari) reserva el gesto de atrás/adelante del navegador. */
export const EDGE = 24;
const MIN_DX = 64;
const MAX_MS = 700;
/** El gesto tiene que ser claramente horizontal para no robar el scroll vertical. */
const RATIO = 1.6;

export type Swipe = { x0: number; y0: number; x1: number; y1: number; ms: number; width: number };

/**
 * Pestaña destino tras deslizar, o null si el gesto no cuenta.
 * Izquierda → siguiente pestaña; derecha → anterior. Sin vuelta circular.
 */
export function swipeTarget(path: string, s: Swipe, tabs: readonly (readonly string[])[] = TAB_ROOTS): string | null {
  const from = tabIndex(path, tabs);
  if (from < 0) return null;
  if (s.x0 < EDGE || s.x0 > s.width - EDGE) return null;
  const dx = s.x1 - s.x0;
  const dy = s.y1 - s.y0;
  if (Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * RATIO || s.ms > MAX_MS) return null;
  const to = from + (dx < 0 ? 1 : -1);
  return to >= 0 && to < tabs.length ? tabs[to]![0]! : null;
}

const SKIP = 'input, textarea, select, [contenteditable], dialog, .recharts-wrapper, [data-no-swipe]';

/** ¿El toque empieza en algo que ya usa el gesto horizontal (carrusel, tabla, gráfica, campo)? */
export function ownsHorizontalGesture(target: EventTarget | null, root: Element): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== root; el = el.parentElement) {
    if (el.matches(SKIP)) return true;
    if (el.scrollWidth > el.clientWidth + 1) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}
