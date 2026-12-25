import type { ReactNode } from 'react';
import { Link, type LinkProps } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type TileProps = {
  icon?: ReactNode;
  label: string;
  value?: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
  className?: string;
  tone?: 'ink' | 'accent';
};

function Inner({ icon, label, value, sub, children, cta }: TileProps & { cta?: boolean }) {
  return (
    <>
      <div className="tile-head">
        <span>{label}</span>
        {icon && <span className="tile-icon">{icon}</span>}
      </div>
      {value != null && <div className="tile-value">{value}</div>}
      {children}
      {sub && <div className="tile-sub">{sub}</div>}
      {cta && !icon && <ChevronRight className="tile-cta" size={18} />}
    </>
  );
}

const cls = (p: TileProps) => ['card box', p.tone ?? '', p.className ?? ''].join(' ').trim();

/** Celda del bento: etiqueta, icono, cifra protagonista y subtítulo. */
export function Tile(props: TileProps) {
  return (
    <section className={cls(props)} aria-label={props.label}>
      <Inner {...props} />
    </section>
  );
}

/** Igual que Tile pero navegable. */
export function LinkTile(props: TileProps & { link: LinkProps }) {
  return (
    <Link {...props.link} className={cls(props)}>
      <Inner {...props} cta />
    </Link>
  );
}

/** Igual que Tile pero abre un flujo. */
export function ButtonTile(props: TileProps & { onClick: () => void }) {
  return (
    <button type="button" onClick={props.onClick} className={cls(props)}>
      <Inner {...props} cta />
    </button>
  );
}

export function PageHead({ eyebrow, title, children }: { eyebrow?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function BackTo({ to, label }: { to: '/fitness' | '/finanzas' | '/objetivos' | '/cuenta'; label: string }) {
  return (
    <Link to={to} className="button small ghost back-link">
      <ChevronLeft size={18} /> {label}
    </Link>
  );
}

/**
 * Cabecera de las pantallas interiores (sin menú superior): volver, contexto y título.
 * El botón de volver es un círculo de 44 px (objetivo táctil mínimo de Apple).
 */
export function SubHeader({ back, backLabel, eyebrow, title, children }: { back: LinkProps; backLabel: string; eyebrow?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="subhead">
      <Link {...back} className="back-btn" aria-label={`Volver a ${backLabel}`}>
        <ChevronLeft size={22} strokeWidth={2.2} />
      </Link>
      <div className="subhead-titles">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {children && <div className="subhead-actions">{children}</div>}
    </header>
  );
}
