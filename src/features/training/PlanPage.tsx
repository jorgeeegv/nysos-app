import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Pencil } from 'lucide-react';
import { useBlockView } from './TrainingLayout';
import { blockStats, loggedText, scheduledDate, sessionShareText, sessionStatus, setWeekLog, subtitleOf, type BlockView } from './model';
import { fmtDate, localIso, splitName, weekdayOf } from './dates';
import { fmtNum, parseLog, formatSets, weekTag } from './excel/notation';
import type { PlanExercise } from './excel/plan';
import { shareTextOnWhatsApp } from './share';
import { Icon, Sheet, toast } from './ui';
import { SubHeader } from '../../ui/Tile';
import { Meter } from '../../ui/Meter';

type Editing = { ex: PlanExercise; week: number };

export function PlanPage() {
  const { view } = useBlockView();
  const { plan, block } = view;
  const todayDay = block.schedule[weekdayOf(localIso())];
  const [dayIndex, setDayIndex] = useState(() => (todayDay != null && plan.days.some((d) => d.index === todayDay) ? todayDay : (plan.days[0]?.index ?? 0)));
  const [editing, setEditing] = useState<Editing | null>(null);
  const day = plan.days.find((d) => d.index === dayIndex) ?? plan.days[0]!;
  const sub = subtitleOf(block, day);
  const stats = blockStats(view);

  return (
    <section className="stack plan">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow={plan.athlete || plan.title} title="Plan">
        <span className="pill">{plan.weeksLabel}</span>
      </SubHeader>

      <div className="plan-days" role="tablist" aria-label="Días del plan" style={{ ['--n' as string]: plan.days.length }}>
        {plan.days.map((d) => (
          <button key={d.index} type="button" role="tab" aria-selected={d.index === day.index} onClick={() => setDayIndex(d.index)}>
            <strong>D{d.index + 1}</strong>
            <span className="plan-day-sub">{(subtitleOf(block, d) || `${d.exercises.length} ej.`).split(/,|\sy\s/)[0]}</span>
            <span className="dots" aria-hidden="true">
              {plan.weekNumbers.map((_, w) => (
                <i key={w} className={sessionStatus(view, w, d) ?? ''} />
              ))}
            </span>
          </button>
        ))}
      </div>

      <section className="card accent plan-hero" role="tabpanel" aria-label={day.label}>
        <div className="row between top">
          <div className="grow">
            <p className="eyebrow">
              {day.exercises.length} ejercicios · {plan.weekNumbers.length} semanas
            </p>
            <h2 className="plan-hero-title">{day.label}</h2>
            {sub && <p className="plan-hero-sub">{sub}</p>}
          </div>
        </div>
        <div className="plan-weeks" style={{ ['--n' as string]: plan.weekNumbers.length }}>
          {plan.weekNumbers.map((n, w) => {
            const st = sessionStatus(view, w, day);
            const date = scheduledDate(block, w, day.index);
            return (
              <Link key={w} className={`plan-week ${st ?? ''}`} to="/entreno/sesion/$week/$day" params={{ week: String(w), day: String(day.index) }}>
                <strong>{weekTag(w)}</strong>
                <span>{st === 'done' ? '✓ Hecho' : st === 'in_progress' ? 'En curso' : date ? fmtDate(date) : `Sem. ${n}`}</span>
              </Link>
            );
          })}
        </div>
        <div className="stack-xs">
          <Meter value={stats.total ? stats.done / stats.total : 0} label="Entrenos del bloque registrados" />
          <p className="small plan-hero-sub">
            {stats.done}/{stats.total} entrenos del bloque registrados
          </p>
        </div>
      </section>

      <ol className="plan-list">
        {day.exercises.map((e, i) => {
          const [name, hint] = splitName(e.name);
          return (
            <li key={e.row} className="card plan-ex">
              <div className="row top">
                <span className="ex-badge">{i + 1}</span>
                <div className="grow">
                  <p className="ex-name">{name}</p>
                  {hint && <p className="muted small">{hint}</p>}
                </div>
              </div>
              <div className="plan-rows">
                {plan.weekNumbers.map((_, w) => (
                  <WeekRow key={w} view={view} ex={e} week={w} onEdit={() => setEditing({ ex: e, week: w })} />
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="stack-sm">
        {plan.weekNumbers.map((_, w) =>
          sessionStatus(view, w, day) === 'done' ? (
            <button key={w} type="button" className="whatsapp block" onClick={() => shareTextOnWhatsApp(sessionShareText(view, w, day))}>
              {Icon.whatsapp} Enviar {day.label} {weekTag(w)}
            </button>
          ) : null,
        )}
      </div>

      <Sheet open={editing != null} onClose={() => setEditing(null)} title={editing ? `${splitName(editing.ex.name)[0]} · ${weekTag(editing.week)}` : ''}>
        {editing && <LogEditor key={`${editing.ex.row}:${editing.week}`} view={view} ex={editing.ex} week={editing.week} dayIndex={day.index} onDone={() => setEditing(null)} />}
      </Sheet>
    </section>
  );
}

function WeekRow({ view, ex, week, onEdit }: { view: BlockView; ex: PlanExercise; week: number; onEdit: () => void }) {
  const text = loggedText(view, ex, week);
  const parsed = text ? parseLog(text) : null;
  const logged = parsed ? [formatSets(parsed.sets), parsed.note].filter(Boolean).join(' · ') : text;
  return (
    <button type="button" className={`plan-row ${text ? 'logged' : ''}`} onClick={onEdit} aria-label={`Editar ${weekTag(week)} de ${ex.name}`}>
      <span className="plan-tag">{weekTag(week)}</span>
      <span className="plan-cols">
        <span className="plan-presc">
          <small>Pautado</small>
          <b>
            {ex.prescriptions[week] || '—'}
            {ex.rpes[week] != null && <em> @{fmtNum(ex.rpes[week]!)}</em>}
          </b>
        </span>
        <span className="plan-log">
          <small>Registrado</small>
          {logged ? <code>{logged}</code> : <span className="muted">Sin apuntar</span>}
        </span>
      </span>
      <Pencil size={16} className="plan-edit" aria-hidden="true" />
    </button>
  );
}

/** Edita la línea de una semana en la celda de registro. Siempre disponible, aunque el día ya haya pasado. */
function LogEditor({ view, ex, week, dayIndex, onDone }: { view: BlockView; ex: PlanExercise; week: number; dayIndex: number; onDone: () => void }) {
  const [value, setValue] = useState(() => loggedText(view, ex, week));
  const parsed = value.trim() ? parseLog(value) : null;
  return (
    <>
      <div className="plan-presc-box">
        <small>Pautado {weekTag(week)}</small>
        <b>
          {ex.prescriptions[week] || '—'}
          {ex.rpes[week] != null && ` · RPE ${fmtNum(ex.rpes[week]!)}`}
        </b>
      </div>
      <label className="field">
        Lo que va al Excel (celda {ex.logRef})
        <textarea value={value} rows={3} autoFocus placeholder="60x6 @7 55x8x8 @6 · nota" onChange={(e) => setValue(e.target.value.replace(/\n/g, ' '))} />
      </label>
      <p className="muted small">{value.trim() ? (parsed ? `Se lee como ${parsed.sets.length} series.` : 'Texto libre: se guarda tal cual.') : 'Vacío borra lo registrado esa semana.'}</p>
      <div className="sheet-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            setWeekLog(view, ex, week, value);
            toast('Guardado en el Excel');
            onDone();
          }}
        >
          Guardar en el Excel
        </button>
        <Link className="button" to="/entreno/sesion/$week/$day" params={{ week: String(week), day: String(dayIndex) }}>
          Registrar por series
        </Link>
        <button type="button" className="ghost" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </>
  );
}
