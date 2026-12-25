import { useDeferredValue, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api/client';
import { SkChart, SkKpis } from '../../ui/Skeleton';
import { formatCents } from '../../lib/money';

type Split = { spend: number; save: number; invest: number };

/** Keeps the three percentages summing to 100 by taking the difference from the other two proportionally. */
function rebalance(split: Split, key: keyof Split, value: number): Split {
  const others = (Object.keys(split) as (keyof Split)[]).filter((k) => k !== key);
  const rest = 100 - value;
  const currentRest = others.reduce((acc, k) => acc + split[k], 0);
  const next = { ...split, [key]: value };
  others.forEach((k, i) => {
    next[k] = currentRest === 0 ? (i === 0 ? rest : 0) : Math.round((split[k] / currentRest) * rest);
  });
  const drift = 100 - (next.spend + next.save + next.invest);
  next[others[0]!] += drift;
  return next;
}

export function SimulatorPage() {
  const [income, setIncome] = useState(2500);
  const [split, setSplit] = useState<Split>({ spend: 50, save: 20, invest: 30 });
  const [ret, setRet] = useState(6);
  const [inflation, setInflation] = useState(2);
  const [years, setYears] = useState(10);
  const params = useDeferredValue({ income, split, ret, inflation, years });

  const sim = useQuery({
    queryKey: ['simulate', params],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      (
        await api.POST('/simulator/simulate', {
          body: {
            monthlyNetIncomeCents: Math.round(params.income * 100),
            spendPct: params.split.spend / 100,
            savePct: params.split.save / 100,
            investPct: params.split.invest / 100,
            startCashCents: 0,
            startPortfolioCents: 0,
            annualReturn: params.ret / 100,
            annualInflation: params.inflation / 100,
            horizonYears: params.years,
          },
        })
      ).data,
  });

  const yearly = sim.data?.points.filter((p) => p.month % 12 === 0).map((p) => ({
    year: p.month / 12,
    nominal: p.netWorthCents / 100,
    real: p.netWorthRealCents / 100,
    aportado: (p.contributedCents + p.cashCents) / 100,
  }));

  return (
    <section className="stack">
      <h1>Simulador de reparto</h1>
      <div className="card stack">
        <Slider label="Ingreso neto mensual" unit="€" min={0} max={10000} step={50} value={income} onChange={setIncome} />
        <Slider label="Gasto" unit="%" min={0} max={100} value={split.spend} onChange={(v) => setSplit((s) => rebalance(s, 'spend', v))} />
        <Slider label="Ahorro" unit="%" min={0} max={100} value={split.save} onChange={(v) => setSplit((s) => rebalance(s, 'save', v))} />
        <Slider label="Inversión" unit="%" min={0} max={100} value={split.invest} onChange={(v) => setSplit((s) => rebalance(s, 'invest', v))} />
        <Slider label="Rentabilidad anual" unit="%" min={0} max={12} step={0.5} value={ret} onChange={setRet} />
        <Slider label="Inflación" unit="%" min={0} max={8} step={0.5} value={inflation} onChange={setInflation} />
        <Slider label="Horizonte" unit="años" min={1} max={40} value={years} onChange={setYears} />
      </div>

      {sim.isLoading && (
        <>
          <SkKpis n={2} />
          <SkChart height={260} title={false} />
        </>
      )}
      {sim.data && (
        <div className="kpis">
          <div className="card kpi"><span className="muted">Patrimonio a {years} años</span><strong>{formatCents(sim.data.final.netWorthCents)}</strong></div>
          <div className="card kpi"><span className="muted">En euros de hoy</span><strong>{formatCents(sim.data.final.netWorthRealCents)}</strong></div>
        </div>
      )}

      {!sim.isLoading && (
        <div className="card chart" aria-label="Evolución del patrimonio">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={yearly} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeOpacity={0.15} vertical={false} />
              <XAxis dataKey="year" tickFormatter={(y) => `${y}a`} />
              <YAxis tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} width={52} />
              <Tooltip formatter={(v) => formatCents(Number(v) * 100)} labelFormatter={(y) => `Año ${y}`} />
              <Legend />
              <Line type="monotone" dataKey="nominal" name="Nominal" stroke="var(--chart)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="real" name="Real" stroke="var(--text-2)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="aportado" name="Aportado" stroke="var(--muted)" strokeDasharray="4 4" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function Slider(props: { label: string; unit: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span className="row between">
        {props.label}
        <output>
          {props.value.toLocaleString('es-ES')} {props.unit}
        </output>
      </span>
      <input type="range" min={props.min} max={props.max} step={props.step ?? 1} value={props.value} onChange={(e) => props.onChange(Number(e.target.value))} />
    </label>
  );
}
