import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { useBlockView } from './TrainingLayout';
import {
  clearSession,
  exerciseText,
  finishSession,
  pendingLogs,
  previousFor,
  readinessChanges,
  saveDraft,
  scheduledDate,
  sessionShareText,
  sessionStatus,
  dayTitle,
  startSession,
  type BlockView,
  type Previous,
} from './model';
import { hasBlock, useLayout } from '../../lib/layout';
import { applyScrollTarget, scrollToCard } from '../../lib/scrollTarget';
import { useReadiness } from '../fitness/watchToday';
import { ADVICE } from '../fitness/readiness';
import { ReadinessSheet, ReadinessStrip } from '../fitness/ReadinessSheet';
import { adjustLog, pendingText, restoreLog } from './adjust';
import { DaySummary } from './DaySummary';
import { SessionTimer } from './SessionTimer';
import { fmtClock, fmtMinutes, gapsOf, isRunning, lastSetAt, sessionTime, type SessionTime } from './timer';
import { sessionKey, type ExerciseLog, type SetEntry } from './store';
import type { PlanDay, PlanExercise } from './excel/plan';
import { fmtNum, weekTag } from './excel/notation';
import { fmtDate, localIso } from './dates';
import { shareTextOnWhatsApp } from './share';
import { Icon, Sheet, toast, useConfirm } from './ui';

export function SessionPage() {
  const { view } = useBlockView();
  const params = useParams({ from: '/entreno/sesion/$week/$day' });
  const week = Math.min(Math.max(Number(params.week) || 0, 0), view.plan.weekNumbers.length - 1);
  const day = view.plan.days.find((d) => d.index === Number(params.day));
  if (!day) return <p className="error">Ese día no existe en el plan.</p>;
  // La clave reinicia el estado al cambiar de semana o de día.
  return <SessionEditor key={`${view.block.id}:${week}:${day.index}`} view={view} week={week} day={day} />;
}

function SessionEditor({ view, week, day }: { view: BlockView; week: number; day: PlanDay }) {
  const { data } = useBlockView();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const key = sessionKey(week, day.index);
  const stored = view.block.sessions[key];
  const status = sessionStatus(view, week, day);
  const done = status === 'done';

  const [previous] = useState(() => Object.fromEntries(day.exercises.map((e) => [e.row, previousFor(data, view, e, week)])));
  const [logs, setLogs] = useState<Record<number, ExerciseLog>>(
    () => pendingLogs(data, view, week, day),
  );
  const [dirty, setDirty] = useState(Boolean(stored?.draft && done));
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [reviewing, setReviewing] = useState(false);
  const today = localIso();
  const planned = scheduledDate(view.block, week, day.index);
  // Se puede registrar o corregir cualquier día: por defecto, el día previsto si ya pasó.
  const [performedOn, setPerformedOn] = useState(() => stored?.performedOn ?? (planned && planned < today ? planned : today));

  // El ajuste por recuperación solo tiene sentido para lo que se entrena hoy.
  const health = hasBlock(useLayout(), 'fitness', 'salud');
  const { readiness } = useReadiness(today, health && !done && performedOn === today);
  const [explaining, setExplaining] = useState(false);
  const adjusted = done ? undefined : stored?.adjusted;
  const level = adjusted?.level ?? readiness?.level ?? 'plan';
  // Ya aplicado, se puede deshacer aunque no haya conexión para leer el reloj.
  const shown = readiness ?? (adjusted ? { ...ADVICE[adjusted.level], signals: [] } : null);

  function toggleAdjust() {
    if (level === 'plan') return;
    const next = Object.fromEntries(Object.entries(logs).map(([row, l]) => [row, adjusted ? restoreLog(l, adjusted.before[Number(row)]) : adjustLog(l, ADVICE[level])]));
    saveDraft(view.block.id, week, day.index, next, adjusted ? null : { level, before: logs });
    setLogs(next);
    setExplaining(false);
    toast(adjusted ? 'Vuelves a la pauta original' : 'Series pendientes ajustadas');
  }

  const total = day.exercises.reduce((a, e) => a + (logs[e.row]?.customText != null ? 1 : (logs[e.row]?.sets.length ?? 0)), 0);
  const completed = day.exercises.reduce((a, e) => {
    const l = logs[e.row];
    if (!l) return a;
    return a + (l.customText != null ? (l.customText.trim() ? 1 : 0) : l.sets.filter((s) => s.done).length);
  }, 0);

  // Primera serie sin hacer: al entrar, la pantalla se coloca ahí.
  const pendingEx = day.exercises.find((e) => {
    const l = logs[e.row]!;
    return l.customText != null ? !l.customText.trim() : l.sets.some((s) => !s.done);
  });

  // La recomendación puede llegar después y empujar las series: se recoloca mientras no se haya tocado la pantalla.
  const root = useRef<HTMLElement>(null);
  const touched = useRef(false);
  useEffect(() => {
    const el = root.current?.closest<HTMLElement>('.scroller');
    if (!el) return;
    const stop = () => {
      touched.current = true;
    };
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    events.forEach((e) => el.addEventListener(e, stop, { passive: true }));
    return () => events.forEach((e) => el.removeEventListener(e, stop));
  }, []);
  const hasAdvice = Boolean(shown);
  useLayoutEffect(() => {
    const el = root.current?.closest<HTMLElement>('.scroller');
    if (el && !touched.current) applyScrollTarget(el);
  }, [hasAdvice, level]);

  // Cronómetro: empieza con el botón o al marcar la primera serie de un entreno de hoy.
  const [openedAt] = useState(() => Date.now());
  const startedAt = done || !isRunning(stored?.startedAt, openedAt) ? undefined : stored?.startedAt;
  const idle = !done && startedAt == null && completed === 0;
  const [time, setTime] = useState<SessionTime | undefined>();
  const [summary, setSummary] = useState(false);

  function start() {
    startSession(view.block.id, week, day.index, today);
    setPerformedOn(today);
  }

  function goTo(row: number) {
    setSummary(false);
    const card = document.getElementById(`ex-${row}`)?.closest<HTMLElement>('.card');
    const scroller = card?.closest<HTMLElement>('.scroller');
    if (card && scroller) scrollToCard(scroller, card);
  }

  function change(row: number, fn: (l: ExerciseLog) => ExerciseLog) {
    const next = { ...logs, [row]: fn(logs[row]!) };
    setLogs(next);
    setDirty(true);
    saveDraft(view.block.id, week, day.index, next);
    if (idle && performedOn === today && next[row]!.sets.some((s) => s.done)) start();
  }

  function review() {
    const bad = new Set<string>();
    for (const e of day.exercises) {
      const l = logs[e.row];
      if (!l || l.customText != null) continue;
      l.sets.forEach((s, i) => {
        if (s.done && !s.reps.trim()) bad.add(`${e.row}:${i}`);
      });
    }
    setInvalid(bad);
    if (bad.size) toast('Faltan repeticiones en series marcadas');
    else {
      setTime(startedAt == null ? undefined : sessionTime(startedAt, logs, Date.now()));
      setReviewing(true);
    }
  }

  function save() {
    finishSession(view, week, day, logs, performedOn, time);
    setReviewing(false);
    setDirty(false);
    toast(done ? 'Cambios guardados en el Excel' : 'Entreno guardado en el Excel ✓');
    if (!done) void navigate({ to: '/fitness' });
  }

  async function remove() {
    if (!(await confirm.ask('Borrar registro', `Se borra lo registrado de ${day.label} en ${weekTag(week)}, también en el Excel.`, 'Borrar'))) return;
    clearSession(view, week, day);
    toast('Registro borrado');
    void navigate({ to: '/entreno/plan' });
  }

  const date = stored?.performedOn ?? scheduledDate(view.block, week, day.index);
  const showBar = !done || dirty;

  return (
    <section className="stack session" ref={root}>
      <header className="session-head">
        <div className="row">
          <Link to="/entreno/plan" className="back-btn" aria-label="Volver al plan">
            <ChevronLeft size={22} strokeWidth={2.2} />
          </Link>
          <button type="button" className="grow session-title" aria-haspopup="dialog" onClick={() => setSummary(true)}>
            <h1>
              <span>{dayTitle(view.block, day)}</span>
              <ChevronDown size={18} aria-label="Ver ejercicios" />
            </h1>
            <p className="muted small">
              {day.exercises.length} ejercicios ·{' '}
              {date ? fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' }) : `Semana ${view.plan.weekNumbers[week]}`}
              {done && stored?.time && ` · ${fmtMinutes(stored.time.durationS)}`}
            </p>
          </button>
          <span className="pill num">
            {completed}/{total}
          </span>
        </div>
        {/* Mientras se entrena, el cronómetro ocupa el sitio del selector de semana para no tapar más series. */}
        {startedAt != null && <SessionTimer startedAt={startedAt} lastSetAt={lastSetAt(logs, startedAt)} />}
        {startedAt == null && view.plan.weekNumbers.length > 1 && (
          <div className="segmented-pill full" role="group" aria-label="Semana">
            {view.plan.weekNumbers.map((_, w) => (
              <Link key={w} to="/entreno/sesion/$week/$day" params={{ week: String(w), day: String(day.index) }} aria-current={w === week ? 'true' : undefined}>
                {weekTag(w)}
              </Link>
            ))}
          </div>
        )}
        <div className="progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${total ? completed / total : 0})` }} />
        </div>
      </header>

      {shown && (
        <>
          <ReadinessStrip level={level} applied={Boolean(adjusted)} onOpen={() => setExplaining(true)} />
          <ReadinessSheet
            open={explaining}
            onClose={() => setExplaining(false)}
            readiness={{ ...shown, ...ADVICE[level] }}
            changes={explaining ? readinessChanges(day, logs, level, adjusted) : []}
          >
            {level !== 'plan' && (
              <button type="button" className={adjusted ? '' : 'primary'} onClick={toggleAdjust}>
                {adjusted ? 'Volver a la pauta original' : 'Aplicar a las series pendientes'}
              </button>
            )}
            <button type="button" onClick={() => setExplaining(false)}>
              Cerrar
            </button>
          </ReadinessSheet>
        </>
      )}

      {day.exercises.map((e, i) => (
        <ExerciseCard key={e.row} target={e !== pendingEx ? undefined : completed > 0 ? 'group' : 'row'} today={readiness && !adjusted && level !== 'plan' ? pendingText(adjustLog(logs[e.row]!, ADVICE[level])) : ''} n={i + 1} ex={e} week={week} log={logs[e.row]!} prev={previous[e.row] ?? null} timed={startedAt != null || (!done && performedOn === today)} invalid={invalid} onChange={(fn) => change(e.row, fn)} />
      ))}

      <div className="row wrap center-row">
        <button type="button" className="whatsapp" onClick={() => shareTextOnWhatsApp(sessionShareText(view, week, day, logs))}>
          {Icon.whatsapp} Enviar por WhatsApp
        </button>
        {(stored || done) && (
          <button type="button" className="ghost danger-text" onClick={() => void remove()}>
            Borrar registro de este día
          </button>
        )}
      </div>

      {/* En el body: la animación de entrada de .screen crea un bloque contenedor y rompería el position: fixed. */}
      {showBar &&
        createPortal(
          <div className="action-bar training">
            <button type="button" className="primary block" onClick={idle ? start : review}>
              {idle ? 'Empezar entrenamiento' : done ? 'Guardar cambios en el Excel' : 'Finalizar entrenamiento'}
            </button>
          </div>,
          document.body,
        )}

      <Sheet open={reviewing} onClose={() => setReviewing(false)} title={done ? 'Guardar cambios' : 'Finalizar entrenamiento'}>
        <label className="field">
          Día en que entrenaste
          <input type="date" value={performedOn} max={today} onChange={(e) => e.target.value && setPerformedOn(e.target.value)} />
        </label>
        {time && (
          <p className="num">
            Duración: {fmtMinutes(time.durationS)}
            {time.betweenSetsS != null && ` · media entre series: ${fmtClock(time.betweenSetsS * 1000)}`}
          </p>
        )}
        <p className="muted">Esto se escribirá en la columna de pesos del Excel:</p>
        <ul className="review-list">
          {day.exercises.map((e) => {
            const t = exerciseText(logs[e.row]!);
            return (
              <li key={e.row} className={t ? '' : 'empty'}>
                <span>{e.name}</span>
                <code>{t ? `${weekTag(week)}: ${t}` : 'sin registrar'}</code>
              </li>
            );
          })}
        </ul>
        <div className="sheet-actions">
          <button type="button" className="primary" onClick={save}>
            Guardar en el Excel
          </button>
          <button type="button" onClick={() => setReviewing(false)}>
            Seguir editando
          </button>
        </div>
      </Sheet>
      <Sheet open={summary} onClose={() => setSummary(false)} title={dayTitle(view.block, day)}>
        <DaySummary day={day} week={week} logs={logs} onPick={goTo} />
        <div className="sheet-actions">
          {startedAt != null && (
            <button
              type="button"
              onClick={() => {
                start();
                setSummary(false);
              }}
            >
              Reiniciar cronómetro
            </button>
          )}
          <button type="button" onClick={() => setSummary(false)}>
            Cerrar
          </button>
        </div>
      </Sheet>
      {confirm.node}
    </section>
  );
}

const onlyDecimal = (v: string) => v.replace(/[^\d.,]/g, '');
const toNumber = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : null);
const showNum = (n: number | null) => (n == null ? '' : fmtNum(n));

function ExerciseCard({
  n,
  ex,
  week,
  log,
  prev,
  invalid,
  today,
  target,
  timed,
  onChange,
}: {
  n: number;
  ex: PlanExercise;
  week: number;
  log: ExerciseLog;
  prev: Previous | null;
  invalid: Set<string>;
  /** Propuesta para hoy según la recuperación; vacío si no hay cambios. */
  today: string;
  /** Este ejercicio tiene la primera serie pendiente. 'group': enseñarlo desde su título; 'row': mover lo justo. */
  target?: 'group' | 'row' | undefined;
  /** Guarda la hora al marcar cada serie. */
  timed: boolean;
  onChange: (fn: (l: ExerciseLog) => ExerciseLog) => void;
}) {
  const repsRefs = useRef<(HTMLInputElement | null)[]>([]);
  // Texto mientras se escribe ("22," no es aún un número).
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const allDone = log.customText != null ? Boolean(log.customText.trim()) : log.sets.length > 0 && log.sets.every((s) => s.done);
  const gaps = gapsOf(log);
  const firstPending = log.sets.findIndex((s) => !s.done);
  const setField = (i: number, patch: Partial<SetEntry>) => onChange((l) => ({ ...l, sets: l.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const numInput = (i: number, field: 'weightKg' | 'rpe', label: string, placeholder: string) => {
    const k = `${i}:${field}`;
    return (
      <input
        inputMode="decimal"
        enterKeyHint="next"
        aria-label={`Serie ${i + 1}, ${label}`}
        placeholder={placeholder}
        value={drafts[k] ?? showNum(log.sets[i]![field])}
        onChange={(e) => {
          const v = onlyDecimal(e.target.value);
          setDrafts((d) => ({ ...d, [k]: v }));
          const num = toNumber(v);
          if (num == null || Number.isFinite(num)) setField(i, { [field]: num });
        }}
        onBlur={() => setDrafts(({ [k]: _drop, ...rest }) => rest)}
      />
    );
  };

  function toggle(i: number) {
    const s = log.sets[i]!;
    if (!s.done && !s.reps.trim()) {
      repsRefs.current[i]?.focus();
      toast(s.hint ? `Pon las repeticiones (${s.hint})` : 'Pon las repeticiones');
      return;
    }
    setField(i, { done: !s.done, doneAt: !s.done && timed ? Date.now() : undefined });
  }

  return (
    <section className={`card exercise ${allDone ? 'all-done' : ''}`} aria-labelledby={`ex-${ex.row}`}>
      <div className="row top">
        <span className="ex-badge">{n}</span>
        <h3 id={`ex-${ex.row}`} className="grow">
          {ex.name}
        </h3>
      </div>
      <div className="ex-meta">
        <div>
          <span className="muted small">Pauta</span>
          <code>
            {ex.prescriptions[week] || '—'}
            {ex.rpes[week] != null && ` · RPE ${fmtNum(ex.rpes[week]!)}`}
          </code>
        </div>
        {today && (
          <div className="ex-today">
            <span className="muted small">Propuesta para hoy</span>
            <code>{today}</code>
          </div>
        )}
        {prev && (
          <div>
            <span className="muted small">{prev.label}</span>
            <code>{prev.text}</code>
          </div>
        )}
      </div>

      {log.customText == null ? (
        <>
          <div className="sets" role="table" aria-label={`Series de ${ex.name}`}>
            <div className="set-row head" role="row">
              <span role="columnheader">#</span>
              <span role="columnheader">kg</span>
              <span role="columnheader">reps</span>
              <span role="columnheader">RPE</span>
              <span role="columnheader">
                <span className="sr-only">Hecha</span>
              </span>
            </div>
            {log.sets.map((s, i) => (
              <div key={i} className={`set-row ${s.done ? 'done' : ''}`} role="row" data-scroll-target={i === firstPending ? target : undefined}>
                <span className="set-n">{i + 1}</span>
                {numInput(i, 'weightKg', 'kilos', 'kg')}
                <input
                  ref={(el) => {
                    repsRefs.current[i] = el;
                  }}
                  inputMode="numeric"
                  enterKeyHint="next"
                  aria-label={`Serie ${i + 1}, repeticiones`}
                  aria-invalid={invalid.has(`${ex.row}:${i}`) || undefined}
                  placeholder={s.hint ?? 'reps'}
                  value={s.reps}
                  onChange={(e) => setField(i, { reps: e.target.value.replace(/[^\d+]/g, '') })}
                />
                {numInput(i, 'rpe', 'RPE', '@')}
                <button type="button" className="check" aria-pressed={s.done} aria-label={`Serie ${i + 1} hecha`} onClick={() => toggle(i)}>
                  {Icon.check}
                </button>
                {gaps[i] != null && <small className="set-gap num">{fmtClock(gaps[i])} desde la anterior</small>}
              </div>
            ))}
          </div>
          <div className="row">
            <button
              type="button"
              className="small"
              onClick={() =>
                onChange((l) => {
                  const last = l.sets.at(-1);
                  return { ...l, sets: [...l.sets, { weightKg: last?.weightKg ?? null, reps: last?.reps ?? '', rpe: last?.rpe ?? null, done: false, ...(last?.hint ? { hint: last.hint } : {}) }] };
                })
              }
            >
              + Serie
            </button>
            {log.sets.length > 0 && (
              <button type="button" className="small ghost" onClick={() => onChange((l) => ({ ...l, sets: l.sets.slice(0, -1) }))}>
                − Quitar última
              </button>
            )}
          </div>
          <textarea
            rows={1}
            placeholder="Nota (opcional)"
            value={log.note}
            onChange={(e) => onChange((l) => ({ ...l, note: e.target.value.replace(/\n/g, ' ') }))}
          />
          <button type="button" className="excel-preview" onClick={() => onChange((l) => ({ ...l, customText: exerciseText(l) }))} aria-label="Editar el texto que va al Excel">
            <span className="tag">Excel</span>
            <code>{exerciseText(log) || <span className="muted">marca las series hechas</span>}</code>
            <span className="muted small">Editar</span>
          </button>
        </>
      ) : (
        <div className="stack-sm">
          <textarea
            data-scroll-target={target}
            value={log.customText}
            placeholder="Texto que irá al Excel"
            onChange={(e) => onChange((l) => ({ ...l, customText: e.target.value.replace(/\n/g, ' ') }))}
          />
          <div className="row between">
            <span className="muted small">Texto a mano para la celda {ex.logRef}</span>
            <button type="button" className="small" onClick={() => onChange((l) => ({ ...l, customText: null }))}>
              Usar las series
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
