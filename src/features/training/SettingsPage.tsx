import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { hasBlock, useLayout } from '../../lib/layout';
import { SubHeader } from '../../ui/Tile';
import { ImportCard, useTraining } from './TrainingLayout';
import { dayTitle, ownSubtitle, subtitleOf, viewOf } from './model';
import { update, updateBlock, type StoredBlock } from './store';
import { WEEKDAYS, addDaysIso, fmtDate } from './dates';
import { toast, useConfirm } from './ui';

export function SettingsPage() {
  const { data, view } = useTraining();
  const withSupplements = hasBlock(useLayout(), 'fitness', 'suplementos');
  const confirm = useConfirm();
  const [importing, setImporting] = useState(false);

  async function removeBlock(b: StoredBlock) {
    const ok = await confirm.ask(
      'Eliminar bloque',
      `Se borra "${b.fileName}" y todo lo registrado en él de este dispositivo. No se puede deshacer: exporta antes el Excel si lo necesitas.`,
      'Eliminar',
    );
    if (!ok) return;
    update((d) => {
      const blocks = d.blocks.filter((x) => x.id !== b.id);
      return { ...d, blocks, activeId: d.activeId === b.id ? (blocks.at(-1)?.id ?? null) : d.activeId };
    });
    toast('Bloque eliminado');
  }

  return (
    <section className="stack">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow={view?.plan.athlete || 'Entreno'} title="Ajustes" />

      {view && (
        <>
          <h2>Bloque actual · {view.plan.weeksLabel}</h2>
          <div className="card stack-sm">
            <label className="field">
              Inicio de S1
              <input
                type="date"
                value={view.block.startDate}
                onChange={(e) => e.target.value && updateBlock(view.block.id, (b) => ({ ...b, startDate: e.target.value }))}
              />
            </label>
            <p className="muted small">
              S1 es la semana {view.plan.weekNumbers[0]} del plan
              {view.plan.weekNumbers.length > 1 && `; S2 (semana ${view.plan.weekNumbers[1]}) empieza el ${fmtDate(addDaysIso(view.block.startDate, 7), { day: 'numeric', month: 'long' })}`}.
            </p>
          </div>

          <h2>Qué se entrena cada día</h2>
          <div className="card stack-sm">
            {view.plan.days.map((d) => (
              <label key={d.index} className="row field-row">
                <span className="day-label">{d.label}</span>
                <input
                  className="grow"
                  value={ownSubtitle(view.block, d)}
                  placeholder={subtitleOf(view.block, d) || 'Grupo muscular'}
                  onChange={(e) => updateBlock(view.block.id, (b) => ({ ...b, subtitles: { ...b.subtitles, [d.index]: e.target.value } }))}
                />
              </label>
            ))}
            <p className="muted small">Si el Excel lo trae en la celda del día (“DÍA 1 - Espalda, bíceps”), se coge de ahí. Si no, se deduce de los ejercicios.</p>
          </div>

          <h2>Qué toca cada día de la semana</h2>
          <div className="card stack-sm">
            {WEEKDAYS.map((name, wd) => (
              <label key={wd} className="row between field-row">
                <span>{name}</span>
                <select
                  value={view.block.schedule[wd] ?? ''}
                  onChange={(e) =>
                    updateBlock(view.block.id, (b) => {
                      const v = e.target.value === '' ? null : Number(e.target.value);
                      // Cada día del plan va en un único día de la semana.
                      const schedule = b.schedule.map((x, i) => (i === wd ? v : v != null && x === v ? null : x));
                      return { ...b, schedule };
                    })
                  }
                >
                  <option value="">Descanso</option>
                  {view.plan.days.map((d) => (
                    <option key={d.index} value={d.index}>
                      {dayTitle(view.block, d)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      )}

      {withSupplements && (
        <Link to="/entreno/suplementos" className="card row between plain">
          <span>
            <strong>Suplementos</strong>
            <small className="muted block-text">{data.supplements.length} en tu lista · añadir, quitar y dosis</small>
          </span>
          <ChevronRight size={18} className="muted" aria-hidden="true" />
        </Link>
      )}

      <div className="row between">
        <h2>Bloques</h2>
        <span className="muted small">{data.blocks.length}</span>
      </div>
      <ul className="card list">
        {[...data.blocks].reverse().map((b) => {
          let label = b.fileName;
          try {
            label = `${viewOf(b).plan.weeksLabel} · ${b.fileName}`;
          } catch {
            /* Excel dañado: se muestra el nombre del archivo */
          }
          const inUse = b.id === (view?.block.id ?? null);
          return (
            <li key={b.id} className="row between">
              <span className="break">
                <strong>{label}</strong>
                <small className="muted">
                  Importado el {fmtDate(b.importedAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}
                  {inUse && ' · en uso'}
                </small>
              </span>
              <span className="row">
                {!inUse && (
                  <button type="button" className="small" onClick={() => update((d) => ({ ...d, activeId: b.id }))}>
                    Usar
                  </button>
                )}
                <button type="button" className="small danger-text" onClick={() => void removeBlock(b)}>
                  Eliminar
                </button>
              </span>
            </li>
          );
        })}
        {!data.blocks.length && <li className="muted">Sin bloques todavía.</li>}
      </ul>
      {importing ? (
        <ImportCard onDone={() => setImporting(false)} />
      ) : (
        <div className="row wrap">
          <Link to="/entreno/crear" className="button grow">
            Crear rutina
          </Link>
          <button type="button" className="grow" onClick={() => setImporting(true)}>
            Importar Excel
          </button>
        </div>
      )}

      <p className="card muted small">
        <b>Tus entrenos se quedan en este dispositivo.</b> El Excel y lo registrado se guardan en el navegador, no en el servidor. Instala la app en la pantalla de
        inicio para que Safari no borre los datos y exporta el Excel para tener copia.
      </p>
      {confirm.node}
    </section>
  );
}
