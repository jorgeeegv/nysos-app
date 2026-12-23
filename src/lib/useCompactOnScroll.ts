import { useEffect, type RefObject } from 'react';

/** Sin eventos de scroll durante este tiempo se da por parado (iOS los emite en cada frame, también con inercia). */
const IDLE_MS = 140;
/** Ruido que no cuenta como bajar. */
const MIN_DELTA = 2;

/**
 * Marca `target` con data-compact mientras `scroller` baja y lo quita al parar o al subir. La animación es del CSS.
 * Escribe el atributo directamente para no volver a renderizar la app en cada scroll.
 */
export function useCompactOnScroll(scroller: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = scroller.current;
    const nav = target.current;
    if (!el || !nav) return;
    let last = el.scrollTop;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const expand = () => nav.removeAttribute('data-compact');
    const onScroll = () => {
      const top = el.scrollTop;
      const delta = top - last;
      last = top;
      clearTimeout(idle);
      idle = setTimeout(expand, IDLE_MS);
      // top <= 0: el rebote de iOS al llegar arriba también «baja», pero no es el usuario.
      if (top > 0 && delta > MIN_DELTA) nav.setAttribute('data-compact', '');
      else if (delta < -MIN_DELTA) expand();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(idle);
      el.removeEventListener('scroll', onScroll);
      expand();
    };
  }, [scroller, target]);
}
