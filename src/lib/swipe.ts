import { TAB_ROOTS, tabIndex } from './transition';

/** Margen de los bordes: ahí iOS (Safari) reserva el gesto de atrás/adelante del navegador. */
export const EDGE = 24;
/** Recorrido a partir del cual se decide si el gesto es horizontal. Por debajo del umbral de scroll de iOS (10 px). */
const SLOP = 8;
/** El gesto tiene que ser claramente horizontal para no robar el scroll vertical. */
const RATIO = 1.3;
/** Fracción del ancho a partir de la cual se cambia de pestaña aunque se suelte despacio. */
const COMMIT = 0.4;
/** px/ms: un golpe rápido cambia aunque el recorrido sea corto. */
const FLICK = 0.3;
const MIN_FLICK_DX = 24;
const MIN_MS = 200;
const MAX_MS = 420;
/** Velocidad inicial de --ease-screen respecto a su media: así el cierre sale con la velocidad del dedo. */
const EASE_START = 2.25;

/** 1: hacia la pestaña siguiente (el dedo va a la izquierda). -1: hacia la anterior. */
export type SwipeDir = 1 | -1;

/** ¿El gesto es horizontal («x»), del scroll («y») o aún no se sabe? */
export function swipeAxis(dx: number, dy: number): 'pending' | 'x' | 'y' {
  if (Math.hypot(dx, dy) < SLOP) return 'pending';
  return Math.abs(dx) > Math.abs(dy) * RATIO ? 'x' : 'y';
}

/** Raíz de la pestaña vecina, o null en los extremos y fuera de las pestañas. Sin vuelta circular. */
export function neighborTab(path: string, dir: SwipeDir, tabs: readonly (readonly string[])[] = TAB_ROOTS): string | null {
  const from = tabIndex(path, tabs);
  return from < 0 ? null : (tabs[from + dir]?.[0] ?? null);
}

/** ¿Se cambia de pestaña al soltar? `distance` y `velocity` (px/ms) son positivos hacia la pestaña vecina. */
export function shouldChangeTab(distance: number, velocity: number, width: number): boolean {
  if (velocity < -0.1) return false;
  return distance > width * COMMIT || (velocity > FLICK && distance > MIN_FLICK_DX);
}

/** Duración de lo que queda de recorrido para continuar a la velocidad del dedo. */
export function settleMs(distance: number, velocity: number): number {
  if (distance < 1) return 0;
  return Math.round(Math.min(MAX_MS, Math.max(MIN_MS, (distance * EASE_START) / Math.max(Math.abs(velocity), 0.01))));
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
