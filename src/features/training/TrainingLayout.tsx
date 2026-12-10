import { createContext, useContext, useMemo, useState } from 'react';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { activeBlock, useTrainingStore, type TrainingData } from './store';
import { importBlock, readExcel, viewOf, type BlockView } from './model';
import { localIso, mondayOf, fmtDate } from './dates';
import { toast } from './ui';
import type { Plan } from './excel/plan';
import { splitWeeks } from './excel/notation';

type Ctx = { data: TrainingData; view: BlockView | null; viewError: string | null };
const TrainingCtx = createContext<Ctx | null>(null);

export function useTraining(): Ctx {
  const ctx = useContext(TrainingCtx);
  if (!ctx) throw new Error('useTraining fuera de TrainingLayout');
  return ctx;
}

/** Igual que useTraining pero exige un bloque cargado (las rutas que lo usan solo se pintan si existe). */
export function useBlockView(): Ctx & { view: BlockView } {
  const ctx = useTraining();
  if (!ctx.view) throw new Error('Sin bloque');
  return ctx as Ctx & { view: BlockView };
}

const TABS = [
  { to: '/entreno', label: 'Semana', exact: true },
  { to: '/entreno/plan', label: 'Plan' },
  { to: '/entreno/excel', label: 'Excel' },
  { to: '/entreno/ajustes', label: 'Ajustes' },
] as const;

export function TrainingLayout() {
  const store = useTrainingStore();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const inSession = path.startsWith('/entreno/sesion');
  const needsBlock = !path.startsWith('/entreno/ajustes');

  const data = store.status === 'ready' ? store.data : null;
  const block = data ? activeBlock(data) : null;
  const { view, viewError } = useMemo(() => {
    if (!block) return { view: null, viewError: null };
    try {
      return { view: viewOf(block), viewError: null };
    } catch (e) {
      return { view: null, viewError: e instanceof Error ? e.message : 'No se ha podido leer el Excel guardado' };
    }
  }, [block]);

  let body;
  if (store.status === 'loading') body = <div className="stack" aria-busy="true" />;
  else if (store.status === 'error') body = <p className="error">{store.message}</p>;
  else if (needsBlock && !view) body = viewError ? <p className="error">No se ha podido abrir el Excel guardado: {viewError}</p> : <ImportCard />;
  else body = <Outlet />;

  return (
    <TrainingCtx.Provider value={data ? { data, view, viewError } : null}>
      <div className="training">
        {!inSession && (
          <nav className="subnav" aria-label="Entreno">
            <Link to="/fitness" className="subnav-back" aria-label="Volver a Fitness">
              <ChevronLeft size={18} /> Fitness
            </Link>
            {TABS.map((t) => (
              <Link key={t.to} to={t.to} activeOptions={{ exact: 'exact' in t }}>
                {t.label}
              </Link>
            ))}
          </nav>
        )}
        {body}
      </div>
    </TrainingCtx.Provider>
  );
}

/** Importar el Excel del entrenador: vista previa de lo detectado y fecha de inicio. */
export function ImportCard({ onDone }: { onDone?: () => void }) {
  const store = useTrainingStore();
  const previous = store.status === 'ready' ? activeBlock(store.data) : null;
  const [picked, setPicked] = useState<{ name: string; bytes: Uint8Array; plan: Plan; logged: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [start, setStart] = useState(() => mondayOf(localIso()));

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPicked(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { model, plan } = readExcel(bytes);
      const logged = plan.days.flatMap((d) =>
        plan.weekNumbers.flatMap((_, w) =>
          d.exercises.some((e) => splitWeeks(String(model.cells.get(e.logRef)?.value ?? ''), plan.weekNumbers)[w]) ? [`${d.label} (S${w + 1})`] : [],
        ),
      );
      setPicked({ name: file.name, bytes, plan, logged });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido leer el archivo');
    }
  }

  function create() {
    if (!picked) return;
    importBlock(picked.name, picked.bytes, start, previous);
    toast('Bloque importado');
    onDone?.();
  }

  return (
    <section className="stack">
      {!onDone && (
        <header>
          <p className="eyebrow">Entreno</p>
          <h1>Importa tu rutina</h1>
          <p className="muted">
            Elige el Excel que te manda tu entrenador. Lo que registres se escribe en su columna <b>“Pesos - Repeticiones - @”</b> con su mismo formato, listo
            para exportarlo y devolvérselo. Todo se guarda solo en este dispositivo.
          </p>
        </header>
      )}
      <label className="picker">
        <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void onFile(e.target.files?.[0])} />
        <strong>{picked ? 'Elegir otro Excel' : 'Elegir Excel'}</strong>
        <span className="muted">{picked ? picked.name : 'Archivo .xlsx desde Archivos, Drive o WhatsApp'}</span>
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {picked && (
        <>
          <div className="card stack-sm">
            <p className="eyebrow">{picked.plan.athlete || picked.plan.title}</p>
            <h2>{picked.plan.weeksLabel}</h2>
            <ul className="list compact">
              {picked.plan.days.map((d) => (
                <li key={d.index} className="row between">
                  <span>
                    {d.label}
                    {d.subtitle && <span className="muted"> · {d.subtitle}</span>}
                  </span>
                  <span className="muted">{d.exercises.length} ejercicios</span>
                </li>
              ))}
            </ul>
            {picked.logged.length > 0 && <p className="muted small">Ya trae registrado: {picked.logged.join(', ')}.</p>}
          </div>
          <label className="field">
            La primera semana ({`semana ${picked.plan.weekNumbers[0]}`}) empieza
            <input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </label>
          <p className="muted small">
            Desde el {fmtDate(start, { weekday: 'long', day: 'numeric', month: 'long' })}. Qué día toca cada entreno se cambia luego en Ajustes.
          </p>
          <button type="button" className="primary" onClick={create}>
            Crear bloque
          </button>
        </>
      )}
    </section>
  );
}
