import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Choice, Flow } from '../../ui/Flow';
import { hasBlock, useLayout } from '../../lib/layout';
import { WEEKDAYS, WEEKDAYS_SHORT } from '../training/dates';
import type { ActivityPlan, ActivityTarget, Sport } from '../training/store';
import { toast } from '../training/ui';
import { planTitle, saveActivity } from './model';
import { SPORT_IDS, SPORT_INFO, sportInfo } from './sports';

type Kind = ActivityTarget['kind'];
type Form = { sport: Sport | null; focus: string; kind: Kind; distance: string; minutes: string; reps: string; by: 'distance' | 'time'; work: string; rest: string; days: number[]; note: string };

const BLANK: Form = { sport: null, focus: '', kind: 'free', distance: '', minutes: '', reps: '6', by: 'distance', work: '', rest: '60', days: [], note: '' };
const KINDS: [Kind, string][] = [
  ['free', 'Libre'],
  ['distance', 'Distancia'],
  ['time', 'Tiempo'],
  ['intervals', 'Series'],
];

const parse = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const show = (n: number) => String(n).replace('.', ',');
/** En la piscina se piensa en metros; en el resto, en kilómetros. */
const inMeters = (s: Sport | null) => s != null && sportInfo(s).speed === '100m';

function toForm(p: ActivityPlan | null): Form {
  if (!p) return BLANK;
  const base: Form = { ...BLANK, sport: p.sport, focus: p.focus, kind: p.target.kind, days: p.days, note: p.note };
  const t = p.target;
  if (t.kind === 'distance') return { ...base, distance: show(inMeters(p.sport) ? t.meters : t.meters / 1000) };
  if (t.kind === 'time') return { ...base, minutes: show(t.minutes) };
  if (t.kind === 'intervals') return { ...base, reps: String(t.reps), by: t.by, work: show(t.work), rest: String(t.restS) };
  return base;
}

function toTarget(f: Form): ActivityTarget | null {
  if (f.kind === 'distance') {
    const n = parse(f.distance);
    return n ? { kind: 'distance', meters: Math.round(inMeters(f.sport) ? n : n * 1000) } : null;
  }
  if (f.kind === 'time') {
    const n = parse(f.minutes);
    return n ? { kind: 'time', minutes: Math.round(n) || 1 } : null;
  }
  if (f.kind === 'intervals') {
    const [reps, work] = [parse(f.reps), parse(f.work)];
    return reps && work ? { kind: 'intervals', reps: Math.round(reps) || 1, by: f.by, work: Math.round(work) || 1, restS: Math.round(parse(f.rest) ?? 0) } : null;
  }
  return { kind: 'free' };
}

/** Alta y edición de una actividad: deporte, sesión y días. Con otra `key` empieza de cero. */
export function ActivityFlow({ open, onClose, plan }: { open: boolean; onClose: () => void; plan: ActivityPlan | null }) {
  const [f, setF] = useState<Form>(() => toForm(plan));
  const routine = hasBlock(useLayout(), 'fitness', 'rutina');
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));

  const info = f.sport ? sportInfo(f.sport) : null;
  const target = toTarget(f);
  // Sin distancia útil (fuerza, yoga, pádel…) solo se puede fijar el tiempo.
  const kinds = info?.speed ? KINDS : KINDS.filter(([k]) => k !== 'distance');

  function pickSport(sport: Sport) {
    if (sport === f.sport) return;
    const distance = Boolean(SPORT_INFO[sport].speed);
    setF((x) => ({ ...x, sport, focus: '', distance: '', kind: !distance && x.kind === 'distance' ? 'free' : x.kind, by: distance ? x.by : 'time', work: '' }));
  }

  function finish() {
    if (!f.sport || !target || !f.days.length) return;
    saveActivity({ id: plan?.id ?? `a${Date.now().toString(36)}`, sport: f.sport, focus: f.focus.trim(), target, days: [...f.days].sort((a, b) => a - b), note: f.note.trim() });
    toast(plan ? 'Actividad actualizada' : 'Actividad añadida');
    onClose();
  }

  return (
    <Flow
      open={open}
      onClose={onClose}
      label={plan ? 'Editar actividad' : 'Nueva actividad'}
      onFinish={finish}
      steps={[
        {
          title: '¿Qué vas a hacer?',
          valid: f.sport != null,
          content: (
            <div className="choice-grid act-sports">
              {SPORT_IDS.map((id) => {
                const { label, icon: Icon } = SPORT_INFO[id];
                return <Choice key={id} selected={f.sport === id} onSelect={() => pickSport(id)} icon={<Icon size={18} aria-hidden="true" />} title={label} />;
              })}
            </div>
          ),
        },
        {
          title: info ? planTitle({ sport: f.sport!, focus: '' }) : 'Sesión',
          hint: 'Qué tipo de sesión es y qué objetivo tiene.',
          valid: target != null,
          content: (
            <div className="stack">
              {f.sport === 'strength' && routine && (
                <p className="card muted small">
                  Para apuntar series, pesos y RPE usa tu <Link to="/entreno">rutina de fuerza</Link>. Aquí puedes añadir sesiones sueltas.
                </p>
              )}
              <div className="stack-sm">
                {info && info.focus.length > 0 && (
                  <div className="chips" role="group" aria-label="Tipo de sesión">
                    {info.focus.map((x) => (
                      <button key={x} type="button" className={`chip ${f.focus === x ? 'on' : ''}`} aria-pressed={f.focus === x} onClick={() => set({ focus: f.focus === x ? '' : x })}>
                        {x}
                      </button>
                    ))}
                  </div>
                )}
                <label className="field">
                  Tipo de sesión (opcional)
                  <input value={f.focus} maxLength={40} onChange={(e) => set({ focus: e.target.value })} />
                </label>
              </div>
              <div className="stack-sm">
                <div className="segmented-pill full" role="group" aria-label="Objetivo">
                  {kinds.map(([k, label]) => (
                    <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => set({ kind: k })}>
                      {label}
                    </button>
                  ))}
                </div>
                {f.kind === 'distance' && <Num label={`Distancia (${inMeters(f.sport) ? 'm' : 'km'})`} value={f.distance} onChange={(distance) => set({ distance })} />}
                {f.kind === 'time' && <Num label="Tiempo (min)" value={f.minutes} onChange={(minutes) => set({ minutes })} />}
                {f.kind === 'intervals' && (
                  <>
                    {info?.speed && (
                      <div className="segmented-pill full" role="group" aria-label="Medida de cada serie">
                        <button type="button" aria-pressed={f.by === 'distance'} onClick={() => set({ by: 'distance', work: '' })}>
                          Por metros
                        </button>
                        <button type="button" aria-pressed={f.by === 'time'} onClick={() => set({ by: 'time', work: '' })}>
                          Por segundos
                        </button>
                      </div>
                    )}
                    <div className="act-nums">
                      <Num label="Series" value={f.reps} onChange={(reps) => set({ reps })} />
                      <Num label={f.by === 'distance' ? 'Metros' : 'Segundos'} value={f.work} onChange={(work) => set({ work })} />
                      <Num label="Descanso (s)" value={f.rest} onChange={(rest) => set({ rest })} />
                    </div>
                  </>
                )}
              </div>
            </div>
          ),
        },
        {
          title: '¿Qué días?',
          hint: 'Se repite cada semana.',
          valid: f.days.length > 0,
          content: (
            <div className="stack">
              <div className="act-days" role="group" aria-label="Días de la semana">
                {WEEKDAYS.map((name, i) => {
                  const on = f.days.includes(i);
                  return (
                    <button key={name} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} aria-label={name} onClick={() => set({ days: on ? f.days.filter((d) => d !== i) : [...f.days, i] })}>
                      {WEEKDAYS_SHORT[i]}
                    </button>
                  );
                })}
              </div>
              <label className="field">
                Nota (opcional)
                <input value={f.note} maxLength={120} placeholder="Zona 2, con pull buoy…" onChange={(e) => set({ note: e.target.value })} />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}

function Num({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      {label}
      <input inputMode="decimal" value={value} maxLength={7} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))} />
    </label>
  );
}
