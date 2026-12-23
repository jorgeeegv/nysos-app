import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { useTraining } from './TrainingLayout';
import { toggleIntake, weekSummary } from './model';
import { update, type Supplement } from './store';
import { WEEKDAYS, WEEKDAYS_SHORT, fmtDate, localIso } from './dates';
import { SubHeader } from '../../ui/Tile';
import { Ring } from '../../ui/Meter';
import { PushCard, ReminderTimeInput } from './reminders/ui';

/** Suplementos: marcar lo de hoy, ver la semana y editar la lista. Solo en el dispositivo. */
export function SupplementsPage() {
  const { data, view } = useTraining();
  const today = localIso();
  const sum = weekSummary(data, view, today);
  const todayIdx = sum.dates.indexOf(today);
  const taken = sum.supplements.filter((s) => s.taken[todayIdx]).length;
  const total = sum.supplements.length;

  return (
    <section className="stack supps">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow="Nutrición" title="Suplementos" />

      <section className="card stack-sm" aria-labelledby="supp-today">
        <div className="row between">
          <div>
            <p className="eyebrow">{fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h2 id="supp-today">Hoy</h2>
          </div>
          <Ring value={total ? taken / total : 0} label="Suplementos tomados hoy" text={`${taken}/${total}`} size={48} accent />
        </div>
        {total ? (
          <ul className="supp-today">
            {sum.supplements.map((s) => {
              const on = s.taken[todayIdx] ?? false;
              return (
                <li key={s.id}>
                  <button type="button" className={`supp-row ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleIntake(today, s.id)}>
                    <span className="supp-emoji" aria-hidden="true">
                      {s.emoji || '💊'}
                    </span>
                    <span className="grow supp-text">
                      <strong>{s.name}</strong>
                      <small>{on ? 'Tomado' : s.dose || 'Pendiente'}</small>
                    </span>
                    <span className="supp-check" aria-hidden="true">
                      {on && <Check size={18} strokeWidth={3} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted small">No tienes suplementos. Añádelos abajo.</p>
        )}
      </section>

      {total > 0 && (
        <section className="card stack-sm" aria-labelledby="supp-week">
          <div className="row between">
            <h2 id="supp-week">Esta semana</h2>
            <span className="muted small num">
              {sum.supplements.reduce((a, s) => a + s.taken.filter(Boolean).length, 0)}/{total * 7}
            </span>
          </div>
          <div className="supp-grid" role="table" aria-label="Tomas de la semana">
            <div role="row" className="supp-grid-row head">
              {WEEKDAYS_SHORT.map((d, i) => (
                <span key={d} role="columnheader" className={sum.dates[i] === today ? 'today' : ''}>
                  {d}
                </span>
              ))}
            </div>
            {sum.supplements.map((s) => (
              <div key={s.id} role="row" className="supp-grid-row">
                <span role="rowheader" className="supp-grid-name">
                  <span aria-hidden="true">{s.emoji}</span> {s.name}
                </span>
                {s.taken.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    role="cell"
                    className={`supp-dot ${t ? 'on' : ''} ${sum.dates[i] === today ? 'today' : ''}`}
                    disabled={sum.dates[i]! > today}
                    aria-label={`${s.name}, ${WEEKDAYS[i]}: ${t ? 'tomado' : 'no tomado'}`}
                    aria-pressed={t}
                    onClick={() => toggleIntake(sum.dates[i]!, s.id)}
                  >
                    {t && <Check size={14} strokeWidth={3} />}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <p className="muted small">Toca un día pasado para corregirlo.</p>
        </section>
      )}

      <PushCard />
      <SupplementsEditor supplements={data.supplements} />
    </section>
  );
}

/** Los más habituales, para añadirlos con un toque. */
const COMMON: [string, string][] = [
  ['Creatina', '⚡'],
  ['Proteína', '🥛'],
  ['Omega 3', '🐟'],
  ['Multivitamínico', '💊'],
  ['Vitamina D', '☀️'],
  ['Magnesio', '🌙'],
];

const addSupplement = (name: string, emoji = '💊') =>
  update((d) => ({ ...d, supplements: [...d.supplements, { id: `s${Date.now().toString(36)}`, name, emoji, dose: '' }] }));

export function SupplementsEditor({ supplements }: { supplements: Supplement[] }) {
  const [name, setName] = useState('');
  const missing = COMMON.filter(([n]) => !supplements.some((s) => s.name.trim().toLowerCase() === n.toLowerCase()));
  return (
    <section className="card stack-sm" aria-labelledby="supp-edit">
      <h2 id="supp-edit">Tu lista</h2>
      <ul className="supp-edit-list">
        {supplements.map((s) => (
          <li key={s.id} className="supp-edit">
            <input aria-label={`Emoji de ${s.name}`} className="supp-edit-emoji" value={s.emoji} onChange={(e) => patchSupplement(s.id, { emoji: e.target.value })} />
            <input aria-label="Nombre" className="supp-edit-name" value={s.name} onChange={(e) => patchSupplement(s.id, { name: e.target.value })} />
            <button
              type="button"
              className="icon ghost supp-edit-del"
              aria-label={`Quitar ${s.name}`}
              onClick={() => update((d) => ({ ...d, supplements: d.supplements.filter((x) => x.id !== s.id) }))}
            >
              <X size={18} />
            </button>
            <input aria-label={`Dosis de ${s.name}`} className="supp-edit-dose" placeholder="Dosis" value={s.dose} onChange={(e) => patchSupplement(s.id, { dose: e.target.value })} />
            <ReminderTimeInput supplement={s} />
          </li>
        ))}
      </ul>
      <form
        className="supp-add"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (!n) return;
          addSupplement(n);
          setName('');
        }}
      >
        <input placeholder="Añadir suplemento" aria-label="Nuevo suplemento" value={name} onChange={(e) => setName(e.target.value)} enterKeyHint="done" />
        <button type="submit" className="icon dark" aria-label="Añadir" disabled={!name.trim()}>
          <Plus size={20} />
        </button>
      </form>
      {missing.length > 0 && (
        <div className="chips" role="group" aria-label="Suplementos habituales">
          {missing.map(([n, emoji]) => (
            <button key={n} type="button" className="chip" onClick={() => addSupplement(n, emoji)}>
              <span aria-hidden="true">{emoji}</span> {n}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function patchSupplement(id: string, patch: Partial<Pick<Supplement, 'name' | 'emoji' | 'dose'>>) {
  update((d) => ({ ...d, supplements: d.supplements.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
}
