import { createRootRoute, createRoute, createRouter, Link, Outlet, RouterProvider } from '@tanstack/react-router';
import { useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { FinancePage } from './features/finance/FinancePage';
import { SimulatorPage } from './features/simulator/SimulatorPage';
import { TrainingPage } from './features/training/TrainingPage';

function Shell() {
  const { logout } = useAuth();
  return (
    <div className="shell">
      <main className="screen">
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Secciones">
        <Link to="/" activeOptions={{ exact: true }}>Economía</Link>
        <Link to="/simulador">Simulador</Link>
        <Link to="/entreno">Entreno</Link>
        <button type="button" onClick={logout}>Salir</button>
      </nav>
    </div>
  );
}

const rootRoute = createRootRoute({ component: Shell });
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: FinancePage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/simulador', component: SimulatorPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/entreno', component: TrainingPage }),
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
