import { useEffect } from 'react';
import { createRootRoute, createRoute, createRouter, Link, Outlet, redirect, RouterProvider, useRouterState, useSearch } from '@tanstack/react-router';
import { Dumbbell, Target, UserRound, Wallet } from 'lucide-react';
import { useAuth } from './features/auth/AuthContext';
import { SettingsPage as AccountPage } from './features/settings/SettingsPage';
import { useAccount } from './features/settings/account';
import { Toaster } from './features/training/ui';
import { setTheme } from './lib/theme';
import { useAvatar } from './lib/avatar';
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
  { to: '/objetivos', label: 'Objetivos', icon: Target, match: ['/objetivos'] },
  { to: '/finanzas', label: 'Finanzas', icon: Wallet, match: ['/finanzas'] },
  { to: '/fitness', label: 'Fitness', icon: Dumbbell, match: ['/fitness', '/entreno'] },
  { to: '/cuenta', label: 'Cuenta', icon: UserRound, match: ['/cuenta'] },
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
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [path]);
  // El menú inferior se ve siempre, también dentro de los flujos de Fitness.
  return (
    <div className="shell">
      <main className="screen">
        <Outlet />
      </main>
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

const rootRoute = createRootRoute({ component: Shell });
const go = (to: string) => () => {
  throw redirect({ to, replace: true });
};
const trainingRoute = createRoute({ getParentRoute: () => rootRoute, path: '/entreno', component: TrainingLayout });
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', beforeLoad: go('/objetivos') }),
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
const router = createRouter({ routeTree });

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
