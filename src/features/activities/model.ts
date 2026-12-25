import type { paths } from '../../api/schema';
import { localIso, weekdayOf } from '../training/dates';
import { update, type ActivityLog, type ActivityPlan, type ActivityTarget, type Sport, type TrainingData } from '../training/store';
import { sportInfo } from './sports';

export type WatchActivity = paths['/training/activities']['get']['responses'][200]['content']['application/json'][number];

const dayOf = (a: WatchActivity) => localIso(new Date(a.startedAt));

// ───────────────────────── formato ─────────────────────────

const num = (n: number, digits = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: digits });
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function fmtMeters(sport: Sport, m: number): string {
  return sportInfo(sport).speed === '100m' || m < 1000 ? `${num(m)} m` : `${num(m / 1000, 2)} km`;
}
export function fmtMinutes(min: number): string {
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
/** Segundos sueltos de una serie o un descanso: «45 s», «1:30 min». */
const fmtSeconds = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${clock(s)} min` : `${s / 60} min`);

/** min/km, min/100 m, min/500 m o km/h según el deporte. */
export function fmtSpeed(sport: Sport, ms: number | null): string | null {
  const kind = sportInfo(sport).speed;
  if (!ms || !kind) return null;
  if (kind === 'kmh') return `${num(ms * 3.6, 1)} km/h`;
  const [per, unit] = kind === 'km' ? [1000, 'km'] : kind === '100m' ? [100, '100 m'] : [500, '500 m'];
  return `${clock(Math.round(per / ms))} /${unit}`;
}

export function targetText(sport: Sport, t: ActivityTarget): string {
  if (t.kind === 'distance') return fmtMeters(sport, t.meters);
  if (t.kind === 'time') return fmtMinutes(t.minutes);
  if (t.kind === 'intervals') {
    const work = t.by === 'distance' ? fmtMeters(sport, t.work) : fmtSeconds(t.work);
    return `${t.reps} × ${work}${t.restS ? ` · descanso ${fmtSeconds(t.restS)}` : ''}`;
  }
  return 'Sin objetivo';
}
export const planTitle = (p: { sport: Sport; focus: string }) => [sportInfo(p.sport).label, p.focus].filter(Boolean).join(' · ');

/** Métricas de una actividad del reloj, de la más importante a la menos. Solo las que existen. */
export function activityFacts(a: WatchActivity): [string, string][] {
  const m = a.metrics;
  const info = sportInfo(a.sport);
  const facts: [string, string | null | false][] = [
    ['Duración', fmtMinutes((m.movingSeconds ?? a.durationS) / 60)],
    ['Distancia', a.distanceM != null && fmtMeters(a.sport, a.distanceM)],
    [info.speed === 'kmh' ? 'Velocidad' : 'Ritmo', fmtSpeed(a.sport, m.avgSpeedMs)],
    ['Series', m.sets != null && `${num(m.sets)} series`],
    ['Repeticiones', m.reps != null && `${num(m.reps)} reps`],
    ['FC media', a.avgHr != null && `${a.avgHr} ppm`],
    ['FC máxima', a.maxHr != null && `${a.maxHr} ppm`],
    ['Cadencia', m.cadence != null && `${m.cadence} ${info.cadence ?? 'rpm'}`],
    ['Potencia', m.powerW != null && `${num(m.powerW)} W`],
    ['SWOLF', m.swolf != null && num(m.swolf)],
    ['Piscina', m.poolLengthM != null && `${num(m.poolLengthM, 1)} m`],
    ['Desnivel', a.elevationGainM != null && a.elevationGainM >= 1 && info.speed != null && info.speed !== '100m' && `${num(a.elevationGainM)} m`],
    ['Calorías', a.calories != null && `${num(a.calories)} kcal`],
    ['Efecto aeróbico', m.trainingEffect != null && `${num(m.trainingEffect, 1)} de 5`],
  ];
  return facts.filter((f): f is [string, string] => Boolean(f[1]));
}

// ───────────────────────── plan y seguimiento ─────────────────────────

export type DayItem = { plan: ActivityPlan; log: ActivityLog | null; activity: WatchActivity | null; done: boolean };

/** Actividades previstas un día. Se dan por hechas si se marcaron a mano o si el reloj trae una del mismo deporte. */
export function dayItems(data: TrainingData, watch: readonly WatchActivity[], date: string): DayItem[] {
  const free = watch.filter((a) => dayOf(a) === date);
  return data.activities
    .filter((p) => p.days.includes(weekdayOf(date)))
    .map((plan) => {
      const log = data.activityLogs.find((l) => l.planId === plan.id && l.date === date) ?? null;
      // Cada actividad del reloj cumple un solo plan: dos sesiones de correr el mismo día necesitan dos registros.
      const i = free.findIndex((a) => a.sport === plan.sport);
      const activity = i < 0 ? null : free.splice(i, 1)[0]!;
      return { plan, log, activity, done: Boolean(log || activity) };
    });
}

export type HistoryItem = { key: string; date: string; sport: Sport; title: string; detail: string; activity: WatchActivity | null; log: ActivityLog | null };

/** Lo hecho, del reloj y a mano, de lo más reciente a lo más antiguo. Si el reloj ya trae lo marcado a mano, no se repite. */
export function activityHistory(data: Pick<TrainingData, 'activityLogs'>, watch: readonly WatchActivity[], from: string): HistoryItem[] {
  const left = new Map<string, number>();
  const items: HistoryItem[] = watch
    .filter((a) => dayOf(a) >= from)
    .map((a) => {
      const date = dayOf(a);
      const k = `${date}:${a.sport}`;
      left.set(k, (left.get(k) ?? 0) + 1);
      return {
        key: a.id,
        date,
        sport: a.sport,
        title: a.name ?? sportInfo(a.sport).label,
        detail: activityFacts(a)
          .slice(0, 3)
          .map(([, v]) => v)
          .join(' · '),
        activity: a,
        log: null,
      };
    });
  for (const l of data.activityLogs) {
    if (l.date < from) continue;
    const k = `${l.date}:${l.sport}`;
    const n = left.get(k) ?? 0;
    if (n > 0) {
      left.set(k, n - 1);
      continue;
    }
    const detail = [l.minutes != null && fmtMinutes(l.minutes), l.meters != null && fmtMeters(l.sport, l.meters), 'a mano'].filter(Boolean).join(' · ');
    items.push({ key: `${l.planId}:${l.date}`, date: l.date, sport: l.sport, title: planTitle(l), detail, activity: null, log: l });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date) || (b.activity?.startedAt ?? '').localeCompare(a.activity?.startedAt ?? ''));
}

/** Lo previsto, como punto de partida al marcar una actividad a mano. */
export function targetAsLog(t: ActivityTarget): { minutes: number | null; meters: number | null } {
  if (t.kind === 'distance') return { minutes: null, meters: t.meters };
  if (t.kind === 'time') return { minutes: t.minutes, meters: null };
  if (t.kind === 'intervals' && t.by === 'distance') return { minutes: null, meters: t.reps * t.work };
  return { minutes: null, meters: null };
}

export function saveActivity(plan: ActivityPlan) {
  update((d) => ({ ...d, activities: d.activities.some((p) => p.id === plan.id) ? d.activities.map((p) => (p.id === plan.id ? plan : p)) : [...d.activities, plan] }));
}
/** Quita la actividad del plan. Lo ya hecho se conserva. */
export function removeActivity(id: string) {
  update((d) => ({ ...d, activities: d.activities.filter((p) => p.id !== id) }));
}
export function logActivity(log: ActivityLog) {
  update((d) => ({ ...d, activityLogs: [...d.activityLogs.filter((l) => l.planId !== log.planId || l.date !== log.date), log] }));
}
export function unlogActivity(planId: string, date: string) {
  update((d) => ({ ...d, activityLogs: d.activityLogs.filter((l) => l.planId !== planId || l.date !== date) }));
}
