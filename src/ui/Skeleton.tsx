import { useState, type CSSProperties, type ReactNode } from 'react';
import './skeleton.css';

/**
 * Piezas para dibujar la forma de una pantalla mientras carga. Se montan dentro de las mismas clases que el
 * contenido real (.tile-value, .eyebrow…): así ocupan lo mismo y nada salta cuando llegan los datos.
 */

/** Igual que la animación sk-shine de skeleton.css. */
const SHINE_MS = 1800;

/** Hueco de un texto. No cambia el alto de su línea; el ancho va en `ch`, `%`… */
export function Txt({ w = '10ch' }: { w?: string }) {
  return (
    <span className="sk-txt" style={{ width: w }} aria-hidden="true">
      <span className="sk" />
    </span>
  );
}

/** Bloque de tamaño fijo: iconos, botones, gráficas. */
export function Box({ w = '100%', h, r, style }: { w?: number | string; h: number | string; r?: number | string; style?: CSSProperties }) {
  return <span className="sk sk-box" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />;
}

/** Contenedor con el brillo que recorre sus huecos. Un solo elemento animado por tarjeta, y solo con transform. */
export function Sk({ className = 'card', children }: { className?: string; children: ReactNode }) {
  // Mismo compás para todas las tarjetas, también si una sustituye a otra (de abrir la app a la pantalla real).
  const [phase] = useState(() => -(performance.now() % SHINE_MS));
  return (
    <div className={`sk-host ${className}`} style={{ '--sk-phase': `${phase}ms` } as CSSProperties} aria-hidden="true">
      {children}
    </div>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Anchos distintos para que una lista no parezca una tabla. */
const WIDTHS = ['62%', '48%', '70%', '54%', '66%', '44%'];
const width = (i: number) => WIDTHS[i % WIDTHS.length]!;

/** Líneas de texto dentro de una tarjeta que ya se ve. */
export function SkLines({ n = 2 }: { n?: number }) {
  return (
    <Sk className="sk-lines">
      {range(n).map((i) => (
        <p key={i} className="small">
          <Txt w={i === n - 1 && n > 1 ? '55%' : '92%'} />
        </p>
      ))}
    </Sk>
  );
}

/** Lista con dos líneas por fila y, si se pide, icono e importe. */
export function SkRows({ n = 5, icon = false, end = true, className = 'list' }: { n?: number; icon?: boolean; end?: boolean; className?: string }) {
  return (
    <Sk className="sk-plain">
      <ul className={className}>
        {range(n).map((i) => (
          <li key={i} className="tx-row">
            {icon && <Box w={38} h={38} r={12} />}
            <span className="grow">
              <strong>
                <Txt w={width(i)} />
              </strong>
              <small>
                <Txt w="12ch" />
              </small>
            </span>
            {end && <Txt w="7ch" />}
          </li>
        ))}
      </ul>
    </Sk>
  );
}

/** Celda del bento (Tile). */
export function SkTile({ meter = false }: { meter?: boolean }) {
  return (
    <Sk className="card box">
      <div className="tile-head">
        <Txt w="8ch" />
        <Box w={30} h={30} r={10} />
      </div>
      <div className="tile-value">
        <Txt w="5ch" />
      </div>
      {meter && <Box h={8} r={99} />}
      <div className="tile-sub">
        <Txt w="11ch" />
      </div>
    </Sk>
  );
}

/** Tarjeta protagonista de Objetivos y Finanzas. */
export function SkFigure({ foot = 1 }: { foot?: number }) {
  return (
    <Sk className="card ink box span-2 wide stack-sm">
      <div className="tile-head">
        <Txt w="16ch" />
        <Box w={30} h={30} r={10} />
      </div>
      <div className="hero-figure">
        <Txt w="4ch" />
      </div>
      <Box h={8} r={99} />
      {range(foot).map((i) => (
        <p key={i} className="tile-sub">
          <Txt w={width(i)} />
        </p>
      ))}
    </Sk>
  );
}

export function SkChart({ height, title = true, legend = false, className = '' }: { height: number; title?: boolean; legend?: boolean; className?: string }) {
  return (
    <Sk className={`card chart ${className}`}>
      {title && (
        <h2 className="chart-title">
          <Txt w="14ch" />
        </h2>
      )}
      {legend && (
        <div className="chart-legend">
          <Txt w="8ch" />
          <Txt w="10ch" />
        </div>
      )}
      <div className="sk-chart" style={{ height }}>
        {[38, 52, 46, 64, 58, 76, 70, 88].map((h, i) => (
          <Box key={i} h={`${h}%`} r="6px 6px 0 0" />
        ))}
      </div>
    </Sk>
  );
}

export function SkKpis({ n }: { n: number }) {
  return (
    <div className="kpis">
      {range(n).map((i) => (
        <Sk key={i} className="card kpi">
          <span className="muted">
            <Txt w="9ch" />
          </span>
          <strong>
            <Txt w="6ch" />
          </strong>
        </Sk>
      ))}
    </div>
  );
}

/** Cabecera de pestaña o de pantalla interior, con el botón de volver. */
export function SkHead({ back = false }: { back?: boolean }) {
  const titles = (
    <>
      <p className="eyebrow">
        <Txt w="18ch" />
      </p>
      <h1>
        <Txt w="7ch" />
      </h1>
    </>
  );
  return back ? (
    <Sk className="subhead">
      <Box w={44} h={44} r="50%" />
      <div className="subhead-titles">{titles}</div>
    </Sk>
  ) : (
    <Sk className="page-head">
      <div>{titles}</div>
    </Sk>
  );
}

/** Tarjeta genérica: título y líneas. */
export function SkCard({ lines = 2, button = false }: { lines?: number; button?: boolean }) {
  return (
    <Sk className="card stack-sm">
      <h2>
        <Txt w="14ch" />
      </h2>
      {range(lines).map((i) => (
        <p key={i} className="small">
          <Txt w={i === lines - 1 ? '60%' : '94%'} />
        </p>
      ))}
      {button && <Box h={46} r={999} />}
    </Sk>
  );
}
