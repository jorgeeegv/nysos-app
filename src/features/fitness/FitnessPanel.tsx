import { useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Check, Dumbbell, Flame, Footprints, HeartPulse, ListChecks, Moon, Pill, Sheet as SheetIcon, Watch } from 'lucide-react';
import { api } from '../../api/client';
import { Meter, Ring } from '../../ui/Meter';
import { LinkTile, PageHead } from '../../ui/Tile';
import { activeBlock, useTrainingStore } from '../training/store';
import { dayTitle, toggleIntake, viewOf, weekSummary, type BlockView } from '../training/model';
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
  return { connected: status.data?.connected ?? false, loading: status.isLoading, today: todayRow, week: daily.data ?? [] };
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
  const garmin = useGarminToday(today);

  const todaySlot = sum?.slots.find((s) => s.date === today);
  const upcoming = [...(sum?.slots ?? []), ...(nextWeek?.slots ?? [])].filter((s) => s.date > today && s.day && s.week != null && s.status !== 'done').slice(0, 3);
  const takenToday = sum?.supplements.filter((s) => s.taken[sum.dates.indexOf(today)]) ?? [];
  const pending = sum?.supplements.filter((s) => !s.taken[sum.dates.indexOf(today)]) ?? [];
  const g = garmin.today;
  const noGarmin = !garmin.loading && !garmin.connected;
  const garminLink = { to: '/fitness/salud' } as const;

  return (
    <section className="stack">
      <PageHead eyebrow={fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })} title="Fitness" />

      <div className="bento">
        <TodayHero view={view} slot={todaySlot ?? null} next={sum?.next ?? null} loading={store.status === 'loading'} />

        {noGarmin ? (
          <LinkTile className="span-2" link={garminLink} label="Salud" icon={<Watch size={18} />} value="Conecta Garmin" sub="Sueño, pasos y calorías de tu reloj, cada día." />
        ) : (
          <>
            <LinkTile link={garminLink} label="Sueño" icon={<Moon size={18} />} value={g?.sleepSeconds ? fmtSleep(g.sleepSeconds) : '—'} sub={g?.sleepScore ? `Puntuación ${g.sleepScore}` : 'Anoche'} />
            <LinkTile link={garminLink} label="Pasos" icon={<Footprints size={18} />} value={g?.steps != null ? g.steps.toLocaleString('es-ES') : '—'} sub={`Meta ${STEP_GOAL.toLocaleString('es-ES')}`}>
              <Meter value={(g?.steps ?? 0) / STEP_GOAL} tone={(g?.steps ?? 0) >= STEP_GOAL ? 'good' : 'accent'} label="Pasos frente a la meta diaria" />
            </LinkTile>
            <LinkTile link={garminLink} label="Calorías" icon={<Flame size={18} />} value={g?.caloriesTotal != null ? <>{g.caloriesTotal.toLocaleString('es-ES')}<small>kcal</small></> : '—'} sub="Quemadas hoy" />
          </>
        )}

        {!noGarmin && garmin.today?.restingHr != null && (
          <LinkTile link={garminLink} label="FC reposo" icon={<HeartPulse size={18} />} value={<>{garmin.today.restingHr}<small>ppm</small></>} sub={garmin.today.hrvLastNightAvg ? `HRV ${garmin.today.hrvLastNightAvg} ms` : 'Hoy'} />
        )}

        <LinkTile
          className="span-2"
          link={{ to: '/entreno' }}
          label="Entrenos"
          icon={<Dumbbell size={18} />}
          value={
            sum ? (
              <>
                {sum.stats.done}
                <small>/{sum.stats.planned}</small>
              </>
            ) : (
              '—'
            )
          }
          sub={sum ? `${sum.stats.sets} series · ${sum.stats.volume.toLocaleString('es-ES')} kg esta semana` : 'Esta semana'}
        >
          {sum && (
            <div className="mini-week" aria-hidden="true">
              {sum.slots.map((s) => (
                <span key={s.date} className={[s.day ? 'has' : '', s.status === 'done' ? 'done' : '', s.date === today ? 'today' : ''].join(' ')}>
                  {WEEKDAYS_SHORT[s.weekday]}
                </span>
              ))}
            </div>
          )}
        </LinkTile>

        <section className="card span-2 stack-sm" aria-labelledby="up-title">
          <div className="row between">
            <h2 id="up-title">Próximos entrenos</h2>
            <CalendarClock size={18} className="muted" />
          </div>
          {view && upcoming.length > 0 ? (
            <ul className="list compact">
              {upcoming.map((s) => (
                <li key={s.date}>
                  <Link className="row between" style={{ textDecoration: 'none' }} to="/entreno/sesion/$week/$day" params={{ week: String(s.week), day: String(s.day!.index) }}>
                    <span>
                      <strong>{dayTitle(view.block, s.day!)}</strong>
                      <small>
                        {WEEKDAYS[s.weekday]} {fmtDate(s.date)} · {weekTag(s.week!)}
                      </small>
                    </span>
                    <span className="muted small">{s.day!.exercises.length} ejercicios</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">{view ? 'No hay más entrenos programados en los próximos días.' : 'Importa la rutina de tu entrenador para verlos aquí.'}</p>
          )}
        </section>

        <section className="card span-2 stack-sm" aria-labelledby="nutri-title">
          <div className="row between">
            <div>
              <p className="eyebrow">Nutrición</p>
              <h2 id="nutri-title">Suplementos de hoy</h2>
            </div>
            <Ring value={sum && sum.supplements.length ? takenToday.length / sum.supplements.length : 0} label="Suplementos tomados hoy" text={`${takenToday.length}/${sum?.supplements.length ?? 0}`} size={48} accent />
          </div>
          <div className="chips">
            {sum?.supplements.map((s) => {
              const on = s.taken[sum.dates.indexOf(today)] ?? false;
              return (
                <button key={s.id} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleIntake(today, s.id)}>
                  <span aria-hidden="true">{on ? <Check size={16} /> : s.emoji}</span>
                  {s.name}
                </button>
              );
            })}
          </div>
          <p className="muted small">{pending.length === 0 ? 'Todo tomado hoy.' : `Faltan: ${pending.map((p) => p.name).join(', ')}.`}</p>
        </section>

        <LinkTile link={{ to: '/entreno/plan' }} label="Plan" icon={<ListChecks size={18} />} value="Bloque" sub={view?.plan.weeksLabel ?? 'Sin rutina'} />
        <LinkTile link={{ to: '/entreno/excel' }} label="Excel" icon={<SheetIcon size={18} />} value="Rutina" sub="Ver, exportar o compartir" />
        <LinkTile className="span-2" link={{ to: '/entreno/ajustes' }} label="Suplementos y horario" icon={<Pill size={18} />} value="Ajustes de entreno" sub="Días de cada sesión, suplementos y plantilla" />
      </div>
    </section>
  );
}

function TodayHero({ view, slot, next, loading }: { view: BlockView | null; slot: ReturnType<typeof weekSummary>['slots'][number] | null; next: ReturnType<typeof weekSummary>['next']; loading: boolean }) {
  if (loading) return <section className="card ink box span-2 wide" aria-busy="true" />;
  if (!view)
    return (
      <LinkTile tone="accent" className="span-2 wide" link={{ to: '/entreno' }} label="Entreno" icon={<Dumbbell size={18} />} value="Importa tu rutina" sub="Elige el Excel de tu entrenador y registra cada serie." />
    );
  if (slot?.day && slot.week != null) {
    const done = slot.status === 'done';
    return (
      <section className="card ink box span-2 wide stack-sm" aria-label="Entreno de hoy">
        <div className="tile-head">
          <span>Hoy toca · {weekTag(slot.week)}</span>
          <span className="tile-icon">
            <Dumbbell size={18} />
          </span>
        </div>
        <div className="hero-figure" style={{ fontSize: '2.2rem' }}>
          {slot.day.label}
        </div>
        <p className="tile-sub">
          {dayTitle(view.block, slot.day).replace(slot.day.label, '').replace(/^ · /, '') || `${slot.day.exercises.length} ejercicios`}
        </p>
        <Link className={`button ${done ? '' : 'primary'}`} to="/entreno/sesion/$week/$day" params={{ week: String(slot.week), day: String(slot.day.index) }}>
          {done ? 'Hecho · ver o editar' : slot.status === 'in_progress' ? 'Continuar entrenamiento' : 'Empezar entrenamiento'}
        </Link>
      </section>
    );
  }
  return (
    <section className="card ink box span-2 wide stack-sm" aria-label="Hoy">
      <div className="tile-head">
        <span>Hoy</span>
        <span className="tile-icon">
          <Moon size={18} />
        </span>
      </div>
      <div className="hero-figure" style={{ fontSize: '2.2rem' }}>
        Descanso
      </div>
      {next && (
        <Link className="button" to="/entreno/sesion/$week/$day" params={{ week: String(next.week), day: String(next.day.index) }}>
          Pendiente: {dayTitle(view.block, next.day)} · {weekTag(next.week)}
        </Link>
      )}
    </section>
  );
}
