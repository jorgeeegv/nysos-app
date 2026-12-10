import { Link } from '@tanstack/react-router';
import { useBlockView } from './TrainingLayout';
import { blockStats, dayTitle, sessionStatus, subtitleOf, toggleIntake, weekSummary } from './model';
import { WEEKDAYS, WEEKDAYS_SHORT, fmtDate, kg, localIso, splitName } from './dates';
import { weekTag } from './excel/notation';

const STATUS_LABEL = { done: 'Hecho', in_progress: 'En curso' } as const;

export function HomePage() {
  const { data, view } = useBlockView();
  const today = localIso();
  const sum = weekSummary(data, view, today);
  const todaySlot = sum.slots.find((s) => s.date === today)!;
  const stats = blockStats(view);
  const plan = view.plan;

  return (
    <section className="stack">
      <header className="row between">
        <div>
          <p className="eyebrow">{fmtDate(today, { day: 'numeric', month: 'long' })}</p>
          <h1>{WEEKDAYS[todaySlot.weekday]}</h1>
        </div>
        <span className="pill">{todaySlot.week != null ? `${weekTag(todaySlot.week)} · Semana ${plan.weekNumbers[todaySlot.week]}` : 'Fuera del bloque'}</span>
      </header>

      {todaySlot.day && todaySlot.week != null ? (
        <TodayCard week={todaySlot.week} dayIndex={todaySlot.day.index} />
      ) : (
        <section className="card hero rest">
          <p className="eyebrow">Hoy</p>
          <h2 className="hero-title">Descanso</h2>
          {sum.next && (
            <Link className="button" to="/entreno/sesion/$week/$day" params={{ week: String(sum.next.week), day: String(sum.next.day.index) }}>
              Pendiente: {dayTitle(view.block, sum.next.day)} · {weekTag(sum.next.week)} →
            </Link>
          )}
        </section>
      )}

      <section className="card stack-sm" aria-labelledby="week-title">
        <div className="row between">
          <h2 id="week-title">Esta semana</h2>
          <span className="muted small">
            {fmtDate(sum.dates[0]!)} – {fmtDate(sum.dates[6]!)}
          </span>
        </div>
        <div className="weekstrip">
          {sum.slots.map((s) => {
            const cls = [s.date === today ? 'is-today' : '', s.status ? `is-${s.status}` : '', s.day ? '' : 'is-rest'].join(' ');
            const label = `${WEEKDAYS[s.weekday]} ${fmtDate(s.date, { day: 'numeric' })}: ${s.day ? `${dayTitle(view.block, s.day)}${s.status ? `, ${STATUS_LABEL[s.status].toLowerCase()}` : ''}` : 'descanso'}`;
            const inner = (
              <>
                <span className="wd">{WEEKDAYS_SHORT[s.weekday]}</span>
                <span className="date">{fmtDate(s.date, { day: 'numeric' })}</span>
                <span className="slot">{s.day ? (s.status === 'done' ? '✓' : `D${s.day.index + 1}`) : '·'}</span>
              </>
            );
            return s.day && s.week != null ? (
              <Link key={s.date} className={cls} aria-label={label} to="/entreno/sesion/$week/$day" params={{ week: String(s.week), day: String(s.day.index) }}>
                {inner}
              </Link>
            ) : (
              <span key={s.date} className={cls} aria-label={label}>
                {inner}
              </span>
            );
          })}
        </div>
        <div className="stat-trio">
          <div>
            <b>
              {sum.stats.done}
              <small>/{sum.stats.planned}</small>
            </b>
            <span>entrenos</span>
          </div>
          <div>
            <b>{sum.stats.sets}</b>
            <span>series</span>
          </div>
          <div>
            <b>{sum.stats.volume.toLocaleString('es-ES')}</b>
            <span>kg movidos</span>
          </div>
        </div>
      </section>

      <section className="card stack-sm" aria-labelledby="supp-title">
        <div className="row between">
          <h2 id="supp-title">Suplementos</h2>
          <span className="muted small">
            {sum.supplements.reduce((a, s) => a + s.taken.filter(Boolean).length, 0)}/{sum.supplements.length * 7} esta semana
          </span>
        </div>
        <ul className="supp-list">
          {sum.supplements.map((s) => {
            const todayIdx = sum.dates.indexOf(today);
            const takenToday = s.taken[todayIdx] ?? false;
            return (
              <li key={s.id}>
                <button type="button" className={`supp-toggle ${takenToday ? 'on' : ''}`} aria-pressed={takenToday} onClick={() => toggleIntake(today, s.id)}>
                  <span className="emoji" aria-hidden="true">
                    {s.emoji}
                  </span>
                  <span className="supp-name">
                    {s.name}
                    {s.dose && <small className="muted"> · {s.dose}</small>}
                  </span>
                  <span className="supp-state">{takenToday ? 'Tomado' : 'Marcar'}</span>
                </button>
                <div className="supp-dots" aria-label={`${s.name}: ${s.taken.filter(Boolean).length} de 7 días`}>
                  {s.taken.map((t, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`dot ${t ? 'on' : ''} ${sum.dates[i] === today ? 'today' : ''}`}
                      disabled={sum.dates[i]! > today}
                      aria-label={`${WEEKDAYS[i]}: ${t ? 'tomado' : 'no tomado'}`}
                      aria-pressed={t}
                      onClick={() => toggleIntake(sum.dates[i]!, s.id)}
                    >
                      {WEEKDAYS_SHORT[i]}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card stack-sm" aria-labelledby="block-title">
        <div className="row between">
          <div>
            <p className="eyebrow">Bloque</p>
            <h2 id="block-title">{plan.weeksLabel}</h2>
          </div>
          <Link className="button small" to="/entreno/excel">
            Ver Excel
          </Link>
        </div>
        <div className="grid-weeks" style={{ ['--days' as string]: plan.days.length }}>
          <span />
          {plan.days.map((d) => (
            <span key={d.index} className="gw-head">
              D{d.index + 1}
            </span>
          ))}
          {plan.weekNumbers.map((_, w) => (
            <Row key={w} week={w} />
          ))}
        </div>
        <p className="muted small">
          {stats.done}/{stats.total} entrenos · {stats.sets} series · {kg(stats.volume)}
        </p>
      </section>
    </section>
  );
}

function Row({ week }: { week: number }) {
  const { view } = useBlockView();
  return (
    <>
      <span className="gw-label">{weekTag(week)}</span>
      {view.plan.days.map((d) => {
        const st = sessionStatus(view, week, d);
        return (
          <Link
            key={d.index}
            className={`tile ${st ? `is-${st}` : ''}`}
            to="/entreno/sesion/$week/$day"
            params={{ week: String(week), day: String(d.index) }}
            aria-label={`${d.label}, ${weekTag(week)}: ${st ? STATUS_LABEL[st].toLowerCase() : 'pendiente'}`}
          >
            {st === 'done' ? '✓' : st === 'in_progress' ? '•' : ''}
          </Link>
        );
      })}
    </>
  );
}

function TodayCard({ week, dayIndex }: { week: number; dayIndex: number }) {
  const { view } = useBlockView();
  const day = view.plan.days.find((d) => d.index === dayIndex)!;
  const st = sessionStatus(view, week, day);
  const sub = subtitleOf(view.block, day);
  return (
    <section className={`card hero ${st ? `is-${st}` : ''}`}>
      <div className="row between">
        <p className="eyebrow">Hoy toca · {weekTag(week)}</p>
        {st && <span className={`pill ${st}`}>{st === 'done' ? '✓ Hecho' : 'En curso'}</span>}
      </div>
      <h2 className="hero-title">{day.label}</h2>
      {sub && <p className="muted">{sub}</p>}
      <ol className="hero-list">
        {day.exercises.slice(0, 4).map((e) => (
          <li key={e.row}>{splitName(e.name)[0]}</li>
        ))}
        {day.exercises.length > 4 && <li className="muted">+{day.exercises.length - 4} ejercicios más</li>}
      </ol>
      <Link className={`button ${st === 'done' ? '' : 'primary'}`} to="/entreno/sesion/$week/$day" params={{ week: String(week), day: String(dayIndex) }}>
        {st === 'done' ? 'Ver o editar' : st === 'in_progress' ? 'Continuar entrenamiento' : 'Empezar entrenamiento'} →
      </Link>
    </section>
  );
}
