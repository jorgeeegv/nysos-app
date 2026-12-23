import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Sheet } from '../training/ui';
import { LEVEL_TEXT, type Level, type Readiness, type Signal } from './readiness';
import './readiness.css';

export type ExerciseChange = { row: number; name: string; from: string; to: string };

/** Franja con la recomendación de hoy; al tocarla se abre el porqué. */
export function ReadinessStrip({ level, applied, onOpen }: { level: Level; applied: boolean; onOpen: () => void }) {
  const t = LEVEL_TEXT[level];
  return (
    <button type="button" className={`rd-strip is-${level}`} onClick={onOpen}>
      <i aria-hidden="true" />
      <span className="grow">
        <strong>{t.title}</strong>
        <small>{applied ? `Aplicado · ${t.short}` : t.short}</small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  );
}

const SOURCES = [
  { label: 'Dormir poco y rendimiento (Craven, 2022)', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9584849/' },
  { label: 'Sueño y fuerza (Knowles, 2018)', href: 'https://pubmed.ncbi.nlm.nih.gov/29422383/' },
  { label: 'RPE y carga (Helms, 2018)', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5877330' },
];

export function ReadinessSheet({ open, onClose, readiness, changes, children }: { open: boolean; onClose: () => void; readiness: Readiness; changes: ExerciseChange[]; children: ReactNode }) {
  const t = LEVEL_TEXT[readiness.level];
  return (
    <Sheet open={open} onClose={onClose} title={t.title}>
      <div className="rd-sheet">
        <p>{t.detail}</p>
        {changes.length > 0 && (
          <ul className="rd-changes" aria-label="Cambios por ejercicio">
            {changes.map((c) => (
              <li key={c.row}>
                <strong>{c.name}</strong>
                <span className="num">
                  <s>
                    <span className="sr-only">Antes: </span>
                    {c.from}
                  </s>
                  <b>
                    <span className="sr-only">Hoy: </span>
                    {c.to}
                  </b>
                </span>
              </li>
            ))}
          </ul>
        )}
        <SignalList title="Esta noche" items={readiness.signals.filter((s) => s.when === 'noche')} />
        <SignalList title="Hoy" items={readiness.signals.filter((s) => s.when === 'dia')} />
        <p className="muted small">Es orientativo: si te encuentras mejor o peor, manda lo que notes al calentar. Con dolor o enfermedad, consulta a un profesional.</p>
        <details className="small">
          <summary>En qué se basa</summary>
          <p className="muted">Body Battery y las puntuaciones de Garmin no tienen validación independiente, por eso una señal floja aislada no cambia el entreno: hace falta una clara o varias a la vez.</p>
          <ul>
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noreferrer">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </details>
        <div className="sheet-actions">{children}</div>
      </div>
    </Sheet>
  );
}

function SignalList({ title, items }: { title: string; items: Signal[] }) {
  if (!items.length) return null;
  return (
    <section>
      <p className="eyebrow">{title}</p>
      <ul className="rd-signals">
        {items.map((s) => (
          <li key={s.key} className={`p${s.points}`}>
            <i aria-hidden="true" />
            <span className="grow">
              {s.label}
              <small>{s.note}</small>
            </span>
            <b className="num">{s.value}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
