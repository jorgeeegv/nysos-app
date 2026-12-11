/**
 * Estimación de objetivos: regresión lineal por mínimos cuadrados sobre las mediciones (incluido el punto de partida).
 * Para objetivos de ahorro sin histórico suficiente se usa el ahorro mensual del presupuesto como ritmo.
 */
export type GoalKind = 'weight' | 'savings' | 'debt' | 'custom';
export type GoalLike = {
  kind: GoalKind;
  unit: string;
  startValue: number;
  targetValue: number;
  startDate: string;
  deadline: string | null;
  entries: { recordedOn: string; value: number }[];
};

export type Estimate = {
  current: number;
  /** 0..1 del camino recorrido desde el inicio hasta el objetivo. */
  progress: number;
  reached: boolean;
  /** Unidades por día (con signo). null si no hay datos para estimar. */
  ratePerDay: number | null;
  rateSource: 'history' | 'budget' | null;
  /** Fecha ISO estimada de consecución, o null si el ritmo no lleva al objetivo. */
  eta: string | null;
  /** Ritmo diario necesario para llegar a la fecha límite. */
  requiredPerDay: number | null;
  /** true/false si hay fecha límite y estimación; null si no se puede saber. */
  onTrack: boolean | null;
  points: { date: string; value: number }[];
};

const DAY = 86_400_000;
const AVG_MONTH_DAYS = 30.4375;
const MAX_ETA_DAYS = 365 * 30;
export const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
export const fromDay = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);

function slope(points: { x: number; y: number }[]): number | null {
  const n = points.length;
  if (n < 2) return null;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

export function estimate(goal: GoalLike, today: string, monthlySavingsCents?: number | null): Estimate {
  const points = [{ date: goal.startDate, value: goal.startValue }, ...goal.entries.map((e) => ({ date: e.recordedOn, value: e.value }))].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const last = points.at(-1)!;
  const current = last.value;
  const span = goal.targetValue - goal.startValue;
  const dir = Math.sign(span) || 1;
  const progress = span === 0 ? 1 : Math.max(0, Math.min(1, (current - goal.startValue) / span));
  const reached = (goal.targetValue - current) * dir <= 0;

  const xy = points.map((p) => ({ x: toDay(p.date), y: p.value }));
  const spanDays = xy.at(-1)!.x - xy[0]!.x;
  let ratePerDay = spanDays >= 7 ? slope(xy) : null;
  let rateSource: Estimate['rateSource'] = ratePerDay != null ? 'history' : null;
  if (ratePerDay == null && goal.kind === 'savings' && goal.unit === 'EUR' && monthlySavingsCents && monthlySavingsCents > 0) {
    ratePerDay = monthlySavingsCents / AVG_MONTH_DAYS;
    rateSource = 'budget';
  }

  let eta: string | null = null;
  if (reached) eta = last.date;
  else if (ratePerDay != null && ratePerDay * dir > 0) {
    const days = (goal.targetValue - current) / ratePerDay;
    if (days <= MAX_ETA_DAYS) eta = fromDay(Math.max(toDay(today), toDay(last.date)) + Math.round(days));
  }

  let requiredPerDay: number | null = null;
  if (goal.deadline && !reached) {
    const left = toDay(goal.deadline) - toDay(today);
    requiredPerDay = left > 0 ? (goal.targetValue - current) / left : null;
  }
  const onTrack = !goal.deadline ? null : reached ? true : eta ? eta <= goal.deadline : ratePerDay != null ? false : null;

  return { current, progress, reached, ratePerDay, rateSource, eta, requiredPerDay, onTrack, points };
}
