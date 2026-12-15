import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { createRootRoute, createRoute, createRouter, Link, useNavigate, Outlet, redirect, RouterProvider, useRouterState, useSearch } from '@tanstack/react-router';
import { Dumbbell, Target, UserRound, Wallet } from 'lucide-react';
import { useAuth } from './features/auth/AuthContext';
import { SettingsPage as AccountPage } from './features/settings/SettingsPage';
import { useAccount } from './features/settings/account';
import { Toaster } from './features/training/ui';
import { setTheme } from './lib/theme';
import { useAvatar } from './lib/avatar';
import { TAB_ROOTS, transitionTypes } from './lib/transition';
import { ownsHorizontalGesture, swipeTarget } from './lib/swipe';
import { readLastScreen, restoreHref, screenHref, writeLastScreen } from './lib/lastScreen';
import { LoginPage } from './features/auth/LoginPage';
import { GoalsPage } from './features/goals/GoalsPage';
import { FinancePanel } from './features/finance/FinancePanel';
import { TransactionsPage } from './features/finance/TransactionsPage';
import { SimulatorPage } from './features/simulator/SimulatorPage';
import { FitnessPanel } from './features/fitness/FitnessPanel';
import { BackTo, SubHeader } from './ui/Tile';
import { TrainingLayout } from './features/training/TrainingLayout';
import { HomePage } from './features/training/HomePage';
import { PlanPage } from './features/training/PlanPage';
import { SessionPage } from './features/training/SessionPage';
import { ExcelPage } from './features/training/ExcelPage';
import { SettingsPage } from './features/training/SettingsPage';
import { HealthPage } from './features/training/HealthPage';
import { SupplementsPage } from './features/training/SupplementsPage';
import { ReminderPage } from './features/training/reminders/ReminderPage';
import { validateReminderSearch } from './features/training/reminders/search';
import { SleepPage } from './features/fitness/SleepPage';

type SleepSearch = { dia?: string };
const validateSleepSearch = (s: Record<string, unknown>): SleepSearch => ({ dia: typeof s.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dia) ? s.dia : undefined });
import { useReminderSync } from './features/training/reminders/sync';
import './features/training/training.css';

/** El tema guardado en la cuenta manda al cargar (así se sincroniza entre dispositivos). */
function useAccountTheme() {
  const theme = useAccount().data?.theme;
  useEffect(() => {
    if (theme) setTheme(theme);
  }, [theme]);
}

const TABS = [
  { to: '/objetivos', label: 'Objetivos', icon: Target, match: TAB_ROOTS[0] },
  { to: '/finanzas', label: 'Finanzas', icon: Wallet, match: TAB_ROOTS[1] },
  { to: '/fitness', label: 'Fitness', icon: Dumbbell, match: TAB_ROOTS[2] },
  { to: '/cuenta', label: 'Cuenta', icon: UserRound, match: TAB_ROOTS[3] },
] as const;

/** Menú flotante con efecto cristal: el contenido hace scroll por debajo. */
function TabBar({ path }: { path: string }) {
  const avatar = useAvatar();
  return (
    <nav className="tabbar" aria-label="Secciones">
      {TABS.map(({ to, label, icon: Icon, match }) => {
        const active = match.some((m) => path === m || path.startsWith(`${m}/`));
        return (
          <Link key={to} to={to} aria-current={active ? 'page' : undefined}>
            {to === '/cuenta' && avatar ? <img className="tab-avatar" src={avatar} alt="" /> : <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />}
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function Shell() {
  useAccountTheme();
  useViewportReset();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // resolvedLocation cambia dentro de la transición (location cambia antes): la captura de la pantalla
  // saliente conserva su scroll y la entrante ya está arriba. Layout effect para que ocurra antes de pintar.
  const shown = useRouterState({ select: (s) => s.resolvedLocation?.pathname });
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [shown]);
  useTabSwipe(scroller, path);
  useLastScreen(scroller);
  // El menú inferior se ve siempre: el documento no hace scroll, solo .scroller, así el menú no depende del viewport de iOS.
  return (
    <div className="shell">
      <div className="scroller" ref={scroller}>
        <main className="screen">
          <Outlet />
        </main>
      </div>
      <TabBar path={path} />
      <Toaster />
    </div>
  );
}

function HealthRoute() {
  return (
    <section className="stack training">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow="Garmin" title="Salud" />
      <HealthPage />
    </section>
  );
}
function SleepRoute() {
  const search = useSearch({ strict: false }) as SleepSearch;
  return <SleepPage day={search.dia} />;
}
function SimulatorRoute() {
  return (
    <section className="stack">
      <BackTo to="/finanzas" label="Finanzas" />
      <SimulatorPage />
    </section>
  );
}

function ReminderRoute() {
  const search = useSearch({ strict: false }) as ReturnType<typeof validateReminderSearch>;
  return <ReminderPage search={search} />;
}

/**
 * Deslizar en horizontal cambia de pestaña (con la misma transición que el menú).
 * Listeners pasivos: nunca bloquea el scroll vertical. No actúa desde los bordes (gesto de atrás de iOS)
 * ni si el toque empieza en algo con scroll horizontal, una gráfica o un campo.
 */
function useTabSwipe(ref: RefObject<HTMLDivElement | null>, path: string) {
  const navigate = useNavigate();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start: { x: number; y: number; t: number } | null = null;
    const onStart = (e: TouchEvent) => {
      start = e.touches.length === 1 && !ownsHorizontalGesture(e.target, el) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null;
    };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const to = swipeTarget(path, { x0: start.x, y0: start.y, x1: t.clientX, y1: t.clientY, ms: e.timeStamp - start.t, width: window.innerWidth });
      start = null;
      if (to) void navigate({ to });
    };
    const cancel = () => {
      start = null;
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', cancel);
    };
  }, [ref, path, navigate]);
}

/**
 * Recuerda la pantalla visible (ruta, búsqueda y scroll) para reabrir la app donde se dejó.
 * La ruta se guarda en cada navegación; el scroll, al pasar a segundo plano (iOS puede matar la PWA después sin avisar).
 * Al arrancar en la pantalla guardada se recupera su scroll, reintentando mientras llegan los datos.
 */
function useLastScreen(ref: RefObject<HTMLDivElement | null>) {
  const href = useRouterState({ select: (s) => (s.resolvedLocation ? screenHref(s.resolvedLocation.pathname, s.resolvedLocation.searchStr) : null) });
  const pendingScroll = useRef(readLastScreen());

  useEffect(() => {
    if (!href) return;
    const saved = pendingScroll.current;
    pendingScroll.current = null;
    const el = ref.current;
    if (!saved || saved.href !== href || !saved.scroll || !el) {
      writeLastScreen({ href, scroll: 0 });
      return;
    }
    // El contenido carga después (React Query): se reintenta hasta 2,5 s o hasta que el usuario toque.
    let raf = 0;
    const until = performance.now() + 2500;
    const stop = () => cancelAnimationFrame(raf);
    const step = () => {
      el.scrollTop = saved.scroll;
      if (Math.abs(el.scrollTop - saved.scroll) > 1 && performance.now() < until) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    el.addEventListener('touchstart', stop, { once: true, passive: true });
    el.addEventListener('wheel', stop, { once: true, passive: true });
    return () => {
      stop();
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('wheel', stop);
    };
  }, [href, ref]);

  useEffect(() => {
    if (!href) return;
    const save = () => writeLastScreen({ href, scroll: ref.current?.scrollTop ?? 0 });
    const onVisibility = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', save);
    };
  }, [href, ref]);
}

/**
 * iOS 26 deja visualViewport.offsetTop > 0 al cerrar el teclado y desplaza todo lo position: fixed
 * (https://developer.apple.com/forums/thread/800125). Como el documento nunca hace scroll aquí, devolverlo a 0 es seguro.
 */
function useViewportReset() {
  useEffect(() => {
    const vv = window.visualViewport;
    let raf = 0;
    const reset = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (window.scrollY !== 0 || (vv && vv.offsetTop !== 0 && vv.scale === 1)) window.scrollTo(0, 0);
      });
    };
    document.addEventListener('focusout', reset);
    vv?.addEventListener('resize', reset);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('focusout', reset);
      vv?.removeEventListener('resize', reset);
    };
  }, []);
}

const rootRoute = createRootRoute({ component: Shell });
const go = (to: string) => () => {
  throw redirect({ to, replace: true });
};
/** '/' es el start_url de la PWA: al abrirla se vuelve a la última pantalla de este dispositivo. */
const resume = () => {
  const url = new URL(restoreHref(readLastScreen()), window.location.origin);
  throw redirect({ to: url.pathname, search: Object.fromEntries(url.searchParams), replace: true });
};
const trainingRoute = createRoute({ getParentRoute: () => rootRoute, path: '/entreno', component: TrainingLayout });
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', beforeLoad: resume }),
  createRoute({ getParentRoute: () => rootRoute, path: '/objetivos', component: GoalsPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/finanzas',
    // ?revisar=<id> llega desde el aviso push de un movimiento nuevo.
    validateSearch: (s: Record<string, unknown>): { revisar?: string } => (typeof s.revisar === 'string' && /^[0-9a-f-]{36}$/i.test(s.revisar) ? { revisar: s.revisar } : {}),
    component: FinancePanel,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/finanzas/movimientos',
    validateSearch: (s: Record<string, unknown>): { month?: string } => (typeof s.month === 'string' && /^\d{4}-\d{2}$/.test(s.month) ? { month: s.month } : {}),
    component: TransactionsPage,
  }),
  createRoute({ getParentRoute: () => rootRoute, path: '/finanzas/simulador', component: SimulatorRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/fitness', component: FitnessPanel }),
  createRoute({ getParentRoute: () => rootRoute, path: '/fitness/salud', component: HealthRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/fitness/sueno', validateSearch: validateSleepSearch, component: SleepRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/cuenta', component: AccountPage }),
  // Rutas antiguas
  createRoute({ getParentRoute: () => rootRoute, path: '/ajustes', beforeLoad: go('/cuenta') }),
  createRoute({ getParentRoute: () => rootRoute, path: '/simulador', beforeLoad: go('/finanzas/simulador') }),
  createRoute({ getParentRoute: () => rootRoute, path: '/entreno/salud', beforeLoad: go('/fitness/salud') }),
  // Se abre desde el aviso del suplemento; fuera de TrainingLayout porque no necesita bloque de Excel.
  createRoute({ getParentRoute: () => rootRoute, path: '/entreno/recordatorio', validateSearch: validateReminderSearch, component: ReminderRoute }),
  trainingRoute.addChildren([
    createRoute({ getParentRoute: () => trainingRoute, path: '/', component: HomePage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'plan', component: PlanPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'sesion/$week/$day', component: SessionPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'excel', component: ExcelPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'ajustes', component: SettingsPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'suplementos', component: SupplementsPage }),
  ]),
]);
const router = createRouter({
  routeTree,
  // View Transitions API (Safari 18+, Chrome 111+); donde no existe, navega sin animación.
  defaultViewTransition: {
    types: ({ fromLocation, toLocation, pathChanged }) => (pathChanged ? transitionTypes(fromLocation?.pathname, toLocation.pathname) : false),
  },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  const { status } = useAuth();
  useReminderSync(status === 'authenticated');
  if (status === 'loading') return <main className="screen center" aria-busy="true" />;
  if (status === 'anonymous') return <LoginPage />;
  return <RouterProvider router={router} />;
}
