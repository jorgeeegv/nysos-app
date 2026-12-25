import { useMemo, type ReactNode } from 'react';
import { Link, type LinkProps } from '@tanstack/react-router';
import { CalendarDays, Check, ChevronRight, HeartPulse, History, ListChecks, Pill, Settings2, Sheet as SheetIcon } from 'lucide-react';
import { hasBlock, useLayout } from '../../lib/layout';
import { Ring } from '../../ui/Meter';
import { Txt } from '../../ui/Skeleton';
import { PageHead } from '../../ui/Tile';
import { activeBlock, useTrainingStore } from '../training/store';
import { blockStats, dayTitle, recentSessions, toggleIntake, viewOf, weekSummary, type BlockView, type RecentSession } from '../training/model';
import { WEEKDAYS, WEEKDAYS_SHORT, addDaysIso, fmtDate, localIso } from '../training/dates';
import { fmtMinutes } from '../training/timer';
import { weekTag } from '../training/excel/notation';
import { SkCard } from '../../ui/Skeleton';
import { RecentSkeleton, SupplementsSkeleton } from '../shell/skeletons';
import { useGarminAutoSync } from './useGarminAutoSync';
import { ActivitiesCard } from '../activities/ActivitiesCard';
import { WellnessCard } from './WellnessCard';
import { TodayHero } from './TodayHero';
import { WATCH_NAME } from '../settings/watch';
import { useWatchToday } from './watchToday';

export function FitnessPanel() {
  const layout = useLayout();
  const routine = hasBlock(layout, 'fitness', 'rutina');
  const supps = hasBlock(layout, 'fitness', 'suplementos');
  const health = hasBlock(layout, 'fitness', 'salud');
  const today = localIso();
  const store = useTrainingStore();
  const loading = store.status === 'loading';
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
  const watch = useWatchToday(today, health);
  useGarminAutoSync(health && !watch.loading && watch.brand === 'garmin');

  const todaySlot = sum?.slots.find((s) => s.date === today);
  const upcoming = [...(sum?.slots ?? []), ...(nextWeek?.slots ?? [])].filter((s) => s.date > today && s.day && s.week != null && s.status !== 'done').slice(0, 3);
  const todayIdx = sum ? sum.dates.indexOf(today) : -1;
  const takenToday = sum?.supplements.filter((s) => s.taken[todayIdx]) ?? [];

  return (
    <section className="stack fitness">
      <PageHead eyebrow={fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })} title="Fitness" />

      {routine && <TodayHero data={data} today={today} health={health} view={view} slot={todaySlot ?? null} next={sum?.next ?? null} loading={loading} />}
      {loading && <SkCard lines={1} button />}
      {data && <ActivitiesCard data={data} today={today} health={health} />}

      {/* Suplementos justo debajo de lo que toca hoy: es lo que se marca a diario. */}
      {supps && loading && <SupplementsSkeleton />}
      {supps && sum && (
        <section className="card stack-sm" aria-labelledby="nutri-title">
          <div className="row between">
            <Link to="/entreno/suplementos" className="plain">
              <p className="eyebrow">Nutrición</p>
              <h2 id="nutri-title">Suplementos de hoy</h2>
            </Link>
            <Ring value={sum.supplements.length ? takenToday.length / sum.supplements.length : 0} label="Suplementos tomados hoy" text={`${takenToday.length}/${sum.supplements.length}`} size={48} accent />
          </div>
          {sum.supplements.length ? (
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
          ) : (
            <Link to="/entreno/suplementos" className="button block">
              Añadir los que tomo
            </Link>
          )}
        </section>
      )}

      {health && <WellnessCard {...watch} today={today} />}

      <nav className="fx-menu" aria-label="Fitness">
        {routine && (
          <>
            <MenuItem link={{ to: '/entreno' }} icon={<CalendarDays size={20} />} label="Semana" meta={loading ? <Txt w="9ch" /> : sum?.stats.planned ? `${sum.stats.done}/${sum.stats.planned} hechos` : "Sin entrenos"} />
            <MenuItem link={{ to: '/entreno/plan' }} icon={<ListChecks size={20} />} label="Plan" meta={loading ? <Txt w="9ch" /> : stats ? `${stats.done}/${stats.total} del bloque` : 'Sin rutina'} />
            <MenuItem link={{ to: '/entreno/excel' }} icon={<SheetIcon size={20} />} label="Excel" meta="Ver y exportar" />
          </>
        )}
        {supps && <MenuItem link={{ to: '/entreno/suplementos' }} icon={<Pill size={20} />} label="Suplementos" meta={loading ? <Txt w="7ch" /> : sum ? `${takenToday.length}/${sum.supplements.length} hoy` : '—'} />}
        {health && <MenuItem link={{ to: '/fitness/salud' }} icon={<HeartPulse size={20} />} label="Salud" meta={watch.loading ? <Txt w="7ch" /> : watch.connected ? WATCH_NAME[watch.brand] : 'Conectar'} />}
        {routine && <MenuItem link={{ to: '/entreno/ajustes' }} icon={<Settings2 size={20} />} label="Ajustes" meta="Horario" />}
      </nav>

      {routine && (
        <section className="card stack-sm" aria-labelledby="recent-title">
          <div className="row between">
            <div>
              <p className="eyebrow">Registrado en el Excel</p>
              <h2 id="recent-title">Entrenos recientes</h2>
            </div>
            <History size={18} className="muted" aria-hidden="true" />
          </div>
          {loading ? (
            <RecentSkeleton />
          ) : recent.length ? (
            <ul className="recent-list">
              {recent.map((r) => (
                <RecentRow key={`${r.blockId}:${r.week}:${r.day.index}`} r={r} />
              ))}
            </ul>
          ) : (
            <p className="muted small">{view ? 'Aún no hay entrenos registrados. Lo que apuntes aparecerá aquí.' : 'Crea o importa tu rutina para empezar.'}</p>
          )}
        </section>
      )}

      {routine && sum && view && (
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

      {routine && view && upcoming.length > 0 && (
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

    </section>
  );
}

function MenuItem({ link, icon, label, meta }: { link: LinkProps; icon: ReactNode; label: string; meta: ReactNode }) {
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
          {r.durationS != null && ` · ${fmtMinutes(r.durationS)}`}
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
