import { useState, type ReactNode } from 'react';
import { Landmark, PiggyBank, Scale, Target } from 'lucide-react';
import { AmountInput, Choice, Flow, Summary } from '../../ui/Flow';
import { today } from '../../lib/money';
import { toast } from '../training/ui';
import { useBudget } from '../finance/data';
import { estimate, type GoalKind } from './estimate';
import { fmtDay, fmtRate, fmtValue, parseValue } from './format';
import { useGoalMutations, type Goal } from './data';

export const KIND_ICON: Record<GoalKind, ReactNode> = {
  weight: <Scale size={18} />,
  savings: <PiggyBank size={18} />,
  debt: <Landmark size={18} />,
  custom: <Target size={18} />,
};
const DEFAULT_UNIT: Record<GoalKind, string> = { weight: 'kg', savings: 'EUR', debt: 'EUR', custom: '' };
const TITLE_HINT: Record<GoalKind, string> = { weight: 'Bajar a 78 kg', savings: 'Colchón de emergencia', debt: 'Liquidar el préstamo del coche', custom: 'Correr 10 km' };
const START_Q: Record<GoalKind, string> = {
  weight: '¿Cuánto pesas ahora?',
  savings: '¿Cuánto tienes ahorrado ya?',
  debt: '¿Cuánto debes ahora?',
  custom: '¿Dónde estás ahora?',
};
const TARGET_Q: Record<GoalKind, string> = {
  weight: '¿A qué peso quieres llegar?',
  savings: '¿Cuánto quieres reunir?',
  debt: '¿Hasta cuánto quieres bajarla?',
  custom: '¿A qué cifra quieres llegar?',
};

/** Nuevo objetivo: tipo → nombre → punto de partida → meta → fecha límite y resumen con la estimación. */
export function GoalFlow({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useGoalMutations();
  const budget = useBudget().data;
  const [kind, setKind] = useState<GoalKind>('weight');
  const [title, setTitle] = useState('');
  const [unit, setUnit] = useState('kg');
  const [start, setStart] = useState('');
  const [target, setTarget] = useState(kind === 'debt' ? '0' : '');
  const [deadline, setDeadline] = useState('');

  const u = unit.trim() || 'ud.';
  const startV = parseValue(start, u);
  const targetV = parseValue(target, u);
  const preview =
    startV != null && targetV != null
      ? estimate({ kind, unit: u, startValue: startV, targetValue: targetV, startDate: today(), deadline: deadline || null, entries: [] }, today(), budget?.savingsTargetCents)
      : null;

  function pick(k: GoalKind) {
    setKind(k);
    setUnit(DEFAULT_UNIT[k]);
    setTarget(k === 'debt' ? '0' : '');
  }
  function close() {
    setTitle('');
    setStart('');
    setTarget('');
    setDeadline('');
    create.reset();
    onClose();
  }
  const unitSuffix = u === 'EUR' ? '€' : u;

  return (
    <Flow
      open={open}
      onClose={close}
      label="Nuevo objetivo"
      finishLabel="Crear objetivo"
      busy={create.isPending}
      error={create.error?.message}
      onFinish={() =>
        create.mutate(
          { kind, title: title.trim(), unit: u, startValue: startV!, targetValue: targetV!, startDate: today(), deadline: deadline || null },
          {
            onSuccess: () => {
              toast('Objetivo creado');
              close();
            },
          },
        )
      }
      steps={[
        {
          title: '¿Qué quieres conseguir?',
          content: (
            <div className="choice-grid">
              <Choice selected={kind === 'weight'} onSelect={() => pick('weight')} icon={KIND_ICON.weight} title="Peso" sub="Bajar o subir kilos" />
              <Choice selected={kind === 'savings'} onSelect={() => pick('savings')} icon={KIND_ICON.savings} title="Ahorro" sub="Reunir una cantidad" />
              <Choice selected={kind === 'debt'} onSelect={() => pick('debt')} icon={KIND_ICON.debt} title="Deuda" sub="Reducir lo que debes" />
              <Choice selected={kind === 'custom'} onSelect={() => pick('custom')} icon={KIND_ICON.custom} title="Otro" sub="Cualquier cifra medible" />
            </div>
          ),
        },
        {
          title: 'Ponle nombre',
          valid: title.trim().length > 0 && unit.trim().length > 0,
          content: (
            <>
              <label className="field">
                Nombre
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={TITLE_HINT[kind]} autoFocus />
              </label>
              {kind === 'custom' && (
                <label className="field">
                  Unidad
                  <input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={12} placeholder="km, libros, %…" />
                </label>
              )}
            </>
          ),
        },
        { title: START_Q[kind], valid: startV != null, content: <AmountInput label="Valor actual" unit={unitSuffix} value={start} onChange={setStart} /> },
        {
          title: TARGET_Q[kind],
          valid: targetV != null && targetV !== startV,
          content: <AmountInput label="Meta" unit={unitSuffix} value={target} onChange={setTarget} />,
        },
        {
          title: '¿Tienes fecha límite?',
          hint: 'Opcional. Con ella te diré si vas en plazo y qué ritmo necesitas.',
          content: (
            <>
              <label className="field">
                Fecha límite
                <input type="date" min={today()} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </label>
              <Summary
                rows={[
                  ['Objetivo', title || '—'],
                  ['De → a', startV != null && targetV != null ? `${fmtValue(startV, u)} → ${fmtValue(targetV, u)}` : '—'],
                  ...(preview?.requiredPerDay != null ? [['Ritmo necesario', fmtRate(preview.requiredPerDay, u)] as [string, string]] : []),
                  ...(preview?.rateSource === 'budget' && preview.eta
                    ? [['Con tu ahorro mensual', `~${fmtDay(preview.eta, { month: 'long', year: 'numeric' })}`] as [string, string]]
                    : []),
                ]}
              />
            </>
          ),
        },
      ]}
    />
  );
}

/** Nueva medición de un objetivo (un solo paso con valor y fecha). */
export function EntryFlow({ goal, open, onClose }: { goal: Goal; open: boolean; onClose: () => void }) {
  const { addEntry } = useGoalMutations();
  const [value, setValue] = useState('');
  const [date, setDate] = useState(today());
  const v = parseValue(value, goal.unit);
  const q: Record<GoalKind, string> = { weight: '¿Cuánto pesas hoy?', savings: '¿Cuánto llevas ahorrado?', debt: '¿Cuánto debes ahora?', custom: '¿Cuál es tu cifra actual?' };
  return (
    <Flow
      open={open}
      onClose={() => {
        setValue('');
        addEntry.reset();
        onClose();
      }}
      label={goal.title}
      finishLabel="Guardar medición"
      busy={addEntry.isPending}
      error={addEntry.error?.message}
      onFinish={() =>
        addEntry.mutate(
          { id: goal.id, recordedOn: date, value: v! },
          {
            onSuccess: () => {
              toast('Medición guardada');
              setValue('');
              onClose();
            },
          },
        )
      }
      steps={[
        {
          title: q[goal.kind],
          valid: v != null && Boolean(date),
          content: (
            <>
              <AmountInput label="Valor" unit={goal.unit === 'EUR' ? '€' : goal.unit} value={value} onChange={setValue} />
              <label className="field">
                Fecha
                <input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </>
          ),
        },
      ]}
    />
  );
}
