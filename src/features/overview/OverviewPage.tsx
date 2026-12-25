import { useMemo, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarDays, HeartPulse, Pill, Target, Wallet } from 'lucide-react';
import { activeSections, hasBlock, useLayout } from '../../lib/layout';
import { capitalize, currentMonth, formatEuros, formatPct } from '../../lib/money';
import { Meter } from '../../ui/Meter';
import { LinkTile, PageHead } from '../../ui/Tile';
import { useBudget, usePending, useSummary } from '../finance/data';
import { TodayHero } from '../fitness/TodayHero';
import { useGarminAutoSync } from '../fitness/useGarminAutoSync';
import { useWatchToday } from '../fitness/watchToday';
import { useGoals } from '../goals/data';
import { estimate } from '../goals/estimate';
import { useAppleHealth } from '../health/data';
import { useAccount } from '../settings/account';
import { fmtDate, localIso } from '../training/dates';
import { viewOf, weekSummary, type BlockView } from '../training/model';
import { activeBlock, useTrainingStore } from '../training/store';
import { SkTile, Txt } from '../../ui/Skeleton';
import { HealthCard } from './HealthCard';
import './overview.css';

/** Inicio: el día de un vistazo. Solo enseña lo que el usuario tiene activo; cada bloque lleva a su sección. */
export function OverviewPage() {
  const layout = useLayout();
  const account = useAccount();
  const name = account.data?.displayName?.trim().split(/\s+/)[0];
  const today = localIso();
  const routine = hasBlock(layout, 'fitness', 'rutina');
  const supps = hasBlock(layout, 'fitness', 'suplementos');
  const health = hasBlock(layout, 'fitness', 'salud');

  const store = useTrainingStore();
  const data = store.status === 'ready' ? store.data : null;
  const block = data ? activeBlock(data) : null;
  const view: BlockView | null = useMemo(() => {
    try {
      return block ? viewOf(block) : null;
    } catch {
      return null; // Excel ilegible: Entreno explica el problema
    }
  }, [block]);
  const week = useMemo(() => (data ? weekSummary(data, view, today) : null), [data, view, today]);

  const tiles: ReactNode[] = activeSections(layout).flatMap(({ id }) => {
    if (id === 'finanzas') return [<FinanceTile key={id} />];
    if (id === 'objetivos') return [<GoalsTile key={id} today={today} />];
    if (id !== 'fitness') return [];
    if (store.status === 'loading') return [routine && <SkTile key="week" meter />, supps && <SkTile key="supps" meter />].filter(Boolean);
    const todayIdx = week ? week.dates.indexOf(today) : -1;
    const list = week?.supplements ?? [];
    const taken = list.filter((s) => s.taken[todayIdx]).length;
    return [
      routine && view && (
        <LinkTile key="week" link={{ to: '/entreno' }} icon={<CalendarDays size={18} />} label="Semana" value={week?.stats.planned ? `${week.stats.done}/${week.stats.planned}` : '—'} sub="entrenos hechos">
          <Meter value={week?.stats.planned ? week.stats.done / week.stats.planned : 0} tone="accent" label="Entrenos hechos esta semana" />
        </LinkTile>
      ),
      supps && (
        <LinkTile key="supps" link={{ to: '/entreno/suplementos' }} icon={<Pill size={18} />} label="Suplementos" value={list.length ? `${taken}/${list.length}` : '—'} sub={list.length ? 'tomados hoy' : 'Añade los que tomas'}>
          {list.length > 0 && <Meter value={taken / list.length} tone="accent" label="Suplementos tomados hoy" />}
        </LinkTile>
      ),
    ].filter(Boolean);
  });

  return (
    <section className="stack fitness overview">
      <PageHead eyebrow={fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })} title={account.isLoading ? <Txt w="8ch" /> : name ? `Hola, ${name}` : 'Inicio'} />
      {routine && <TodayHero data={data} today={today} health={health} view={view} slot={week?.slots.find((s) => s.date === today) ?? null} next={week?.next ?? null} loading={store.status === 'loading'} />}
      {health && <Health today={today} />}
      {tiles.length > 0 && <div className="bento ov-tiles">{tiles}</div>}
      {!routine && !health && tiles.length === 0 && (
        <Link to="/cuenta" className="card plain muted">
          Activa alguna sección en Cuenta › Secciones para ver aquí su resumen.
        </Link>
      )}
    </section>
  );
}

/** Aparte para que el reloj y Salud solo se consulten si el bloque está activo. */
function Health({ today }: { today: string }) {
  const watch = useWatchToday(today, true);
  useGarminAutoSync(!watch.loading && watch.brand === 'garmin');
  const apple = useAppleHealth(today, true);
  return <HealthCard today={today} watch={watch} apple={apple} icon={<HeartPulse size={18} />} />;
}

function FinanceTile() {
  const month = currentMonth();
  const budget = useBudget();
  const summary = useSummary(month);
  const pending = usePending().data?.length ?? 0;
  const limit = budget.data?.spendLimitCents ?? 0;
  const spent = summary.data?.expenseCents;
  const review = pending > 0 ? `${pending} por revisar` : null;
  const link = { to: '/finanzas' } as const;
  const icon = <Wallet size={18} />;
  if (summary.isLoading || budget.isLoading) return <SkTile meter />;
  if (spent == null) return <LinkTile link={link} icon={icon} label="Finanzas" value="—" sub="Sin conexión" />;
  if (!limit) return <LinkTile link={link} icon={icon} label="Gastado" value={formatEuros(spent)} sub={review ?? 'este mes'} />;
  const left = limit - spent;
  const usage = spent / limit;
  return (
    <LinkTile link={link} icon={icon} label={left < 0 ? 'Sobre el tope' : 'Disponible'} value={formatEuros(Math.abs(left))} sub={review ?? `${formatPct(usage)} gastado`}>
      <Meter value={usage} tone={usage > 1 ? 'bad' : usage >= 0.8 ? 'warn' : 'accent'} label={`Gasto del mes: ${formatPct(usage)} del tope`} />
    </LinkTile>
  );
}

function GoalsTile({ today }: { today: string }) {
  const goals = useGoals();
  const budget = useBudget();
  // El que está más cerca de conseguirse: es el que más motiva ver a diario.
  const next = (goals.data ?? [])
    .map((goal) => ({ goal, est: estimate(goal, today, budget.data?.savingsTargetCents) }))
    .filter((r) => !r.est.reached)
    .sort((a, b) => b.est.progress - a.est.progress)[0];
  const link = { to: '/objetivos' } as const;
  const icon = <Target size={18} />;
  if (goals.isLoading) return <SkTile meter />;
  if (!next) {
    const sub = goals.isError ? 'Sin conexión' : goals.data?.length ? 'Todos conseguidos' : 'Define el primero';
    return <LinkTile link={link} icon={icon} label="Objetivos" value={goals.data?.length ? goals.data.length : '—'} sub={sub} />;
  }
  return (
    <LinkTile link={link} icon={icon} label="Objetivo" value={`${Math.round(next.est.progress * 100)} %`} sub={capitalize(next.goal.title)}>
      <Meter value={next.est.progress} tone="accent" label={`Progreso de ${next.goal.title}`} />
    </LinkTile>
  );
}
