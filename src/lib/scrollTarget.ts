/**
 * Una pantalla puede marcar con [data-scroll-target] dónde debe quedar al entrar (p. ej. la primera serie pendiente).
 * El shell pone el scroll arriba en cada navegación y después respeta esa marca.
 */
type Box = { top: number; bottom: number };

const GAP = 12;

/**
 * Scroll para ver `target`. Coordenadas del contenido; `head` y `foot` son lo que tapan la cabecera y las barras.
 * Con `group` se coloca su inicio bajo la cabecera, salvo que así no quepa el objetivo. Sin él, se mueve lo justo.
 */
export function scrollFor(target: Box, group: Box | null, view: { height: number; head: number; foot: number }): number {
  const least = target.bottom + GAP - (view.height - view.foot);
  const most = target.top - GAP - view.head;
  const wanted = group ? Math.max(group.top - GAP - view.head, least) : least;
  return Math.max(0, Math.min(wanted, most));
}

/** Lleva una tarjeta justo debajo de la cabecera fija. */
export function scrollToCard(scroller: HTMLElement, card: HTMLElement) {
  const head = scroller.querySelector<HTMLElement>('.session-head')?.offsetHeight ?? 0;
  scroller.scrollTo({ top: scroller.scrollTop + card.getBoundingClientRect().top - scroller.getBoundingClientRect().top - head - GAP });
}

/** Coloca el scroll en la marca, o arriba si no hay ninguna. */
export function applyScrollTarget(scroller: HTMLElement) {
  const el = scroller.querySelector<HTMLElement>('[data-scroll-target]');
  if (!el) {
    scroller.scrollTo({ top: 0 });
    return;
  }
  const base = scroller.getBoundingClientRect();
  const box = (e: Element): Box => {
    const r = e.getBoundingClientRect();
    return { top: r.top - base.top + scroller.scrollTop, bottom: r.bottom - base.top + scroller.scrollTop };
  };
  const covers = [...document.querySelectorAll('.tabbar, .action-bar')].map((e) => base.bottom - e.getBoundingClientRect().top);
  const group = el.dataset.scrollTarget === 'group' ? el.closest('.card') : null;
  scroller.scrollTo({
    top: scrollFor(box(el), group && box(group), {
      height: scroller.clientHeight,
      head: scroller.querySelector<HTMLElement>('.session-head')?.offsetHeight ?? 0,
      foot: Math.max(0, ...covers),
    }),
  });
}
