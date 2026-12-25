import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Dumbbell, Plus, Trash2 } from 'lucide-react';
import { hasBlock, useLayout } from '../../lib/layout';
import { SubHeader } from '../../ui/Tile';
import { useGarminAutoSync } from '../fitness/useGarminAutoSync';
import { PageSkeleton } from '../shell/skeletons';
import { useWatchStatus } from '../settings/watch';
import { WEEKDAYS, WEEKDAYS_SHORT, addDaysIso, fmtDate, localIso } from '../training/dates';
import { dayTitle, weekSummary, type BlockView } from '../training/model';
import { weekTag } from '../training/excel/notation';
import { useTrainingStore, type ActivityPlan, type TrainingData } from '../training/store';
import { toast, useConfirm } from '../training/ui';
import { useActiveView } from '../training/useActiveView';
import { ActivityFlow } from './ActivityFlow';
import { ActivityHistory } from './ActivityHistory';
import { DayActivities } from './DayActivities';
import { activityHistory, dayItems, planTitle, removeActivity, targetText } from './model';
import { sportInfo } from './sports';
import { HISTORY_DAYS, useWatchActivities } from './useWatchActivities';

/** Fitness › Actividades: qué toca cada día, el plan por deporte y lo que ya se ha hecho. */
export function ActivitiesPage() {
  const store = useTrainingStore();
  if (store.status === 'loading') return <PageSkeleton path="/fitness/actividades" />;
  if (store.status === 'error') return <p className="error">{store.message}</p>;
  return <Content data={store.data} />;
}

function Content({ data }: { data: TrainingData }) {
  const layout = useLayout();
  const routine = hasBlock(layout, 'fitness', 'rutina');
  const health = hasBlock(layout, 'fitness', 'salud');
  const today = localIso();
  const view: BlockView | null = useActiveView(routine ? data : null);
  const status = useWatchStatus(health);
  useGarminAutoSync(health && !status.loading && status.brand === 'garmin');
  const { activities: watch, failed } = useWatchActivities(today, health);

  const [date, setDate] = useState(today);
  const [flow, setFlow] = useState<{ open: boolean; plan: ActivityPlan | null; n: number }>({ open: false, plan: null, n: 0 });
  const edit = (plan: ActivityPlan | null) => setFlow((x) => ({ open: true, plan, n: x.n + 1 }));
  const confirm = useConfirm();

  const slots = useMemo(() => weekSummary(data, view, today).slots, [data, view, today]);
  const days = slots.map((s) => ({ ...s, items: dayItems(data, watch, s.date) }));
  const selected = days.find((d) => d.date === date) ?? days.find((d) => d.date === today)!;
  const planned = days.flatMap((d) => d.items);
  const past = useMemo(() => activityHistory(data, watch, addDaysIso(today, 1 - HISTORY_DAYS)), [data, watch, today]);

  async function remove(p: ActivityPlan) {
    if (!(await confirm.ask('Quitar actividad', `«${planTitle(p)}» deja de aparecer en tu semana. Lo que ya hiciste se conserva.`, 'Quitar'))) return;
    removeActivity(p.id);
    toast('Actividad quitada');
  }

  return (
    <>
      <section className="stack training">
        <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow="Fitness" title="Actividades">
          <button type="button" className="icon primary" aria-label="Añadir actividad" onClick={() => edit(null)}>
            <Plus size={22} aria-hidden="true" />
          </button>
        </SubHeader>

        <section className="card stack-sm" aria-labelledby="act-week">
          <div className="row between">
            <h2 id="act-week">Esta semana</h2>
            {planned.length > 0 && (
              <span className="muted small num">
                {planned.filter((i) => i.done).length}/{planned.length} hechas
              </span>
            )}
          </div>
          <div className="weekstrip act-week">
            {days.map((d) => {
              const list = [...(d.day ? [{ key: 'routine', icon: Dumbbell, done: d.status === 'done' }] : []), ...d.items.map((i) => ({ key: i.plan.id, icon: sportInfo(i.plan.sport).icon, done: i.done }))];
              const names = [...(d.day ? ['fuerza'] : []), ...d.items.map((i) => sportInfo(i.plan.sport).label.toLowerCase())];
              return (
                <button
                  key={d.date}
                  type="button"
                  className={[d.date === today ? 'is-today' : '', list.length && list.every((x) => x.done) ? 'is-done' : '', d.date === selected.date ? 'is-selected' : ''].join(' ')}
                  aria-current={d.date === selected.date}
                  aria-label={`${WEEKDAYS[d.weekday]} ${fmtDate(d.date, { day: 'numeric' })}: ${names.join(', ') || 'descanso'}`}
                  onClick={() => setDate(d.date)}
                >
                  <span className="wd">{WEEKDAYS_SHORT[d.weekday]}</span>
                  <span className="date">{fmtDate(d.date, { day: 'numeric' })}</span>
                  <span className="slot" aria-hidden="true">
                    {list.length > 2 ? list.length : list.map(({ key, icon: Icon }) => <Icon key={key} size={14} strokeWidth={2.4} />)}
                    {!list.length && '·'}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="eyebrow">{selected.date === today ? 'Hoy' : `${WEEKDAYS[selected.weekday]}, ${fmtDate(selected.date, { day: 'numeric', month: 'long' })}`}</p>
          {selected.day && selected.week != null && view && (
            <Link className="act-row plain" to="/entreno/sesion/$week/$day" params={{ week: String(selected.week), day: String(selected.day.index) }}>
              <span className="tile-icon" aria-hidden="true">
                <Dumbbell size={18} />
              </span>
              <span className="grow">
                <strong>{dayTitle(view.block, selected.day)}</strong>
                <small>
                  Rutina de fuerza · {weekTag(selected.week)}
                  {selected.status === 'done' && ' · hecho'}
                </small>
              </span>
              <ChevronRight size={18} className="muted" aria-hidden="true" />
            </Link>
          )}
          {selected.items.length > 0 && <DayActivities key={selected.date} items={selected.items} date={selected.date} future={selected.date > today} />}
          {!selected.day && !selected.items.length && <p className="muted small">Descanso.</p>}
        </section>

        <section className="card stack-sm" aria-labelledby="act-plan">
          <h2 id="act-plan">Tu plan</h2>
          <ul className="act-list">
            {routine && (
              <li>
                <Link className="act-row plain" to={view ? '/entreno/plan' : '/entreno'}>
                  <span className="tile-icon" aria-hidden="true">
                    <Dumbbell size={18} />
                  </span>
                  <span className="grow">
                    <strong>Fuerza · Rutina</strong>
                    <small>{view ? `${view.plan.days.length} días · ejercicios, pesos y RPE` : 'Créala o importa tu Excel'}</small>
                  </span>
                  <ChevronRight size={18} className="muted" aria-hidden="true" />
                </Link>
              </li>
            )}
            {data.activities.map((p) => {
              const Icon = sportInfo(p.sport).icon;
              return (
                <li key={p.id} className="act-plan">
                  <button type="button" className="act-row" aria-label={`Editar ${planTitle(p)}`} onClick={() => edit(p)}>
                    <span className="tile-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="grow">
                      <strong>{planTitle(p)}</strong>
                      <small>
                        {p.days.map((d) => WEEKDAYS_SHORT[d]).join(' ')} · {targetText(p.sport, p.target)}
                      </small>
                    </span>
                  </button>
                  <button type="button" className="icon ghost act-del" aria-label={`Quitar ${planTitle(p)}`} onClick={() => void remove(p)}>
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="block" onClick={() => edit(null)}>
            <Plus size={18} aria-hidden="true" /> Añadir actividad
          </button>
          <p className="muted small">El plan y lo que marcas a mano se guardan solo en este dispositivo.</p>
        </section>

        <section className="card stack-sm" aria-labelledby="act-done">
          <div>
            <p className="eyebrow">Últimos {HISTORY_DAYS} días</p>
            <h2 id="act-done">Hechas</h2>
          </div>
          {failed && (
            <p role="alert" className="error small">
              No se han podido leer las actividades del reloj. Revisa la conexión.
            </p>
          )}
          <ActivityHistory items={past} empty={health && !status.connected && !status.loading ? 'Conecta tu reloj en Salud para que aparezcan solas, o márcalas a mano.' : 'Aún no hay actividades. Las de tu reloj aparecen aquí solas.'} />
        </section>

        {confirm.node}
      </section>
      {/* Fuera de .training: sus estilos de botón no son los de los flujos. */}
      <ActivityFlow key={flow.n} open={flow.open} plan={flow.plan} onClose={() => setFlow((x) => ({ ...x, open: false }))} />
    </>
  );
}
