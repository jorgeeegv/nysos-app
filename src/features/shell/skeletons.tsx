import type { ReactNode } from 'react';
import { activeSections, hasBlock, useLayout } from '../../lib/layout';
import { Box, Sk, SkCard, SkChart, SkFigure, SkHead, SkKpis, SkRows, SkTile, Txt } from '../../ui/Skeleton';
import '../overview/overview.css';
import '../training/training.css';

/**
 * Esqueletos con la forma de cada pantalla. Las piezas sueltas las usa la propia pantalla mientras cargan sus datos;
 * `PageSkeleton` dibuja la pantalla entera al abrir la app, antes de saber si la sesión sigue activa.
 */
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ───────────────────────── Piezas ─────────────────────────

/** Entreno de hoy. */
export function HeroSkeleton() {
  return (
    <Sk className="card ink fx-hero">
      <div className="row between">
        <p className="eyebrow">
          <Txt w="14ch" />
        </p>
        <Box w={30} h={30} r={10} />
      </div>
      <div className="fx-hero-title is-day">
        <Txt w="60%" />
      </div>
      <ul className="day-summary">
        {range(4).map((i) => (
          <li key={i}>
            <Txt w={`${[52, 44, 36, 48][i]}%`} />
            <Txt w="7ch" />
          </li>
        ))}
      </ul>
      <Box h={46} r={999} style={{ marginTop: 'auto' }} />
    </Sk>
  );
}

/** Recomendación de recuperación dentro del entreno de hoy. */
export function StripSkeleton() {
  return (
    <Sk className="sk-plain">
      <Box h={58} r={16} />
    </Sk>
  );
}

/** Entreno dentro de la tarjeta del día en Inicio. */
export function DayWorkoutSkeleton() {
  return (
    <Sk className="ov-day-workout">
      <div className="row between ov-day-head">
        <div className="grow">
          <p className="eyebrow">
            <Txt w="14ch" />
          </p>
          <h2>
            <Txt w="70%" />
          </h2>
          <p className="tile-sub">
            <Txt w="11ch" />
          </p>
        </div>
        <Box w={30} h={30} r={10} />
      </div>
      <Box h={46} r={999} />
    </Sk>
  );
}

/** Tarjeta del día en Inicio: entreno, sueño, pasos y gasto. */
function DaySkeleton({ routine, metrics }: { routine: boolean; metrics: number }) {
  return (
    <section className="card ink ov-day" aria-hidden="true">
      {routine && <DayWorkoutSkeleton />}
      {metrics > 0 && (
        <Sk className="ov-day-metrics">
          {range(metrics).map((i) => (
            <div key={i} className="ov-day-metric">
              <span className="tile-sub">
                <Txt w="6ch" />
              </span>
              <span className="ov-day-value">
                <Txt w="4ch" />
              </span>
              <span className="tile-sub">
                <Txt w="7ch" />
              </span>
            </div>
          ))}
        </Sk>
      )}
    </section>
  );
}

/** Salud del día en Inicio. */
export function HealthSkeleton() {
  return (
    <Sk className="card ov-health">
      <div className="row between">
        <span className="row" style={{ gap: 10 }}>
          <Box w={30} h={30} r={10} />
          <h2>
            <Txt w="6ch" />
          </h2>
        </span>
        <span className="muted small ov-more">
          <Txt w="10ch" />
        </span>
      </div>
      <dl className="ov-metrics">
        {range(4).map((i) => (
          <div key={i}>
            <dt>
              <Txt w="9ch" />
            </dt>
            <dd className="tile-value">
              <Txt w="4ch" />
            </dd>
            <dd className="tile-sub">
              <Txt w="80%" />
            </dd>
          </div>
        ))}
      </dl>
      <p className="muted small">
        <Txt w="60%" />
      </p>
    </Sk>
  );
}

/** Sueño, estrés, Body Battery y pasos en Fitness. */
export function WellnessSkeleton() {
  const head = (
    <>
      <p className="eyebrow">
        <Txt w="12ch" />
      </p>
      <div className="wl-big">
        <Txt w="4ch" />
      </div>
      <p className="muted small">
        <Txt w="11ch" />
      </p>
    </>
  );
  const spark = (
    <div className="wl-spark">
      <Box h={54} r={10} />
      <div className="wl-days">
        <small>
          <Txt w="100%" />
        </small>
      </div>
    </div>
  );
  return (
    <Sk className="card wellness">
      <div className="wl-sleep">
        <Box w={84} h={84} r="50%" />
        <div className="wl-sleep-body">{head}</div>
      </div>
      <div className="wl-phases">
        <Box h={12} r={99} />
        <Box h={44} r={10} />
      </div>
      <div className="wl-today">
        <div className="wl-today-head">{head}</div>
        {spark}
      </div>
      <div className="wl-duo">
        {range(2).map((i) => (
          <div key={i} className="wl-mini">
            {head}
            <Box h={8} r={99} style={{ marginTop: 8 }} />
          </div>
        ))}
      </div>
      <div className="wl-steps">
        <div className="wl-steps-head">{head}</div>
        {spark}
      </div>
      <Box h={46} r={999} />
    </Sk>
  );
}

/** Suplementos de hoy en Fitness. */
export function SupplementsSkeleton() {
  return (
    <Sk className="card stack-sm">
      <div className="row between">
        <div>
          <p className="eyebrow">
            <Txt w="9ch" />
          </p>
          <h2>
            <Txt w="15ch" />
          </h2>
        </div>
        <Box w={48} h={48} r="50%" />
      </div>
      <div className="chips">
        {[108, 84, 96].map((w) => (
          <Box key={w} w={w} h={40} r={999} />
        ))}
      </div>
    </Sk>
  );
}

function MenuSkeleton({ n }: { n: number }) {
  return (
    <div className="fx-menu">
      {range(n).map((i) => (
        <Sk key={i} className="card fx-item">
          <Box w={40} h={40} r={13} style={{ marginBottom: 8 }} />
          <span className="fx-label">
            <Txt w="6ch" />
          </span>
          <span className="fx-meta">
            <Txt w="9ch" />
          </span>
        </Sk>
      ))}
    </div>
  );
}

export function RecentSkeleton() {
  return (
    <Sk className="sk-plain">
      <ul className="recent-list">
        {range(3).map((i) => (
          <li key={i} className="recent-row">
            <Box w={46} h={46} r={14} />
            <span className="grow">
              <strong>
                <Txt w={`${58 - i * 8}%`} />
              </strong>
              <small>
                <Txt w="75%" />
              </small>
            </span>
          </li>
        ))}
      </ul>
    </Sk>
  );
}

/** Resumen y tarjetas de Objetivos. Va dentro de `.bento`. */
export function GoalsSkeleton() {
  return (
    <>
      <SkFigure foot={2} />
      {range(2).map((i) => (
        <Sk key={i} className="card box span-2 goal-card">
          <div className="tile-head">
            <span className="row" style={{ gap: 10 }}>
              <Box w={30} h={30} r={10} />
              <Txt w="12ch" />
            </span>
            <Box w={76} h={24} r={99} />
          </div>
          <div className="row between" style={{ alignItems: 'baseline' }}>
            <span className="tile-value">
              <Txt w="5ch" />
            </span>
            <span className="muted small">
              <Txt w="9ch" />
            </span>
          </div>
          <Box h={8} r={99} />
          <Box h={84} r={12} />
          <div className="tile-sub">
            <Txt w="70%" />
          </div>
        </Sk>
      ))}
    </>
  );
}

export const FinanceTilesSkeleton = () => (
  <>
    <SkTile meter />
    <SkTile />
    <SkTile meter />
    <SkTile />
  </>
);

/** Formulario de «Tus datos» en Cuenta. */
export function ProfileSkeleton() {
  return (
    <>
      <h2>Tus datos</h2>
      <Sk className="card stack-sm">
        {range(2).map((i) => (
          <div key={i} className="field">
            <Txt w="8ch" />
            <Box h={50} r={14} />
          </div>
        ))}
        <Box h={46} r={999} />
      </Sk>
    </>
  );
}

/** Interruptores con título y explicación. */
export function SwitchesSkeleton({ n = 2 }: { n?: number }) {
  return (
    <Sk className="card">
      {range(n).map((i) => (
        <div key={i} className="switch-row">
          <span className="grow">
            <strong>
              <Txt w="16ch" />
            </strong>
            <span className="small block-text">
              <Txt w="95%" />
            </span>
            <span className="small block-text">
              <Txt w="50%" />
            </span>
          </span>
          <Box w={46} h={28} r={99} />
        </div>
      ))}
    </Sk>
  );
}

/** Noche completa en Sueño. */
export function SleepSkeleton() {
  return (
    <>
      <Sk className="card ink sl-hero">
        <Box w={124} h={124} r="50%" />
        <div className="sl-hero-body grow">
          <Box w={72} h={24} r={99} />
          <div className="sl-dur">
            <Txt w="5ch" />
          </div>
          <p className="sl-sub">
            <Txt w="16ch" />
          </p>
          <p className="sl-sub">
            <Txt w="12ch" />
          </p>
        </div>
      </Sk>
      <Sk className="card stack-sm">
        <h2>
          <Txt w="6ch" />
        </h2>
        <Box h={12} r={99} />
        <ul className="sl-phases">
          {range(4).map((i) => (
            <li key={i}>
              <div className="row between">
                <Txt w="8ch" />
                <Txt w="9ch" />
              </div>
              <Box h={8} r={99} />
            </li>
          ))}
        </ul>
      </Sk>
      <div className="sl-grid">
        {range(6).map((i) => (
          <Sk key={i} className="card sl-metric">
            <span className="sl-m-head">
              <Txt w="9ch" />
            </span>
            <b>
              <Txt w="4ch" />
            </b>
            <small>
              <Txt w="80%" />
            </small>
          </Sk>
        ))}
      </div>
    </>
  );
}

export const HealthPageSkeleton = () => (
  <section className="stack" aria-busy="true">
    <Sk className="sk-plain">
      <p>
        <Txt w="85%" />
      </p>
    </Sk>
    <SkKpis n={6} />
    <SkChart height={220} />
    <SkChart height={180} />
  </section>
);

/** Ejercicios del plan o de la sesión: cabecera y filas. */
function ExerciseSkeleton({ rows, h }: { rows: number; h: number }) {
  return (
    <Sk className="card plan-ex">
      <div className="row">
        <Box w={30} h={30} r={10} />
        <p className="ex-name grow">
          <Txt w="65%" />
        </p>
      </div>
      <div className="plan-rows">
        {range(rows).map((i) => (
          <Box key={i} h={h} r={14} />
        ))}
      </div>
    </Sk>
  );
}

/** Pantallas de Entreno mientras se abren los datos del dispositivo. */
export function TrainingSkeleton({ path }: { path: string }) {
  const at = (p: string) => path.startsWith(`/entreno/${p}`);
  let body: ReactNode;
  if (at('sesion'))
    body = (
      <>
        <Box h={40} r={999} />
        {range(3).map((i) => (
          <ExerciseSkeleton key={i} rows={3} h={44} />
        ))}
      </>
    );
  else if (at('plan'))
    body = (
      <>
        <Sk className="sk-plain">
          <div className="row" style={{ gap: 8 }}>
            {range(4).map((i) => (
              <Box key={i} w="25%" h={70} r={18} style={{ flexShrink: 1 }} />
            ))}
          </div>
        </Sk>
        <Sk className="card accent plan-hero">
          <p className="eyebrow">
            <Txt w="18ch" />
          </p>
          <div className="plan-hero-title is-day">
            <Txt w="60%" />
          </div>
          <Box h={58} r={14} />
          <Box h={8} r={99} />
        </Sk>
        {range(2).map((i) => (
          <ExerciseSkeleton key={i} rows={4} h={58} />
        ))}
      </>
    );
  else if (at('suplementos'))
    body = (
      <>
        <Sk className="card stack-sm">
          <h2>
            <Txt w="6ch" />
          </h2>
          {range(3).map((i) => (
            <Box key={i} h={64} r={18} />
          ))}
        </Sk>
        <SkCard lines={3} />
      </>
    );
  else if (at('excel') || at('crear') || at('ajustes') || at('recordatorio'))
    body = (
      <>
        <SkCard lines={3} />
        <SkCard lines={4} button />
      </>
    );
  else
    body = (
      <>
        <HeroSkeleton />
        <Sk className="card stack-sm">
          <h2>
            <Txt w="10ch" />
          </h2>
          <Box h={76} r={12} />
          <Box h={52} r={12} />
        </Sk>
        <SkCard lines={4} />
      </>
    );
  return (
    <section className="stack" aria-busy="true">
      <SkHead back />
      {body}
    </section>
  );
}

// ───────────────────────── Pantalla entera ─────────────────────────

export function PageSkeleton({ path }: { path: string }) {
  const layout = useLayout();
  const routine = hasBlock(layout, 'fitness', 'rutina');
  const supps = hasBlock(layout, 'fitness', 'suplementos');
  const health = hasBlock(layout, 'fitness', 'salud');

  const finance = activeSections(layout).some((s) => s.id === 'finanzas');

  if (path === '/inicio')
    return (
      <section className="stack fitness overview">
        <SkHead />
        {(routine || health || finance) && <DaySkeleton routine={routine} metrics={(health ? 2 : 0) + (finance ? 1 : 0)} />}
        {health && <HealthSkeleton />}
        <div className="bento ov-tiles">
          <SkTile meter />
          <SkTile meter />
        </div>
      </section>
    );
  if (path === '/objetivos')
    return (
      <section className="stack">
        <SkHead />
        <div className="bento">
          <GoalsSkeleton />
        </div>
      </section>
    );
  if (path === '/finanzas')
    return (
      <section className="stack">
        <SkHead />
        <Sk className="actions">
          {[142, 148, 130].map((w) => (
            <Box key={w} w={w} h={46} r={999} />
          ))}
        </Sk>
        <div className="bento">
          <SkFigure />
          <FinanceTilesSkeleton />
        </div>
      </section>
    );
  if (path === '/fitness')
    return (
      <section className="stack fitness">
        <SkHead />
        {routine && <HeroSkeleton />}
        <SkCard lines={1} button />
        {supps && <SupplementsSkeleton />}
        {health && <WellnessSkeleton />}
        <MenuSkeleton n={(routine ? 4 : 0) + (supps ? 1 : 0) + (health ? 1 : 0)} />
      </section>
    );
  if (path === '/cuenta')
    return (
      <section className="training settings">
        <Sk className="sk-plain">
          <p className="eyebrow">
            <Txt w="8ch" />
          </p>
        </Sk>
        <Sk className="profile-card card">
          <Box w={96} h={96} r="50%" />
          <span className="grow">
            <h1>
              <Txt w="8ch" />
            </h1>
            <p className="small">
              <Txt w="80%" />
            </p>
          </span>
        </Sk>
        <ProfileSkeleton />
      </section>
    );
  if (path.startsWith('/entreno')) return <TrainingSkeleton path={path} />;
  if (path === '/fitness/sueno')
    return (
      <section className="stack sleep">
        <SkHead back />
        <SleepSkeleton />
      </section>
    );
  if (path === '/fitness/salud')
    return (
      <section className="stack training">
        <SkHead back />
        <HealthPageSkeleton />
      </section>
    );
  return (
    <section className="stack">
      <SkHead back />
      {path === '/finanzas/movimientos' ? (
        <div className="card">
          <SkRows n={8} icon />
        </div>
      ) : (
        <>
          <SkCard lines={3} />
          <SkCard lines={5} />
        </>
      )}
    </section>
  );
}
