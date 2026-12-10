import { useEffect } from 'react';
import { createRootRoute, createRoute, createRouter, Link, Outlet, RouterProvider } from '@tanstack/react-router';
import { useAuth } from './features/auth/AuthContext';
import { SettingsPage as AccountSettingsPage } from './features/settings/SettingsPage';
import { useAccount } from './features/settings/account';
import { Toaster } from './features/training/ui';
import { setTheme } from './lib/theme';
import { LoginPage } from './features/auth/LoginPage';
import { FinancePage } from './features/finance/FinancePage';
import { SimulatorPage } from './features/simulator/SimulatorPage';
import { TrainingLayout } from './features/training/TrainingLayout';
import { HomePage } from './features/training/HomePage';
import { PlanPage } from './features/training/PlanPage';
import { SessionPage } from './features/training/SessionPage';
import { ExcelPage } from './features/training/ExcelPage';
import { SettingsPage } from './features/training/SettingsPage';
import { HealthPage } from './features/training/HealthPage';
import './features/training/training.css';

/** El tema guardado en la cuenta manda al cargar (así se sincroniza entre dispositivos). */
function useAccountTheme() {
  const theme = useAccount().data?.theme;
  useEffect(() => {
    if (theme) setTheme(theme);
  }, [theme]);
}

function Shell() {
  useAccountTheme();
  return (
    <div className="shell">
      <main className="screen">
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Secciones">
        <Link to="/" activeOptions={{ exact: true }}>Economía</Link>
        <Link to="/simulador">Simulador</Link>
        <Link to="/entreno">Entreno</Link>
        <Link to="/ajustes">Ajustes</Link>
      </nav>
      <Toaster />
    </div>
  );
}

const rootRoute = createRootRoute({ component: Shell });
const trainingRoute = createRoute({ getParentRoute: () => rootRoute, path: '/entreno', component: TrainingLayout });
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: FinancePage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/simulador', component: SimulatorPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/ajustes', component: AccountSettingsPage }),
  trainingRoute.addChildren([
    createRoute({ getParentRoute: () => trainingRoute, path: '/', component: HomePage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'plan', component: PlanPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'sesion/$week/$day', component: SessionPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'excel', component: ExcelPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'ajustes', component: SettingsPage }),
    createRoute({ getParentRoute: () => trainingRoute, path: 'salud', component: HealthPage }),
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
  if (status === 'loading') return <main className="screen center" aria-busy="true" />;
  if (status === 'anonymous') return <LoginPage />;
  return <RouterProvider router={router} />;
}
