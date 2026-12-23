import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useDragToClose } from '../lib/dragToClose';

export type FlowStep = {
  /** Título grande del paso (también nombra el diálogo para lectores de pantalla). */
  title: string;
  hint?: string;
  content: ReactNode;
  /** Si es false, “Siguiente” queda deshabilitado. */
  valid?: boolean;
  /** Texto del botón principal en este paso (por defecto “Siguiente” o, en el último, `finishLabel`). */
  next?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  /** Rótulo pequeño sobre el título (“Nuevo movimiento”). */
  label: string;
  steps: FlowStep[];
  finishLabel?: string;
  busy?: boolean;
  error?: string | null;
  onFinish: () => void | Promise<void>;
};

/**
 * Flujo por pasos a pantalla completa sobre <dialog> nativo (foco atrapado, Escape y fondo inerte).
 * En móvil ocupa toda la pantalla; en escritorio es una tarjeta centrada. Se cierra deslizando hacia abajo.
 */
export function Flow({ open, onClose, label, steps, finishLabel = 'Guardar', busy, error, onFinish }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  useDragToClose(ref);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setI(0);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const step = steps[Math.min(i, steps.length - 1)]!;
  const last = i >= steps.length - 1;
  const canNext = step.valid !== false && !busy;

  function next() {
    if (!canNext) return;
    if (last) void onFinish();
    else setI(i + 1);
  }

  return (
    <dialog ref={ref} className="flow" aria-label={`${label}: ${step.title}`} onClose={onClose}>
      {open && (
        <form
          method="dialog"
          className="stack"
          style={{ display: 'contents' }}
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <header className="flow-head" data-grab>
            <span className="grabber" aria-hidden="true" />
            <div className="row between">
              <span className="eyebrow">
                {label} · {i + 1}/{steps.length}
              </span>
              <button type="button" className="icon ghost" aria-label="Cerrar" onClick={onClose}>
                <X size={22} />
              </button>
            </div>
            <div className="flow-progress" aria-hidden="true">
              {steps.map((_, k) => (
                <span key={k} className={k <= i ? 'on' : ''} />
              ))}
            </div>
          </header>
          <div className="flow-body">
            <div key={i} className="flow-step">
              <div className="stack-sm">
                <h2>{step.title}</h2>
                {step.hint && <p className="muted">{step.hint}</p>}
              </div>
              {step.content}
              {error && last && (
                <p role="alert" className="error small">
                  {error}
                </p>
              )}
            </div>
          </div>
          <footer className="flow-foot">
            {i > 0 && (
              <button type="button" className="icon" aria-label="Atrás" onClick={() => setI(i - 1)}>
                <ArrowLeft size={20} />
              </button>
            )}
            <button type="submit" className={last ? 'primary' : 'dark'} disabled={!canNext}>
              {busy ? 'Guardando…' : (step.next ?? (last ? finishLabel : 'Siguiente'))}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  );
}

/** Opción grande pulsable dentro de un paso. */
export function Choice({ selected, onSelect, icon, title, sub }: { selected: boolean; onSelect: () => void; icon: ReactNode; title: string; sub?: string }) {
  return (
    <button type="button" className="choice" aria-pressed={selected} onClick={onSelect}>
      <span className="tile-icon">{icon}</span>
      <span>
        {title}
        {sub && (
          <>
            <br />
            <small>{sub}</small>
          </>
        )}
      </span>
    </button>
  );
}

/** Importe grande centrado (teclado decimal en móvil). */
export function AmountInput({ value, onChange, unit = '€', label }: { value: string; onChange: (v: string) => void; unit?: string; label: string }) {
  return (
    <label className="amount-input">
      <span className="sr-only">{label}</span>
      <input inputMode="decimal" autoFocus placeholder="0" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,-]/g, ''))} />
      <span aria-hidden="true">{unit}</span>
    </label>
  );
}

export function Summary({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <ul className="summary-list">
      {rows.map(([k, v]) => (
        <li key={k}>
          <span>{k}</span>
          <span>{v}</span>
        </li>
      ))}
    </ul>
  );
}
