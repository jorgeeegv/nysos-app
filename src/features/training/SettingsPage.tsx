import { useState } from 'react';
import { ImportCard, useTraining } from './TrainingLayout';
import { dayTitle, subtitleOf, viewOf } from './model';
import { update, updateBlock, type StoredBlock } from './store';
import { WEEKDAYS, addDaysIso, fmtDate } from './dates';
import { toast, useConfirm } from './ui';

export function SettingsPage() {
  const { data, view } = useTraining();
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
      <header>
        <p className="eyebrow">{view?.plan.athlete || 'Entreno'}</p>
        <h1>Ajustes</h1>
      </header>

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
              S1 es la semana {view.plan.weekNumbers[0]} del entrenador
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
                  value={subtitleOf(view.block, d)}
                  placeholder={d.subtitle || 'Grupo muscular'}
                  onChange={(e) => updateBlock(view.block.id, (b) => ({ ...b, subtitles: { ...b.subtitles, [d.index]: e.target.value } }))}
                />
              </label>
            ))}
            <p className="muted small">Si el entrenador lo escribe en la celda del día (“DÍA 1 - Espalda, bíceps”), se coge de ahí.</p>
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

      <SupplementsEditor />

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
        <button type="button" onClick={() => setImporting(true)}>
          Importar nuevo Excel
        </button>
      )}

      <p className="card muted small">
        <b>Tus entrenos se quedan en este dispositivo.</b> El Excel y lo registrado se guardan en el navegador, no en el servidor. Instala la app en la pantalla de
        inicio para que Safari no borre los datos y exporta el Excel para tener copia.
      </p>
      {confirm.node}
    </section>
  );
}

function SupplementsEditor() {
  const { data } = useTraining();
  const [name, setName] = useState('');
  return (
    <>
      <h2>Suplementos</h2>
      <div className="card stack-sm">
        {data.supplements.map((s) => (
          <div key={s.id} className="row field-row">
            <input aria-label="Emoji" className="emoji-input" value={s.emoji} onChange={(e) => patchSupplement(s.id, { emoji: e.target.value })} />
            <input aria-label="Nombre" className="grow" value={s.name} onChange={(e) => patchSupplement(s.id, { name: e.target.value })} />
            <input aria-label="Dosis" className="dose-input" placeholder="Dosis" value={s.dose} onChange={(e) => patchSupplement(s.id, { dose: e.target.value })} />
            <button
              type="button"
              className="small ghost danger-text"
              aria-label={`Quitar ${s.name}`}
              onClick={() => update((d) => ({ ...d, supplements: d.supplements.filter((x) => x.id !== s.id) }))}
            >
              ✕
            </button>
          </div>
        ))}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const n = name.trim();
            if (!n) return;
            update((d) => ({ ...d, supplements: [...d.supplements, { id: `s${Date.now().toString(36)}`, name: n, emoji: '💊', dose: '' }] }));
            setName('');
          }}
        >
          <input className="grow" placeholder="Añadir suplemento" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="small">
            Añadir
          </button>
        </form>
      </div>
    </>
  );
}

function patchSupplement(id: string, patch: Partial<{ name: string; emoji: string; dose: string }>) {
  update((d) => ({ ...d, supplements: d.supplements.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
}
