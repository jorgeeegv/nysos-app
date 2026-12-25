import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { createRootRoute, createRoute, createRouter, Link, useNavigate, Outlet, redirect, RouterProvider, useRouterState, useSearch } from '@tanstack/react-router';
import { UserRound } from 'lucide-react';
import { useAuth } from './features/auth/AuthContext';
import { SettingsPage as AccountPage } from './features/settings/SettingsPage';
import { useAccount, usePendingAccessCount } from './features/settings/account';
import { Toaster } from './features/training/ui';
import { setTheme } from './lib/theme';
import { applyScrollTarget } from './lib/scrollTarget';
import { useAvatar } from './lib/avatar';
import { transitionTypes } from './lib/transition';
import { activeSections, currentLayout, hasBlock, homePath, routeAllowed, tabRoots, useLayout, useLayoutState } from './lib/layout';
import { SECTION_INFO } from './features/layout/sections';
import { useLayoutSync } from './features/layout/useLayoutSync';
import { Onboarding } from './features/onboarding/Onboarding';
import { useCompactOnScroll } from './lib/useCompactOnScroll';
import { ownsHorizontalGesture, swipeTarget } from './lib/swipe';
import { LoginPage } from './features/auth/LoginPage';
import { OverviewPage } from './features/overview/OverviewPage';
import { AppleHealthPage } from './features/health/AppleHealthPage';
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
import { RoutinePage } from './features/training/RoutinePage';
import { ExcelPage } from './features/training/ExcelPage';
import { SettingsPage } from './features/training/SettingsPage';
import { HealthPage } from './features/training/HealthPage';
import { SupplementsPage } from './features/training/SupplementsPage';
import { ReminderPage } from './features/training/reminders/ReminderPage';
import { validateReminderSearch } from './features/training/reminders/search';
import { ActivitiesPage } from './features/activities/ActivitiesPage';
import { SleepPage } from './features/fitness/SleepPage';

type SleepSearch = { dia?: string };
const validateSleepSearch = (s: Record<string, unknown>): SleepSearch => ({ dia: typeof s.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dia) ? s.dia : undefined });
import { useReminderSync } from './features/training/reminders/sync';
import './features/training/training.css';
import './features/activities/activities.css';

/** El tema guardado en la cuenta manda al cargar (así se sincroniza entre dispositivos). */
function useAccountTheme() {
  const theme = useAccount().data?.theme;
  useEffect(() => {
    if (theme) setTheme(theme);
  }, [theme]);
}

/** Menú flotante con efecto cristal, solo con iconos: el contenido hace scroll por debajo y al bajar encoge. */
function TabBar({ path, ref }: { path: string; ref: RefObject<HTMLElement | null> }) {
  const avatar = useAvatar();
  const pendingAccess = usePendingAccessCount();
  const layout = useLayout();
  const roots = tabRoots(layout);
  const tabs = [...activeSections(layout).map((s) => SECTION_INFO[s.id]), { to: '/cuenta', label: 'Cuenta', icon: UserRound } as const];
  return (
    <nav ref={ref} className="tabbar" aria-label="Secciones">
      {tabs.map(({ to, label, icon: Icon }, i) => {
        const active = roots[i]!.some((m) => path === m || path.startsWith(`${m}/`));
        return (
          <Link key={to} to={to} aria-label={to === '/cuenta' && pendingAccess ? `${label}, ${pendingAccess} ${pendingAccess === 1 ? 'solicitud' : 'solicitudes'} de acceso` : label} aria-current={active ? 'page' : undefined}>
            {to === '/cuenta' && avatar ? <img className="tab-avatar" src={avatar} alt="" /> : <Icon size={25} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />}
            {to === '/cuenta' && pendingAccess > 0 && (
              <span className="tab-count" aria-hidden="true">
                {pendingAccess > 9 ? '9+' : pendingAccess}
              </span>
            )}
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
  // saliente conserva su scroll y la entrante ya está arriba (o en su [data-scroll-target]). Layout effect para que ocurra antes de pintar.
  const shown = useRouterState({ select: (s) => s.resolvedLocation?.pathname });
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scroller.current) applyScrollTarget(scroller.current);
  }, [shown]);
  const tabbar = useRef<HTMLElement>(null);
  useCompactOnScroll(scroller, tabbar);
  useTabSwipe(scroller, path);
  // El menú inferior se ve siempre: el documento no hace scroll, solo .scroller, así el menú no depende del viewport de iOS.
  return (
    <div className="shell">
      <div className="scroller" ref={scroller}>
        <main className="screen">
          <Outlet />
        </main>
      </div>
      <TabBar path={path} ref={tabbar} />
      <Toaster />
    </div>
  );
}

function HealthRoute() {
  return (
    <section className="stack training">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow="Tu reloj" title="Salud" />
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
      const to = swipeTarget(path, { x0: start.x, y0: start.y, x1: t.clientX, y1: t.clientY, ms: e.timeStamp - start.t, width: window.innerWidth }, tabRoots(currentLayout()));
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

const rootRoute = createRootRoute({
  component: Shell,
  // Una sección o bloque desactivado no se abre ni desde un aviso o enlace antiguo: lleva al inicio.
  beforeLoad: ({ location }) => {
    if (!routeAllowed(currentLayout(), location.pathname)) throw redirect({ to: homePath(currentLayout()), replace: true });
  },
});
const go = (to: string) => () => {
  throw redirect({ to, replace: true });
};
const trainingRoute = createRoute({ getParentRoute: () => rootRoute, path: '/entreno', component: TrainingLayout });
// '/' es el start_url de la PWA: abre la sección de inicio que eligió el usuario (Inicio en la plantilla). Los avisos push abren su propia URL.
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', beforeLoad: () => go(homePath(currentLayout()))() }),
  createRoute({ getParentRoute: () => rootRoute, path: '/inicio', component: OverviewPage }),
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
  createRoute({ getParentRoute: () => rootRoute, path: '/fitness/actividades', component: ActivitiesPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/fitness/salud', component: HealthRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/fitness/sueno', validateSearch: validateSleepSearch, component: SleepRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: '/cuenta', component: AccountPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/cuenta/salud', component: AppleHealthPage }),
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
    createRoute({ getParentRoute: () => trainingRoute, path: 'crear', component: RoutinePage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'excel', component: ExcelPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'ajustes', component: SettingsPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'suplementos', component: SupplementsPage }),
  ]),
]);
const router = createRouter({
  routeTree,
  // View Transitions API (Safari 18+, Chrome 111+); donde no existe, navega sin animación.
  defaultViewTransition: {
    types: ({ fromLocation, toLocation, pathChanged }) => (pathChanged ? transitionTypes(fromLocation?.pathname, toLocation.pathname, tabRoots(currentLayout())) : false),
  },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  const { status } = useAuth();
  const signedIn = status === 'authenticated';
  useLayoutSync(signedIn);
  const layout = useLayoutState();
  useReminderSync(signedIn && Boolean(layout), layout ? hasBlock(layout, 'fitness', 'suplementos') : false);
  if (status === 'loading') return <main className="screen center" aria-busy="true" />;
  if (status === 'anonymous') return <LoginPage />;
  if (layout === undefined) return <main className="screen center" aria-busy="true" />;
  if (layout === null) return <Onboarding onDone={(to) => void router.navigate({ to, replace: true })} />;
  return <RouterProvider router={router} />;
}
