import { useMemo } from 'react';
import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fromDay, toDay, type Estimate } from './estimate';
import { fmtDay, fmtValue, isMoney } from './format';

const MAX_PROJECTION_DAYS = 365 * 3;

/**
 * Histórico (línea continua) y proyección hasta el objetivo (misma serie, discontinua).
 * Objetivo y fecha límite son líneas de referencia en gris. Un solo eje Y, en la unidad del objetivo.
 */
export function GoalChart({ est, target, unit, deadline, height = 140, axes = false }: { est: Estimate; target: number; unit: string; deadline: string | null; height?: number; axes?: boolean }) {
  const data = useMemo(() => {
    const rows: { x: number; real?: number; proj?: number }[] = est.points.map((p) => ({ x: toDay(p.date), real: p.value }));
    const last = rows.at(-1)!;
    if (!est.reached && est.ratePerDay != null && est.eta) {
      last.proj = last.real;
      const end = Math.min(toDay(est.eta), last.x + MAX_PROJECTION_DAYS);
      rows.push({ x: end, proj: end === toDay(est.eta) ? target : last.real! + est.ratePerDay * (end - last.x) });
    }
    return rows;
  }, [est, target]);

  const xs = data.map((d) => d.x);
  const dl = deadline ? toDay(deadline) : null;
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs, dl ?? -Infinity);
  const values = data.flatMap((d) => [d.real, d.proj]).filter((v): v is number => v != null);
  const yMin = Math.min(...values, target);
  const yMax = Math.max(...values, target);
  const pad = (yMax - yMin) * 0.12 || 1;
  const fmt = (v: number) => fmtValue(v, unit, { compact: true });

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: axes ? 0 : 12 }}>
        {axes && <CartesianGrid stroke="var(--grid)" vertical={false} />}
        <XAxis
          type="number"
          dataKey="x"
          domain={[xMin, xMax === xMin ? xMin + 30 : xMax]}
          hide={!axes}
          tickLine={false}
          axisLine={false}
          tick={{ fill: 'var(--muted)', fontSize: 11 }}
          tickFormatter={(x) => fmtDay(fromDay(Number(x)), { month: 'short', year: '2-digit' })}
          minTickGap={36}
        />
        <YAxis
          domain={[yMin - pad, yMax + pad]}
          hide={!axes}
          width={isMoney(unit) ? 64 : 48}
          tickLine={false}
          axisLine={false}
          tick={{ fill: 'var(--muted)', fontSize: 11 }}
          tickFormatter={(v) => (isMoney(unit) ? fmt(Number(v)) : Number(v).toLocaleString('es-ES', { maximumFractionDigits: 1 }))}
        />
        <ReferenceLine y={target} stroke="var(--chart-ref)" strokeWidth={1} label={axes ? { value: 'Objetivo', position: 'insideTopRight', fill: 'var(--muted)', fontSize: 11 } : undefined} />
        {dl != null && <ReferenceLine x={dl} stroke="var(--chart-ref)" strokeWidth={1} strokeDasharray="2 3" />}
        {axes && (
          <Tooltip
            cursor={{ stroke: 'var(--chart-ref)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              const p = payload?.[0];
              if (!active || !p) return null;
              const row = p.payload as { x: number; real?: number; proj?: number };
              const v = row.real ?? row.proj;
              return v == null ? null : (
                <div className="chart-tip">
                  <strong>{fmtDay(fromDay(row.x))}</strong>
                  <div>
                    {row.real != null ? 'Medición' : 'Estimación'}: {fmtValue(v, unit)}
                  </div>
                </div>
              );
            }}
          />
        )}
        <Line dataKey="proj" stroke="var(--chart)" strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls isAnimationActive={false} />
        <Line
          dataKey="real"
          stroke="var(--chart)"
          strokeWidth={2}
          connectNulls
          dot={data.length <= 24 ? { r: 3.5, fill: 'var(--chart)', stroke: 'var(--surface)', strokeWidth: 2 } : false}
          activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
