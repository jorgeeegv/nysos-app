import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AmountInput, Choice, Flow, Summary } from '../../ui/Flow';
import { centsToInput, formatCents, formatPct, parseEurosToCents, today } from '../../lib/money';
import { toast } from '../training/ui';
import { useAddTransaction, useSaveBudget, type Budget } from './data';

/** Nuevo movimiento: tipo → importe → detalles. */
export function TransactionFlow({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useAddTransaction();
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const cents = parseEurosToCents(amount);

  function close() {
    setAmount('');
    setNote('');
    setDate(today());
    add.reset();
    onClose();
  }

  return (
    <Flow
      open={open}
      onClose={close}
      label="Nuevo movimiento"
      busy={add.isPending}
      error={add.error?.message}
      onFinish={() =>
        add.mutate(
          { kind, amountCents: cents!, occurredOn: date, note: note.trim() || null },
          {
            onSuccess: () => {
              toast(kind === 'expense' ? 'Gasto guardado' : 'Ingreso guardado');
              close();
            },
          },
        )
      }
      steps={[
        {
          title: '¿Qué quieres apuntar?',
          content: (
            <div className="choice-grid">
              <Choice selected={kind === 'expense'} onSelect={() => setKind('expense')} icon={<ArrowUpRight size={18} />} title="Gasto" sub="Compras, recibos, ocio" />
              <Choice selected={kind === 'income'} onSelect={() => setKind('income')} icon={<ArrowDownLeft size={18} />} title="Ingreso" sub="Nómina, ventas, extras" />
            </div>
          ),
        },
        {
          title: kind === 'expense' ? '¿Cuánto has gastado?' : '¿Cuánto has ingresado?',
          valid: cents != null && cents > 0,
          content: <AmountInput label="Importe" value={amount} onChange={setAmount} />,
        },
        {
          title: 'Detalles',
          valid: Boolean(date),
          content: (
            <>
              <label className="field">
                Concepto
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={kind === 'expense' ? 'Supermercado, gasolina…' : 'Nómina…'} autoFocus />
              </label>
              <label className="field">
                Fecha
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </label>
              <Summary rows={[['Tipo', kind === 'expense' ? 'Gasto' : 'Ingreso'], ['Importe', cents ? formatCents(cents) : '—']]} />
            </>
          ),
        },
      ]}
    />
  );
}

/** Configurar presupuesto: ingresos → tope de gasto → ahorro → resumen. */
export function BudgetFlow({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: Budget | null | undefined }) {
  const save = useSaveBudget();
  const [income, setIncome] = useState(initial ? centsToInput(initial.monthlyIncomeCents) : '');
  const [spend, setSpend] = useState(initial ? centsToInput(initial.spendLimitCents) : '');
  const [saving, setSaving] = useState(initial ? centsToInput(initial.savingsTargetCents) : '');
  const inc = parseEurosToCents(income) ?? 0;
  const sp = parseEurosToCents(spend) ?? 0;
  const sv = parseEurosToCents(saving) ?? 0;
  const free = inc - sp - sv;

  const pctOf = (v: number) => (inc > 0 ? formatPct(v / inc) : '—');
  const suggest = (share: number, set: (v: string) => void) => set(centsToInput(Math.round((inc * share) / 100) * 100));

  return (
    <Flow
      open={open}
      onClose={() => {
        save.reset();
        onClose();
      }}
      label="Presupuesto mensual"
      finishLabel="Guardar presupuesto"
      busy={save.isPending}
      error={save.error?.message}
      onFinish={() =>
        save.mutate(
          { monthlyIncomeCents: inc, spendLimitCents: sp, savingsTargetCents: sv },
          {
            onSuccess: () => {
              toast('Presupuesto guardado');
              onClose();
            },
          },
        )
      }
      steps={[
        {
          title: '¿Cuánto ingresas al mes?',
          hint: 'Ingresos netos habituales: nómina y extras fijos.',
          valid: inc > 0,
          content: <AmountInput label="Ingresos mensuales" value={income} onChange={setIncome} />,
        },
        {
          title: '¿Cuánto quieres gastar como máximo?',
          hint: 'Es el tope que verás como “disponible para gastar” en el mes.',
          valid: sp > 0 && sp <= inc,
          content: (
            <>
              <AmountInput label="Gasto máximo" value={spend} onChange={setSpend} />
              <Chips options={[0.5, 0.6, 0.7, 0.8]} pct={(s) => suggest(s, setSpend)} />
              <p className="muted small ta-center">{pctOf(sp)} de tus ingresos</p>
            </>
          ),
        },
        {
          title: '¿Cuánto quieres ahorrar?',
          hint: 'Se usa también para estimar cuándo cumplirás tus objetivos de ahorro.',
          valid: sv >= 0 && sp + sv <= inc,
          content: (
            <>
              <AmountInput label="Ahorro mensual" value={saving} onChange={setSaving} />
              <div className="actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="small" onClick={() => setSaving(centsToInput(inc - sp))}>
                  Todo lo que sobra · {formatCents(Math.max(0, inc - sp))}
                </button>
              </div>
              {sp + sv > inc && <p className="error small">Gasto y ahorro superan tus ingresos.</p>}
            </>
          ),
        },
        {
          title: 'Así queda tu mes',
          content: (
            <>
              <SplitBar parts={[
                { label: 'Gasto', value: sp, color: 'var(--text)' },
                { label: 'Ahorro', value: sv, color: 'var(--accent)' },
                { label: 'Sin asignar', value: Math.max(0, free), color: 'var(--border)' },
              ]} />
              <Summary
                rows={[
                  ['Ingresos', formatCents(inc)],
                  ['Gasto máximo', `${formatCents(sp)} · ${pctOf(sp)}`],
                  ['Ahorro', `${formatCents(sv)} · ${pctOf(sv)}`],
                  ['Sin asignar', formatCents(Math.max(0, free))],
                ]}
              />
            </>
          ),
        },
      ]}
    />
  );
}

function Chips({ options, pct }: { options: number[]; pct: (share: number) => void }) {
  return (
    <div className="actions" style={{ justifyContent: 'center' }}>
      {options.map((o) => (
        <button key={o} type="button" className="small" onClick={() => pct(o)}>
          {Math.round(o * 100)} %
        </button>
      ))}
    </div>
  );
}

/** Barra segmentada fina (un todo en partes) con leyenda; el nombre accesible lleva todos los valores. */
export function SplitBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const desc = parts.map((p) => `${p.label} ${formatPct(p.value / total)}`).join(', ');
  return (
    <div className="stack-sm">
      <div className="segbar" role="img" aria-label={desc}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <span key={p.label} style={{ flex: p.value, background: p.color }} />
        ))}
      </div>
      <div className="chart-legend" style={{ margin: 0 }} aria-hidden="true">
        {parts.map((p) => (
          <span key={p.label}>
            <i style={{ background: p.color, height: 8, width: 8, borderRadius: 99 }} />
            {p.label} {formatPct(p.value / total)}
          </span>
        ))}
      </div>
    </div>
  );
}
