import { useMemo, useState } from 'react';
import { Plus, Sparkles, Target } from 'lucide-react';
import { today } from '../../lib/money';
import { Meter } from '../../ui/Meter';
import { PageHead } from '../../ui/Tile';
import { Sheet, toast, useConfirm } from '../training/ui';
import { GoalsSkeleton } from '../shell/skeletons';
import { useBudget } from '../finance/data';
import { useGoalMutations, useGoals, type Goal } from './data';
import { estimate, type Estimate } from './estimate';
import { EntryFlow, GoalFlow, KIND_ICON } from './flows';
import { GoalChart } from './GoalChart';
import { fmtDay, fmtRate, fmtValue, KIND_LABEL } from './format';

type Row = { goal: Goal; est: Estimate };

export function GoalsPage() {
  const goals = useGoals();
  const budget = useBudget();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const now = today();

  const rows: Row[] = useMemo(
    () => (goals.data ?? []).map((goal) => ({ goal, est: estimate(goal, now, budget.data?.savingsTargetCents) })),
    [goals.data, budget.data, now],
  );
  const open = rows.find((r) => r.goal.id === openId) ?? null;
  const active = rows.filter((r) => !r.est.reached);
  const nextUp = active.filter((r) => r.est.eta).sort((a, b) => a.est.eta!.localeCompare(b.est.eta!))[0];
  const avg = rows.length ? rows.reduce((a, r) => a + r.est.progress, 0) / rows.length : 0;

  return (
    <section className="stack">
      <PageHead eyebrow={fmtDay(now, { weekday: 'long', day: 'numeric', month: 'long' })} title="Objetivos">
        <button type="button" className="icon primary" aria-label="Nuevo objetivo" onClick={() => setCreating(true)}>
          <Plus size={22} />
        </button>
      </PageHead>

      {goals.isError && <p className="error">No se han podido cargar tus objetivos.</p>}

      <div className="bento" aria-busy={goals.isLoading}>
        {goals.isLoading && <GoalsSkeleton />}
        {rows.length === 0 && !goals.isLoading ? (
          <section className="card accent box span-2 wide empty">
            <span className="tile-icon">
              <Target size={18} />
            </span>
            <h2 style={{ fontSize: '1.5rem' }}>Define tu primer objetivo</h2>
            <p className="tile-sub">Peso, ahorro o deuda. Apunta tu progreso y te diré cuándo lo alcanzarás a tu ritmo.</p>
            <button type="button" className="dark" onClick={() => setCreating(true)}>
              <Plus size={18} /> Nuevo objetivo
            </button>
          </section>
        ) : (
          rows.length > 0 && (
            <section className="card ink box span-2 wide stack-sm" aria-label="Resumen de objetivos">
              <div className="tile-head">
                <span>Progreso global</span>
                <span className="tile-icon">
                  <Sparkles size={18} />
                </span>
              </div>
              <div className="hero-figure">{Math.round(avg * 100)} %</div>
              <Meter value={avg} label="Progreso medio de tus objetivos" />
              <p className="tile-sub">
                {active.length} en marcha · {rows.length - active.length} conseguidos
                {nextUp && ` · El próximo: ${nextUp.goal.title}, ~${fmtDay(nextUp.est.eta!, { month: 'short', year: 'numeric' })}`}
              </p>
            </section>
          )
        )}

        {rows.map((r) => (
          <GoalCard key={r.goal.id} row={r} onOpen={() => setOpenId(r.goal.id)} />
        ))}
      </div>

      <GoalFlow open={creating} onClose={() => setCreating(false)} />
      {open && <GoalDetail row={open} onClose={() => setOpenId(null)} />}
    </section>
  );
}

function status(est: Estimate): { text: string; cls: string } {
  if (est.reached) return { text: 'Conseguido', cls: 'done' };
  if (est.onTrack === true) return { text: 'En plazo', cls: 'ok' };
  if (est.onTrack === false) return { text: 'Con retraso', cls: 'late' };
  if (est.ratePerDay == null) return { text: 'Faltan datos', cls: '' };
  return { text: est.eta ? 'En marcha' : 'Estancado', cls: est.eta ? 'ok' : 'late' };
}

function etaText(est: Estimate, unit: string) {
  if (est.reached) return `Lo conseguiste el ${fmtDay(est.points.at(-1)!.date)}`;
  if (est.ratePerDay == null) return 'Añade mediciones para estimar la fecha';
  const rate = fmtRate(est.ratePerDay, unit) + (est.rateSource === 'budget' ? ' (presupuesto)' : '');
  return est.eta ? `~${fmtDay(est.eta, { month: 'long', year: 'numeric' })} · ${rate}` : `A este ritmo no llegas · ${rate}`;
}

function GoalCard({ row, onOpen }: { row: Row; onOpen: () => void }) {
  const { goal, est } = row;
  const st = status(est);
  return (
    <button type="button" className="card box span-2 goal-card" onClick={onOpen} aria-label={`${goal.title}: ${Math.round(est.progress * 100)} %, ${st.text}`}>
      <div className="tile-head">
        <span className="row" style={{ gap: 10 }}>
          <span className="tile-icon">{KIND_ICON[goal.kind]}</span>
          <span style={{ color: 'var(--text)', fontSize: '1rem' }}>{goal.title}</span>
        </span>
        <span className={`status ${st.cls}`}>{st.text}</span>
      </div>
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <span className="tile-value">{fmtValue(est.current, goal.unit, { compact: true })}</span>
        <span className="muted small">meta {fmtValue(goal.targetValue, goal.unit, { compact: true })}</span>
      </div>
      <Meter value={est.progress} tone={est.reached ? 'good' : 'accent'} label={`Progreso de ${goal.title}`} />
      <div className="goal-mini" aria-hidden="true">
        <GoalChart est={est} target={goal.targetValue} unit={goal.unit} deadline={goal.deadline} height={84} />
      </div>
      <div className="tile-sub">{etaText(est, goal.unit)}</div>
    </button>
  );
}

function GoalDetail({ row, onClose }: { row: Row; onClose: () => void }) {
  const { goal, est } = row;
  const { removeEntry, archive, remove } = useGoalMutations();
  const [adding, setAdding] = useState(false);
  const confirm = useConfirm();
  const entries = [...goal.entries].reverse();

  async function onDelete() {
    if (await confirm.ask('Borrar objetivo', 'Se borran el objetivo y todas sus mediciones.', 'Borrar')) {
      remove.mutate(goal.id, { onSuccess: () => (toast('Objetivo borrado'), onClose()) });
    }
  }

  return (
    <>
      <Sheet open onClose={onClose} title={goal.title}>
        <div className="stack">
          <p className="eyebrow">
            {KIND_LABEL[goal.kind]} · desde {fmtDay(goal.startDate)}
            {goal.deadline && ` · límite ${fmtDay(goal.deadline)}`}
          </p>
          <div className="bento">
            <div className="card box" style={{ minHeight: 0 }}>
              <span className="tile-head">Ahora</span>
              <span className="tile-value">{fmtValue(est.current, goal.unit, { compact: true })}</span>
            </div>
            <div className="card box" style={{ minHeight: 0 }}>
              <span className="tile-head">Meta</span>
              <span className="tile-value">{fmtValue(goal.targetValue, goal.unit, { compact: true })}</span>
            </div>
          </div>
          <section className="card chart" aria-label={`Evolución y estimación de ${goal.title}`}>
            <div className="chart-legend">
              <span>
                <i />
                Mediciones
              </span>
              <span>
                <i className="dash" />
                Estimación
              </span>
              <span>
                <i className="ref" />
                Objetivo
              </span>
            </div>
            <GoalChart est={est} target={goal.targetValue} unit={goal.unit} deadline={goal.deadline} height={220} axes />
          </section>
          <ul className="summary-list">
            <li>
              <span>Fecha estimada</span>
              <span>{est.reached ? 'Conseguido' : est.eta ? fmtDay(est.eta) : '—'}</span>
            </li>
            <li>
              <span>Ritmo actual</span>
              <span>{est.ratePerDay != null ? fmtRate(est.ratePerDay, goal.unit) : '—'}</span>
            </li>
            {est.requiredPerDay != null && (
              <li>
                <span>Ritmo necesario</span>
                <span>{fmtRate(est.requiredPerDay, goal.unit)}</span>
              </li>
            )}
            <li>
              <span>Progreso</span>
              <span>{Math.round(est.progress * 100)} %</span>
            </li>
          </ul>
          <button type="button" className="primary block" onClick={() => setAdding(true)}>
            Añadir medición
          </button>
          {entries.length > 0 && (
            <>
              <h3>Mediciones</h3>
              <ul className="list compact">
                {entries.map((e) => (
                  <li key={e.id} className="row between">
                    <span>
                      <strong className="num">{fmtValue(e.value, goal.unit)}</strong>
                      <small>{fmtDay(e.recordedOn)}</small>
                    </span>
                    <button type="button" className="small ghost" onClick={() => removeEntry.mutate({ id: goal.id, entryId: e.id })}>
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="row">
            <button type="button" className="grow" onClick={() => archive.mutate(goal.id, { onSuccess: () => (toast('Objetivo archivado'), onClose()) })}>
              Archivar
            </button>
            <button type="button" className="grow ghost bad" onClick={() => void onDelete()}>
              Borrar
            </button>
          </div>
        </div>
      </Sheet>
      <EntryFlow goal={goal} open={adding} onClose={() => setAdding(false)} />
      {confirm.node}
    </>
  );
}
