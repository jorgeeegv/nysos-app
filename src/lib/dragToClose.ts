import { useEffect, type RefObject } from 'react';

/** Recorrido a partir del cual se decide si el gesto es vertical. */
const SLOP = 6;
const MAX_DISTANCE = 140;
/** px/ms: un golpe rápido cierra aunque el recorrido sea corto. */
const FLICK = 0.4;
const MIN_FLICK_DY = 24;
/** Ventana para medir la velocidad al soltar. */
const VELOCITY_MS = 100;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

export type Direction = 'pending' | 'down' | 'other';

/** ¿Hacia dónde va el dedo? Solo «down» arrastra; el resto se deja al scroll. */
export function dragDirection(dx: number, dy: number): Direction {
  if (Math.hypot(dx, dy) < SLOP) return 'pending';
  return dy > Math.abs(dx) ? 'down' : 'other';
}

/** ¿Se cierra al soltar? Por recorrido o por velocidad, salvo que el dedo ya estuviera volviendo hacia arriba. */
export function shouldDismiss(dy: number, velocity: number, height: number): boolean {
  if (velocity < -0.1) return false;
  return dy > Math.min(MAX_DISTANCE, height * 0.3) || (velocity > FLICK && dy > MIN_FLICK_DY);
}

/** Hay contenido por encima: el gesto hacia abajo le corresponde al scroll. La cabecera [data-grab] siempre arrastra. */
function belongsToScroll(target: Element, dialog: HTMLElement): boolean {
  if (target.closest('[data-grab]')) return false;
  for (let el: Element | null = target; el; el = el === dialog ? null : el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Cierra un <dialog> modal deslizándolo hacia abajo. Cierra con dialog.close(), igual que Escape:
 * el componente se entera por su onClose.
 */
export function useDragToClose(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    let start: { x: number; y: number } | null = null;
    let dragging = false;
    let closing = false;
    let dy = 0;
    let samples: { y: number; t: number }[] = [];
    let anim: Animation | null = null;

    function place(y: number) {
      dy = y;
      d!.style.transform = y ? `translateY(${y}px)` : '';
      d!.style.setProperty('--drag', String(Math.min(1, y / (d!.offsetHeight || 1))));
    }

    function settle(to: number, done: () => void) {
      const from = dy;
      delete d!.dataset.dragging;
      d!.dataset.settling = '';
      place(to);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      anim = d!.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: reduced ? 0 : 240, easing: EASE });
      anim.onfinish = () => {
        anim = null;
        delete d!.dataset.settling;
        done();
      };
    }

    function reset() {
      anim?.cancel();
      anim = null;
      start = null;
      dragging = closing = false;
      place(0);
      d!.style.animation = '';
      delete d!.dataset.dragging;
      delete d!.dataset.settling;
    }

    function release(dismiss: boolean) {
      start = null;
      if (!dragging) return;
      dragging = false;
      if (!dismiss) return settle(0, () => {});
      closing = true;
      settle(dy + window.innerHeight - d!.getBoundingClientRect().top, () => {
        d!.close();
        reset();
      });
    }

    function onStart(e: TouchEvent) {
      if (closing) return;
      if (e.touches.length > 1) return release(false);
      const target = e.target as Element;
      const t = e.touches[0]!;
      // Otro diálogo anidado, el fondo, o el campo que se está editando (ahí el dedo mueve el cursor).
      if (target.closest('dialog') !== d || t.clientY < d!.getBoundingClientRect().top) return;
      if (target === document.activeElement && target.matches('input, textarea')) return;
      if (belongsToScroll(target, d!)) return;
      start = { x: t.clientX, y: t.clientY };
      samples = [{ y: t.clientY, t: e.timeStamp }];
    }

    function onMove(e: TouchEvent) {
      if (!start) return;
      const t = e.touches[0]!;
      const x = t.clientX - start.x;
      const y = t.clientY - start.y;
      if (!dragging) {
        const dir = dragDirection(x, y);
        // Si el navegador ya está haciendo scroll, el evento no se puede cancelar y el gesto es suyo.
        if (dir === 'other' || !e.cancelable) {
          start = null;
          return;
        }
        // iOS decide en el primer movimiento si hace scroll: hay que frenarlo antes de superar el umbral.
        if (dir === 'pending') {
          if (y > Math.abs(x)) e.preventDefault();
          return;
        }
        anim?.cancel();
        anim = null;
        delete d!.dataset.settling;
        dragging = true;
        d!.dataset.dragging = '';
        // La animación de entrada también mueve transform. No se restaura hasta cerrar: volvería a reproducirse.
        d!.style.animation = 'none';
      }
      if (e.cancelable) e.preventDefault();
      place(Math.max(0, y));
      samples.push({ y: t.clientY, t: e.timeStamp });
      while (samples.length > 2 && e.timeStamp - samples[0]!.t > VELOCITY_MS) samples.shift();
    }

    function onEnd(e: TouchEvent) {
      const first = samples[0];
      const last = samples.at(-1);
      // Si el dedo se queda quieto antes de soltar, el tiempo en reposo cuenta y la velocidad cae.
      const velocity = first && last ? (last.y - first.y) / Math.max(1, e.timeStamp - first.t) : 0;
      release(shouldDismiss(dy, velocity, d!.offsetHeight));
    }
    const onCancel = () => release(false);

    d.addEventListener('touchstart', onStart, { passive: true });
    d.addEventListener('touchmove', onMove, { passive: false });
    d.addEventListener('touchend', onEnd);
    d.addEventListener('touchcancel', onCancel);
    d.addEventListener('close', reset);
    return () => {
      reset();
      d.removeEventListener('touchstart', onStart);
      d.removeEventListener('touchmove', onMove);
      d.removeEventListener('touchend', onEnd);
      d.removeEventListener('touchcancel', onCancel);
      d.removeEventListener('close', reset);
    };
  }, [ref]);
}
