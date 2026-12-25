import { useLayoutEffect } from 'react';
import { UserRound } from 'lucide-react';
import { useAvatar } from '../../lib/avatar';
import { activeSections, homePath, tabRoots, useLayout } from '../../lib/layout';
import { tabIndex } from '../../lib/transition';
import { SECTION_INFO } from '../layout/sections';
import { PageSkeleton } from './skeletons';

/** Rutas antiguas que redirigen: se dibuja ya la pantalla de destino. */
const MOVED: Record<string, string> = { '/ajustes': '/cuenta', '/simulador': '/finanzas/simulador', '/entreno/salud': '/fitness/salud' };

/** La app mientras se renueva la sesión: el menú ya en su sitio y la forma de la pantalla que se va a abrir. */
export function BootSkeleton() {
  const layout = useLayout();
  const avatar = useAvatar();
  useLayoutEffect(() => {
    const root = document.documentElement;
    return () => {
      root.setAttribute('data-booted', '');
      setTimeout(() => root.removeAttribute('data-booted'), 1000);
    };
  }, []);
  const at = window.location.pathname.replace(/(.)\/$/, '$1');
  const path = at === '/' ? homePath(layout) : (MOVED[at] ?? at);
  const active = tabIndex(path, tabRoots(layout));
  const icons = [...activeSections(layout).map((s) => SECTION_INFO[s.id].icon), UserRound];
  return (
    <div className="shell" aria-busy="true">
      <p className="sr-only" role="status">
        Cargando…
      </p>
      <div className="scroller">
        <main className="screen">
          <PageSkeleton path={path} />
        </main>
      </div>
      <div className="tabbar" aria-hidden="true">
        {icons.map((Icon, i) => (
          <a key={i} aria-current={i === active ? 'page' : undefined}>
            {i === icons.length - 1 && avatar ? <img className="tab-avatar" src={avatar} alt="" /> : <Icon size={25} strokeWidth={i === active ? 2.2 : 1.8} />}
          </a>
        ))}
      </div>
    </div>
  );
}
