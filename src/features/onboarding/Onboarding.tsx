import { useState } from 'react';
import { Check, Clock, FileSpreadsheet, ListPlus } from 'lucide-react';
import { TEMPLATE, activeSections, hasBlock, homePath, toggleSection, type Layout } from '../../lib/layout';
import { SECTION_INFO } from '../layout/sections';
import { useSaveLayout } from '../layout/useLayoutSync';
import './onboarding.css';

export type FirstStop = ReturnType<typeof homePath> | '/entreno' | '/entreno/crear';

/** Primer uso: elegir secciones partiendo de la plantilla y, si hay Fitness, cómo empezar la rutina. */
export function Onboarding({ onDone }: { onDone: (to: FirstStop) => void }) {
  const [layout, setLayout] = useState<Layout>(TEMPLATE);
  const [step, setStep] = useState<'sections' | 'routine'>('sections');
  const save = useSaveLayout();
  const active = activeSections(layout);
  const withRoutine = hasBlock(layout, 'fitness', 'rutina');

  // Con la promesa y no con onSuccess de mutate: al guardar, esta pantalla se desmonta y ese callback no llega a ejecutarse.
  const finish = (l: Layout, to: FirstStop) =>
    void save.mutateAsync(l).then(
      () => onDone(to),
      () => undefined, // el error se muestra abajo
    );

  return (
    <main className="onboarding" aria-labelledby="ob-title" aria-busy={save.isPending}>
      {step === 'sections' ? (
        <>
          <header className="stack-sm">
            <p className="eyebrow">Primeros pasos</p>
            <h1 id="ob-title">¿Qué quieres llevar aquí?</h1>
            <p className="muted">Quita lo que no necesites. Podrás cambiarlo en Cuenta cuando quieras.</p>
          </header>
          <div className="ob-options">
            {layout.sections.map((s) => {
              const { label, text, icon: Icon } = SECTION_INFO[s.id];
              return (
                <button key={s.id} type="button" className="ob-option" aria-pressed={s.enabled} onClick={() => setLayout(toggleSection(layout, s.id, !s.enabled))}>
                  <span className="tile-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <span className="grow">
                    <strong>{label}</strong>
                    <small>{text}</small>
                  </span>
                  <span className="ob-check" aria-hidden="true">
                    {s.enabled && <Check size={16} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          {active.filter((s) => s.id !== 'inicio').length === 1 && <p className="muted small">Deja al menos una sección además de Inicio.</p>}
        </>
      ) : (
        <>
          <header className="stack-sm">
            <p className="eyebrow">Fitness</p>
            <h1 id="ob-title">¿Cómo empiezas tu rutina?</h1>
            <p className="muted">Tus entrenos se guardan solo en este dispositivo.</p>
          </header>
          <div className="ob-options">
            <button type="button" className="ob-option" disabled={save.isPending} onClick={() => finish(layout, '/entreno/crear')}>
              <span className="tile-icon" aria-hidden="true">
                <ListPlus size={20} />
              </span>
              <span className="grow">
                <strong>Crearla aquí</strong>
                <small>Días, ejercicios, series y repeticiones.</small>
              </span>
            </button>
            <button type="button" className="ob-option" disabled={save.isPending} onClick={() => finish(layout, '/entreno')}>
              <span className="tile-icon" aria-hidden="true">
                <FileSpreadsheet size={20} />
              </span>
              <span className="grow">
                <strong>Importar un Excel</strong>
                <small>Si tu entrenador te manda la rutina en .xlsx.</small>
              </span>
            </button>
            <button type="button" className="ob-option" disabled={save.isPending} onClick={() => finish(layout, homePath(layout))}>
              <span className="tile-icon" aria-hidden="true">
                <Clock size={20} />
              </span>
              <span className="grow">
                <strong>Más tarde</strong>
                <small>Entra y échale un vistazo.</small>
              </span>
            </button>
          </div>
        </>
      )}
      {save.isError && (
        <p role="alert" className="error small">
          {save.error.message}
        </p>
      )}
      <footer className="ob-foot">
        {step === 'sections' ? (
          <button type="button" className="primary" disabled={save.isPending} onClick={() => (withRoutine ? setStep('routine') : finish(layout, homePath(layout)))}>
            {save.isPending ? 'Guardando…' : 'Continuar'}
          </button>
        ) : (
          <button type="button" className="ghost" disabled={save.isPending} onClick={() => setStep('sections')}>
            Atrás
          </button>
        )}
      </footer>
    </main>
  );
}
