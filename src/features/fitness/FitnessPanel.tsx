import { useMemo, type ReactNode } from 'react';
import { Link, type LinkProps } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Check, ChevronRight, Dumbbell, HeartPulse, History, ListChecks, Moon, Pill, Settings2, Sheet as SheetIcon } from 'lucide-react';
import { api } from '../../api/client';
import { Meter, Ring } from '../../ui/Meter';
import { PageHead } from '../../ui/Tile';
import { activeBlock, useTrainingStore } from '../training/store';
import { blockStats, dayTitle, recentSessions, toggleIntake, viewOf, weekSummary, type BlockView, type RecentSession } from '../training/model';
import { WEEKDAYS, WEEKDAYS_SHORT, addDaysIso, fmtDate, localIso } from '../training/dates';
import { weekTag } from '../training/excel/notation';
import { useGarminAutoSync } from './useGarminAutoSync';

const STEP_GOAL = 10_000;
const fmtSleep = (s: number) => `${Math.floor(s / 3600)}h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}m`;

function useGarminToday(today: string) {
  const status = useQuery({
    queryKey: ['garmin-status'],
    queryFn: async () => (await api.GET('/integrations/garmin')).data,
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.syncing ? 3000 : false),
  });
  const range = { from: addDaysIso(today, -6), to: today };
  const daily = useQuery({
    queryKey: ['training-daily', range, status.data?.lastSyncAt],
    enabled: Boolean(status.data?.lastSyncAt),
    queryFn: async () => (await api.GET('/training/daily', { params: { query: range } })).data ?? [],
  });
  const todayRow = daily.data?.find((d) => d.day === today) ?? null;
  return { connected: status.data?.connected ?? false, loading: status.isLoading, today: todayRow };
}

export function FitnessPanel() {
  useGarminAutoSync();
  const today = localIso();
  const store = useTrainingStore();
  const data = store.status === 'ready' ? store.data : null;
  const block = data ? activeBlock(data) : null;
  const view: BlockView | null = useMemo(() => {
    try {
      return block ? viewOf(block) : null;
    } catch {
      return null;
    }
  }, [block]);
  const sum = useMemo(() => (data ? weekSummary(data, view, today) : null), [data, view, today]);
  const nextWeek = useMemo(() => (data && view ? weekSummary(data, view, addDaysIso(today, 7)) : null), [data, view, today]);
  const recent = useMemo(() => (data ? recentSessions(data, today, 4) : []), [data, today]);
  const stats = useMemo(() => (view ? blockStats(view) : null), [view]);
  const garmin = useGarminToday(today);

  const todaySlot = sum?.slots.find((s) => s.date === today);
  const upcoming = [...(sum?.slots ?? []), ...(nextWeek?.slots ?? [])].filter((s) => s.date > today && s.day && s.week != null && s.status !== 'done').slice(0, 3);
  const todayIdx = sum ? sum.dates.indexOf(today) : -1;
  const takenToday = sum?.supplements.filter((s) => s.taken[todayIdx]) ?? [];

  return (
    <section className="stack fitness">
      <PageHead eyebrow={fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })} title="Fitness" />

      <TodayHero view={view} slot={todaySlot ?? null} next={sum?.next ?? null} loading={store.status === 'loading'} />

      <nav className="fx-menu" aria-label="Fitness">
        <MenuItem link={{ to: '/entreno' }} icon={<CalendarDays size={20} />} label="Semana" meta={sum?.stats.planned ? `${sum.stats.done}/${sum.stats.planned} hechos` : "Sin entrenos"} />
        <MenuItem link={{ to: '/entreno/plan' }} icon={<ListChecks size={20} />} label="Plan" meta={stats ? `${stats.done}/${stats.total} del bloque` : 'Sin rutina'} />
        <MenuItem link={{ to: '/entreno/excel' }} icon={<SheetIcon size={20} />} label="Excel" meta="Ver y exportar" />
        <MenuItem link={{ to: '/entreno/suplementos' }} icon={<Pill size={20} />} label="Suplementos" meta={sum ? `${takenToday.length}/${sum.supplements.length} hoy` : '—'} />
        <MenuItem link={{ to: '/fitness/salud' }} icon={<HeartPulse size={20} />} label="Salud" meta={garmin.connected ? 'Garmin' : 'Conectar'} />
        <MenuItem link={{ to: '/entreno/ajustes' }} icon={<Settings2 size={20} />} label="Ajustes" meta="Horario" />
      </nav>

      <section className="card stack-sm" aria-labelledby="recent-title">
        <div className="row between">
          <div>
            <p className="eyebrow">Registrado en el Excel</p>
            <h2 id="recent-title">Entrenos recientes</h2>
          </div>
          <History size={18} className="muted" aria-hidden="true" />
        </div>
        {recent.length ? (
          <ul className="recent-list">
            {recent.map((r) => (
              <RecentRow key={`${r.blockId}:${r.week}:${r.day.index}`} r={r} />
            ))}
          </ul>
        ) : (
          <p className="muted small">{view ? 'Aún no hay entrenos registrados. Lo que apuntes aparecerá aquí.' : 'Importa la rutina de tu entrenador para empezar.'}</p>
        )}
      </section>

      {sum && view && (
        <Link to="/entreno" className="card week-card">
          <div className="row between">
            <h2>Esta semana</h2>
            <span className="muted small num">
              {sum.stats.sets} series · {sum.stats.volume.toLocaleString('es-ES')} kg
            </span>
          </div>
          <div className="mini-week" aria-hidden="true">
            {sum.slots.map((s) => (
              <span key={s.date} className={[s.day ? 'has' : '', s.status === 'done' ? 'done' : '', s.date === today ? 'today' : ''].join(' ')}>
                {WEEKDAYS_SHORT[s.weekday]}
              </span>
            ))}
          </div>
        </Link>
      )}

      <HealthCard loading={garmin.loading} connected={garmin.connected} today={garmin.today} />

      {view && upcoming.length > 0 && (
        <section className="card stack-sm" aria-labelledby="up-title">
          <h2 id="up-title">Próximos entrenos</h2>
          <ul className="list compact">
            {upcoming.map((s) => (
              <li key={s.date}>
                <Link className="row between plain" to="/entreno/sesion/$week/$day" params={{ week: String(s.week), day: String(s.day!.index) }}>
                  <span className="grow">
                    <strong>{dayTitle(view.block, s.day!)}</strong>
                    <small>
                      {WEEKDAYS[s.weekday]} {fmtDate(s.date)} · {weekTag(s.week!)}
                    </small>
                  </span>
                  <ChevronRight size={18} className="muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sum && (
        <section className="card stack-sm" aria-labelledby="nutri-title">
          <div className="row between">
            <Link to="/entreno/suplementos" className="plain">
              <p className="eyebrow">Nutrición</p>
              <h2 id="nutri-title">Suplementos de hoy</h2>
            </Link>
            <Ring value={sum.supplements.length ? takenToday.length / sum.supplements.length : 0} label="Suplementos tomados hoy" text={`${takenToday.length}/${sum.supplements.length}`} size={48} accent />
          </div>
          <div className="chips">
            {sum.supplements.map((s) => {
              const on = s.taken[todayIdx] ?? false;
              return (
                <button key={s.id} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleIntake(today, s.id)}>
                  <span aria-hidden="true">{on ? <Check size={16} /> : s.emoji}</span>
                  {s.name}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </section>
  );
}

function MenuItem({ link, icon, label, meta }: { link: LinkProps; icon: ReactNode; label: string; meta: string }) {
  return (
    <Link {...link} className="fx-item">
      <span className="fx-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="fx-label">{label}</span>
      <span className="fx-meta">{meta}</span>
    </Link>
  );
}

function RecentRow({ r }: { r: RecentSession }) {
  const inner = (
    <>
      <span className="recent-date" aria-hidden="true">
        {r.date ? (
          <>
            <b>{fmtDate(r.date, { day: 'numeric' })}</b>
            <small>{fmtDate(r.date, { month: 'short' }).replace('.', '')}</small>
          </>
        ) : (
          <b>—</b>
        )}
      </span>
      <span className="grow">
        <strong>{r.title}</strong>
        <small>
          {weekTag(r.week)}
          {r.date && ` · ${WEEKDAYS[(new Date(`${r.date}T12:00`).getDay() + 6) % 7]}`}
          {r.sets > 0 && ` · ${r.sets} series · ${r.volume.toLocaleString('es-ES')} kg`}
        </small>
      </span>
      {r.active && <ChevronRight size={18} className="muted" aria-hidden="true" />}
    </>
  );
  return (
    <li>
      {r.active ? (
        <Link className="recent-row" to="/entreno/sesion/$week/$day" params={{ week: String(r.week), day: String(r.day.index) }}>
          {inner}
        </Link>
      ) : (
        <div className="recent-row">{inner}</div>
      )}
    </li>
  );
}

type GarminDay = ReturnType<typeof useGarminToday>['today'];

/** Salud de hoy en una sola tarjeta: tres cifras en fila, que caben igual en un iPhone SE que en un Pro Max. */
function HealthCard({ loading, connected, today }: { loading: boolean; connected: boolean; today: GarminDay }) {
  if (loading) return null;
  if (!connected)
    return (
      <Link to="/fitness/salud" className="card row between plain">
        <span>
          <strong>Conecta Garmin</strong>
          <small className="muted block-text">Sueño, pasos y calorías de tu reloj, cada día.</small>
        </span>
        <ChevronRight size={18} className="muted" aria-hidden="true" />
      </Link>
    );
  const g = today;
  return (
    <Link to="/fitness/salud" className="card health-card plain" aria-label="Salud de hoy">
      <div className="row between">
        <h2>Salud hoy</h2>
        <span className="muted small">{g?.restingHr != null ? `FC reposo ${g.restingHr} ppm` : 'Garmin'}</span>
      </div>
      <div className="health-trio">
        <div>
          <span className="muted small">
            <Moon size={14} aria-hidden="true" /> Sueño
          </span>
          <b className="num">{g?.sleepSeconds ? fmtSleep(g.sleepSeconds) : '—'}</b>
        </div>
        <div>
          <span className="muted small">Pasos</span>
          <b className="num">{g?.steps != null ? g.steps.toLocaleString('es-ES') : '—'}</b>
          <Meter value={(g?.steps ?? 0) / STEP_GOAL} tone={(g?.steps ?? 0) >= STEP_GOAL ? 'good' : 'accent'} label="Pasos frente a la meta diaria" />
        </div>
        <div>
          <span className="muted small">Kcal</span>
          <b className="num">{g?.caloriesTotal != null ? g.caloriesTotal.toLocaleString('es-ES') : '—'}</b>
        </div>
      </div>
    </Link>
  );
}

function TodayHero({ view, slot, next, loading }: { view: BlockView | null; slot: ReturnType<typeof weekSummary>['slots'][number] | null; next: ReturnType<typeof weekSummary>['next']; loading: boolean }) {
  if (loading) return <section className="card ink fx-hero" aria-busy="true" />;
  if (!view)
    return (
      <Link to="/entreno" className="card accent fx-hero plain">
        <p className="eyebrow">Entreno</p>
        <div className="fx-hero-title">Importa tu rutina</div>
        <p className="small">Elige el Excel de tu entrenador y registra cada serie.</p>
      </Link>
    );
  if (slot?.day && slot.week != null) {
    const done = slot.status === 'done';
    const sub = dayTitle(view.block, slot.day).replace(slot.day.label, '').replace(/^ · /, '');
    return (
      <section className="card ink fx-hero" aria-label="Entreno de hoy">
        <div className="row between">
          <p className="eyebrow">Hoy toca · {weekTag(slot.week)}</p>
          <span className="tile-icon" aria-hidden="true">
            <Dumbbell size={18} />
          </span>
        </div>
        <div className="fx-hero-title">{slot.day.label}</div>
        <p className="tile-sub">
          {sub ? `${sub} · ` : ''}
          {slot.day.exercises.length} ejercicios
        </p>
        <Link className={`button block ${done ? '' : 'primary'}`} to="/entreno/sesion/$week/$day" params={{ week: String(slot.week), day: String(slot.day.index) }}>
          {done ? 'Hecho · ver o editar' : slot.status === 'in_progress' ? 'Continuar entrenamiento' : 'Empezar entrenamiento'}
        </Link>
      </section>
    );
  }
  return (
    <section className="card ink fx-hero" aria-label="Hoy">
      <div className="row between">
        <p className="eyebrow">Hoy</p>
        <span className="tile-icon" aria-hidden="true">
          <Moon size={18} />
        </span>
      </div>
      <div className="fx-hero-title">Descanso</div>
      {next && (
        <Link className="button block" to="/entreno/sesion/$week/$day" params={{ week: String(next.week), day: String(next.day.index) }}>
          Pendiente: {dayTitle(view.block, next.day)} · {weekTag(next.week)}
        </Link>
      )}
    </section>
  );
}
