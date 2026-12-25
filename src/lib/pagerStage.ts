import type { RefObject } from 'react';
import { settleMs, type SwipeDir } from './swipe';

/** Igual que --ease-screen en index.css. */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const shift = (px: number) => `translate3d(${px}px, 0, 0)`;

type Run = { from: number; to: number; duration: number; main: Animation };

/**
 * Coloca la pantalla actual y la vecina como dos páginas contiguas. Escribe en el DOM directamente
 * para no volver a renderizar en cada movimiento del dedo.
 */
export class PagerStage {
  /** Desplazamiento de la pantalla actual, en px. */
  x = 0;
  /** Se está cerrando el gesto o navegando: no se admite otro hasta terminar. */
  busy = false;
  private dir: SwipeDir = 1;
  private run: Run | null = null;
  private readonly main: RefObject<HTMLElement | null>;
  private readonly peek: RefObject<HTMLElement | null>;

  constructor(main: RefObject<HTMLElement | null>, peek: RefObject<HTMLElement | null>) {
    this.main = main;
    this.peek = peek;
  }

  get width() {
    return this.main.current?.clientWidth || window.innerWidth;
  }

  begin(dir: SwipeDir) {
    this.dir = dir;
    document.documentElement.toggleAttribute('data-swiping', true);
  }

  place(x: number) {
    this.x = x;
    if (this.main.current) this.main.current.style.transform = shift(x);
    if (this.peek.current) this.peek.current.style.transform = shift(this.peekX(x));
  }

  /** La vecina puede terminar de pintarse con el gesto empezado o ya soltado: se une donde vaya. */
  join() {
    this.place(this.x);
    if (!this.run) return;
    const anim = this.animatePeek(this.run);
    if (anim) anim.currentTime = this.run.main.currentTime;
  }

  settle(to: number, velocity: number, done: () => void) {
    const el = this.main.current;
    if (!el) return done();
    const from = this.x;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0 : settleMs(Math.abs(to - from), velocity);
    this.busy = true;
    this.place(to);
    const main = el.animate([{ transform: shift(from) }, { transform: shift(to) }], { duration, easing: EASE });
    this.run = { from, to, duration, main };
    this.animatePeek(this.run);
    main.onfinish = () => {
      this.run = null;
      done();
    };
  }

  reset() {
    this.run?.main.cancel();
    this.run = null;
    this.busy = false;
    this.x = 0;
    if (this.main.current) this.main.current.style.transform = '';
    document.documentElement.toggleAttribute('data-swiping', false);
  }

  private peekX(x: number) {
    return x + this.dir * this.width;
  }

  private animatePeek({ from, to, duration }: Run) {
    return this.peek.current?.animate([{ transform: shift(this.peekX(from)) }, { transform: shift(this.peekX(to)) }], { duration, easing: EASE });
  }
}
