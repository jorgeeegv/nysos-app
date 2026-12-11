import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, LineChart as LineIcon, PiggyBank, Plus, SlidersHorizontal, Wallet } from 'lucide-react';
import { capitalize, currentMonth, daysInMonth, formatCents, formatEuros, formatPct, monthLabel, shiftMonth, today } from '../../lib/money';
import { Meter } from '../../ui/Meter';
import { ButtonTile, PageHead, Tile } from '../../ui/Tile';
import { useBudget, useSummary, useTransactions } from './data';
import { BudgetFlow, TransactionFlow } from './flows';

export function FinancePanel() {
  const [month, setMonth] = useState(currentMonth());
  const [flow, setFlow] = useState<'tx' | 'budget' | null>(null);
  const budget = useBudget();
  const summary = useSummary(month);
  const txs = useTransactions(month);

  const b = budget.data;
  const s = summary.data;
  const isCurrent = month === currentMonth();
  const days = daysInMonth(month);
  const dayOfMonth = isCurrent ? Number(today().slice(8, 10)) : days;
  const daysLeft = Math.max(1, days - dayOfMonth + 1);

  const spent = s?.expenseCents ?? 0;
  const income = s?.incomeCents ?? 0;
  const left = b ? b.spendLimitCents - spent : null;
  const usage = b && b.spendLimitCents > 0 ? spent / b.spendLimitCents : 0;
  const pace = dayOfMonth / days;
  const tone = usage > 1 ? 'bad' : usage > Math.min(1, pace + 0.1) ? 'warn' : 'accent';

  return (
    <section className="stack">
      <PageHead eyebrow="Finanzas" title={capitalize(monthLabel(month))}>
        <div className="row" style={{ gap: 4 }}>
          <button type="button" className="icon" aria-label="Mes anterior" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeft size={20} />
          </button>
          <button type="button" className="icon" aria-label="Mes siguiente" disabled={isCurrent} onClick={() => setMonth(shiftMonth(month, 1))}>
            <ChevronRight size={20} />
          </button>
        </div>
      </PageHead>

      <div className="actions">
        <button type="button" className="primary" onClick={() => setFlow('tx')}>
          <Plus size={18} /> Movimiento
        </button>
        <button type="button" onClick={() => setFlow('budget')}>
          <SlidersHorizontal size={18} /> Presupuesto
        </button>
        <Link className="button" to="/finanzas/simulador">
          <LineIcon size={18} /> Simulador
        </Link>
      </div>

      <div className="bento" aria-busy={summary.isLoading || budget.isLoading}>
        {b ? (
          <section className="card ink box span-2 wide stack-sm" aria-label="Disponible para gastar">
            <div className="tile-head">
              <span>{left != null && left < 0 ? 'Te has pasado del tope' : 'Disponible para gastar'}</span>
              <span className="tile-icon">
                <Wallet size={18} />
              </span>
            </div>
            <div className="hero-figure">{formatEuros(Math.abs(left ?? 0))}</div>
            <Meter value={usage} tone={tone === 'accent' ? undefined : tone} label={`Gasto del mes: ${formatPct(usage)} del tope`} />
            <div className="row between tile-sub">
              <span>
                {formatEuros(spent)} de {formatEuros(b.spendLimitCents)}
              </span>
              {isCurrent && left != null && left > 0 && <span>≈ {formatEuros(left / daysLeft)}/día · {daysLeft} días</span>}
            </div>
          </section>
        ) : (
          <ButtonTile
            tone="accent"
            className="span-2 wide"
            label="Presupuesto"
            icon={<SlidersHorizontal size={18} />}
            value="Configura tu mes"
            sub="Ingresos, gasto máximo y ahorro. Te dirá cuánto te queda por gastar cada día."
            onClick={() => setFlow('budget')}
          />
        )}

        <Tile label="Ingresos" icon={<ArrowDownLeft size={18} />} value={formatEuros(income)} sub={b ? `de ${formatEuros(b.monthlyIncomeCents)} previstos` : 'este mes'}>
          {b && <Meter value={b.monthlyIncomeCents ? income / b.monthlyIncomeCents : 0} label="Ingresos frente a lo previsto" />}
        </Tile>
        <Tile label="Gastos" icon={<ArrowUpRight size={18} />} value={formatEuros(spent)} sub={b ? `${formatPct(usage)} del tope` : 'este mes'} />
        <Tile
          label="Ahorro"
          icon={<PiggyBank size={18} />}
          value={formatEuros(s?.netCents ?? 0)}
          sub={b ? `objetivo ${formatEuros(b.savingsTargetCents)}` : 'ingresos − gastos'}
        >
          {b && <Meter value={b.savingsTargetCents ? (s?.netCents ?? 0) / b.savingsTargetCents : 0} tone="good" label="Ahorro frente al objetivo" />}
        </Tile>
        <Tile label="Tasa de ahorro" value={s?.savingsRate != null ? formatPct(s.savingsRate) : '—'} sub={b && b.monthlyIncomeCents ? `meta ${formatPct(b.savingsTargetCents / b.monthlyIncomeCents)}` : 'del ingreso'} />

        <SpendChart month={month} txs={txs.data ?? []} limit={b?.spendLimitCents ?? null} upTo={dayOfMonth} />

        <section className="card span-2 wide stack-sm" aria-labelledby="tx-title">
          <div className="row between">
            <h2 id="tx-title">Últimos movimientos</h2>
            <Link to="/finanzas/movimientos" search={{ month }} className="muted small" style={{ textDecoration: 'none', fontWeight: 600 }}>
              Ver todos
            </Link>
          </div>
          <TxList txs={(txs.data ?? []).slice(0, 5)} />
        </section>
      </div>

      <TransactionFlow open={flow === 'tx'} onClose={() => setFlow(null)} />
      <BudgetFlow key={b?.updatedAt ?? 'none'} open={flow === 'budget'} onClose={() => setFlow(null)} initial={b} />
    </section>
  );
}

type Tx = { id: string; kind: string; amountCents: number; occurredOn: string; note: string | null };

export function TxList({ txs, onDelete }: { txs: Tx[]; onDelete?: (id: string) => void }) {
  if (txs.length === 0) return <p className="muted small">Sin movimientos este mes.</p>;
  return (
    <ul className="list">
      {txs.map((t) => (
        <li key={t.id} className="tx-row">
          <span className={`tx-icon ${t.kind === 'income' ? 'in' : ''}`} aria-hidden="true">
            {t.kind === 'income' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
          </span>
          <span className="grow">
            <strong>{t.note ?? (t.kind === 'income' ? 'Ingreso' : 'Gasto')}</strong>
            <small>{new Date(`${t.occurredOn}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
          </span>
          <span className="amount">
            {t.kind === 'income' ? '+' : '−'}
            {formatCents(t.amountCents)}
          </span>
          {onDelete && (
            <button type="button" className="small ghost" onClick={() => onDelete(t.id)} aria-label={`Borrar ${t.note ?? 'movimiento'}`}>
              Borrar
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Gasto acumulado por día frente al ritmo lineal del tope (una sola escala, euros). */
function SpendChart({ month, txs, limit, upTo }: { month: string; txs: Tx[]; limit: number | null; upTo: number }) {
  const days = daysInMonth(month);
  const data = useMemo(() => {
    const perDay = new Array<number>(days + 1).fill(0);
    for (const t of txs) if (t.kind === 'expense') perDay[Number(t.occurredOn.slice(8, 10))]! += t.amountCents;
    let acc = 0;
    return Array.from({ length: days }, (_, i) => {
      const d = i + 1;
      acc += perDay[d]!;
      return { d, real: d <= upTo ? acc / 100 : null, ritmo: limit ? ((limit / days) * d) / 100 : null };
    });
  }, [txs, days, limit, upTo]);

  return (
    <section className="card chart span-2 wide" aria-label="Gasto acumulado del mes">
      <h2 className="chart-title">Gasto acumulado</h2>
      <div className="chart-legend" aria-hidden="true">
        <span>
          <i />
          Gastado
        </span>
        {limit && (
          <span>
            <i className="ref" />
            Ritmo del tope
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--chart)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis dataKey="d" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
          <YAxis
            width={44}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickFormatter={(v) => (Number(v) >= 1000 ? `${(Number(v) / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k` : String(v))}
          />
          <Tooltip
            cursor={{ stroke: 'var(--chart-ref)', strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="chart-tip">
                  <strong>Día {label}</strong>
                  {payload.map((p) => (p.value != null ? <div key={String(p.dataKey)}>{p.dataKey === 'real' ? 'Gastado' : 'Ritmo'}: {formatEuros(Number(p.value) * 100)}</div> : null))}
                </div>
              ) : null
            }
          />
          {limit && <Line dataKey="ritmo" stroke="var(--chart-ref)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />}
          <Area dataKey="real" stroke="var(--chart)" strokeWidth={2} fill="url(#spendFill)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }} connectNulls={false} />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  );
}
