/** Medidor lineal. `value` en 0..1 (se recorta); el tono indica el estado. */
export function Meter({ value, tone, label }: { value: number; tone?: 'accent' | 'warn' | 'bad' | 'good'; label: string }) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <div className={`meter ${tone ?? ''}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Anillo de progreso compacto para KPIs (pasos, suplementos…). */
export function Ring({ value, size = 44, stroke = 5, label, text, accent }: { value: number; size?: number; stroke?: number; label: string; text?: string; accent?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <span className={`ring ${accent ? 'accent' : ''}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <svg width={size} height={size} aria-hidden="true">
        <circle className="track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle className="fill" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
      </svg>
      {text && <span aria-hidden="true">{text}</span>}
    </span>
  );
}
