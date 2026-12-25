import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { currentLayout, tabRoots } from './layout';
import { PagerStage } from './pagerStage';
import { EDGE, neighborTab, ownsHorizontalGesture, shouldChangeTab, swipeAxis, type SwipeDir } from './swipe';

/** Ventana para medir la velocidad al soltar. */
const VELOCITY_MS = 100;
/** Resistencia al arrastrar donde no hay más pestañas. */
const RUBBER = 0.25;
/** Si la navegación no llega a terminar, la pantalla no se queda fuera de sitio. */
const STUCK_MS = 1500;

type Touching = { x0: number; y0: number; samples: { x: number; t: number }[] };
type Drag = { dir: SwipeDir; to: string | null };

/**
 * Deslizar en horizontal cambia de pestaña con la pantalla vecina pegada al dedo, como un paginador nativo.
 * La vecina (`peek`) solo se pinta durante el gesto; cuando llega a su sitio se navega y se retira.
 * No actúa desde los bordes (gesto de atrás de iOS) ni si el toque empieza en algo con scroll horizontal, una gráfica o un campo.
 * `shown` es la ruta que ya está pintada.
 */
export function useTabPager(scroller: RefObject<HTMLElement | null>, path: string, shown: string | undefined) {
  const navigate = useNavigate();
  const peekRef = useRef<HTMLDivElement>(null);
  const [stage] = useState(() => new PagerStage(scroller, peekRef));
  const [peek, setPeek] = useState<string | null>(null);
  /** Pestaña a la que se va: el menú la marca en cuanto se suelta el dedo. */
  const [target, setTarget] = useState<string | null>(null);
  const stuck = useRef<ReturnType<typeof setTimeout>>(undefined);
  const current = useRef(path);
  useLayoutEffect(() => {
    current.current = path;
  }, [path]);

  const reset = useCallback(() => {
    clearTimeout(stuck.current);
    stage.reset();
    setPeek(null);
    setTarget(null);
  }, [stage]);

  useLayoutEffect(() => {
    if (peek) stage.join();
  }, [peek, stage]);

  // La pantalla nueva ya está en su sitio: la vecina se retira en el mismo pintado.
  useLayoutEffect(() => {
    // Ya se ha visto llegar: sus animaciones de entrada no se repiten.
    scroller.current?.toggleAttribute('data-swiped', stage.busy);
    reset();
  }, [shown, scroller, stage, reset]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let touching: Touching | null = null;
    let drag: Drag | null = null;

    function release(change: boolean, velocity: number) {
      const d = drag;
      touching = drag = null;
      if (!d) return;
      const { to, dir } = d;
      if (!change || !to) return stage.settle(0, velocity, reset);
      setTarget(to);
      stage.settle(-dir * stage.width, velocity, () => {
        stuck.current = setTimeout(reset, STUCK_MS);
        void navigate({ to, viewTransition: false });
      });
    }

    function begin(dir: SwipeDir) {
      const to = neighborTab(current.current, dir, tabRoots(currentLayout()));
      drag = { dir, to };
      stage.begin(dir);
      // En transición de React: pintar la vecina no frena el dedo.
      startTransition(() => setPeek(to));
    }

    const onStart = (e: TouchEvent) => {
      if (stage.busy) return;
      if (e.touches.length > 1) return release(false, 0);
      const t = e.touches[0]!;
      if (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE || ownsHorizontalGesture(e.target, el)) return;
      touching = { x0: t.clientX, y0: t.clientY, samples: [] };
    };

    const onMove = (e: TouchEvent) => {
      if (!touching) return;
      const t = e.touches[0]!;
      if (!drag) {
        const dx = t.clientX - touching.x0;
        const axis = swipeAxis(dx, t.clientY - touching.y0);
        if (axis === 'pending') return;
        // No cancelable: el navegador ya está haciendo scroll y el gesto es suyo.
        if (axis === 'y' || !e.cancelable) {
          touching = null;
          return;
        }
        // Se cuenta desde aquí para que la pantalla no dé un salto.
        touching.x0 = t.clientX;
        begin(dx < 0 ? 1 : -1);
      }
      if (e.cancelable) e.preventDefault();
      touching.samples = [...touching.samples.filter((s) => e.timeStamp - s.t < VELOCITY_MS), { x: t.clientX, t: e.timeStamp }];
      const { dir, to } = drag!;
      const along = Math.min(stage.width, Math.max(0, (touching.x0 - t.clientX) * dir));
      stage.place(-dir * (to ? along : along * RUBBER));
    };

    const onEnd = (e: TouchEvent) => {
      if (!touching || !drag) {
        touching = null;
        return;
      }
      const recent = touching.samples.filter((s) => e.timeStamp - s.t < VELOCITY_MS);
      const [first, last] = [recent[0], recent.at(-1)];
      const velocity = first && last && last.t > first.t ? ((first.x - last.x) / (last.t - first.t)) * drag.dir : 0;
      release(shouldChangeTab(Math.abs(stage.x), velocity, stage.width), velocity);
    };
    const onCancel = () => release(false, 0);

    el.addEventListener('touchstart', onStart, { passive: true });
    // No pasivo: con el gesto ya horizontal hay que impedir que además se mueva el scroll.
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onCancel);
      reset();
    };
  }, [scroller, navigate, stage, reset]);

  return { peek, peekRef, target };
}
