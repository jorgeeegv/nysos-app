import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useBlockView } from './TrainingLayout';
import { loggedText, scheduledDate, sessionShareText, sessionStatus, subtitleOf } from './model';
import { fmtDate, localIso, splitName, weekdayOf } from './dates';
import { fmtNum, parseLog, formatSets, weekTag } from './excel/notation';
import { shareTextOnWhatsApp } from './share';
import { Icon } from './ui';

export function PlanPage() {
  const { view } = useBlockView();
  const { plan, block } = view;
  const todayDay = block.schedule[weekdayOf(localIso())];
  const [dayIndex, setDayIndex] = useState(() => (todayDay != null && plan.days.some((d) => d.index === todayDay) ? todayDay : (plan.days[0]?.index ?? 0)));
  const day = plan.days.find((d) => d.index === dayIndex) ?? plan.days[0]!;
  const sub = subtitleOf(block, day);

  return (
    <section className="stack">
      <header className="row between">
        <div>
          <p className="eyebrow">{plan.title}</p>
          <h1>Plan</h1>
        </div>
        <span className="pill">{plan.weeksLabel}</span>
      </header>

      <div className="day-tabs" role="tablist" aria-label="Días" style={{ gridTemplateColumns: `repeat(${plan.days.length}, 1fr)` }}>
        {plan.days.map((d) => (
          <button key={d.index} type="button" role="tab" aria-selected={d.index === day.index} onClick={() => setDayIndex(d.index)}>
            <strong>D{d.index + 1}</strong>
            <span className="muted small">{(subtitleOf(block, d) || `${d.exercises.length} ej.`).split(/,|\sy\s/)[0]}</span>
            <span className="dots" aria-hidden="true">
              {plan.weekNumbers.map((_, w) => (
                <i key={w} className={sessionStatus(view, w, d) ?? ''} />
              ))}
            </span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="stack">
        <div className="row between wrap">
          <div>
            <h2>{day.label}</h2>
            <p className="muted small">
              {sub ? `${sub} · ` : ''}
              {day.exercises.length} ejercicios
            </p>
          </div>
          <div className="row">
            {plan.weekNumbers.map((n, w) => {
              const st = sessionStatus(view, w, day);
              const date = scheduledDate(block, w, day.index);
              return (
                <Link key={w} className={`week-btn ${st ?? ''}`} to="/entreno/sesion/$week/$day" params={{ week: String(w), day: String(day.index) }}>
                  <strong>{weekTag(w)}</strong>
                  <span className="small">{st === 'done' ? 'Hecho' : st === 'in_progress' ? 'En curso' : date ? fmtDate(date) : `Sem. ${n}`}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <ol className="plan-list">
          {day.exercises.map((e, i) => {
            const [name, hint] = splitName(e.name);
            return (
              <li key={e.row} className="card">
                <div className="row top">
                  <span className="num">{String(i + 1).padStart(2, '0')}</span>
                  <div className="grow">
                    <p className="ex-name">{name}</p>
                    {hint && <p className="muted small">{hint}</p>}
                  </div>
                </div>
                <div className="weeks-grid" style={{ gridTemplateColumns: `repeat(${plan.weekNumbers.length}, 1fr)` }}>
                  {plan.weekNumbers.map((_, w) => {
                    const text = loggedText(view, e, w);
                    const parsed = text ? parseLog(text) : null;
                    return (
                      <div key={w} className={`wk ${text ? 'logged' : ''}`}>
                        <p className="row between small">
                          <span className="tag">{weekTag(w)}</span>
                          <span className="presc">
                            {e.prescriptions[w] || '—'}
                            {e.rpes[w] != null && <em> @{fmtNum(e.rpes[w]!)}</em>}
                          </span>
                        </p>
                        <p className="log">{parsed ? [formatSets(parsed.sets), parsed.note].filter(Boolean).join(' · ') : text || <span className="muted">Sin registrar</span>}</p>
                      </div>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="row wrap">
          {plan.weekNumbers.map((_, w) =>
            sessionStatus(view, w, day) === 'done' ? (
              <button key={w} type="button" className="whatsapp" onClick={() => shareTextOnWhatsApp(sessionShareText(view, w, day))}>
                {Icon.whatsapp} Enviar {day.label} {weekTag(w)}
              </button>
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}
