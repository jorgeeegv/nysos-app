import type { DailyRow } from './wellness';
import type { SleepDetail } from './sleep';

/**
 * Cruza la noche y el día de Garmin para decidir cuánto ajustar el entreno de hoy.
 *
 * Son reglas a la vista, no una puntuación opaca: tres áreas (sueño, HRV y energía) suman de 0 a 2 puntos y, dentro
 * de cada una, cuenta solo la peor señal, porque Garmin calcula varias a partir de los mismos datos.
 *
 * Base de los umbrales:
 * - Dormir ≤6 h resta rendimiento, sobre todo si se entrena por la tarde (Craven 2022, doi 10.1007/s40279-022-01706-y),
 *   y la fuerza cae más tras varias noches cortas que tras una (Knowles 2018, doi 10.1016/j.jsams.2018.01.012).
 * - 1 punto de RPE ≈ 4 % de carga (Helms 2018, doi 10.3389/fphys.2018.00247).
 * - Tramos de Body Battery, sueño, estrés y estado de HRV: los de Garmin.
 * - El peso de cada área y quitar una serie en el nivel suave son criterio propio, conservador.
 */

export type Level = 'plan' | 'ajusta' | 'suave';
export type Advice = { level: Level; rpeDelta: number; loadFactor: number; dropSets: number };
export type Signal = { key: string; when: 'noche' | 'dia'; label: string; value: string; points: 0 | 1 | 2; note: string };
export type Readiness = Advice & { signals: Signal[] };

export const ADVICE: Record<Level, Advice> = {
  plan: { level: 'plan', rpeDelta: 0, loadFactor: 1, dropSets: 0 },
  ajusta: { level: 'ajusta', rpeDelta: -1, loadFactor: 0.96, dropSets: 0 },
  suave: { level: 'suave', rpeDelta: -2, loadFactor: 0.92, dropSets: 1 },
};

export const LEVEL_TEXT: Record<Level, { title: string; short: string; detail: string }> = {
  plan: { title: 'Sigue la pauta', short: 'Sin cambios', detail: 'Tu recuperación no pide cambios: haz lo que marca la pauta.' },
  ajusta: { title: 'Afloja un poco', short: 'RPE −1 · peso −4 %', detail: 'Un punto menos de RPE y un 4 % menos de peso, con las mismas series.' },
  suave: { title: 'Sesión suave', short: 'RPE −2 · peso −8 % · −1 serie', detail: 'Dos puntos menos de RPE, un 8 % menos de peso y una serie menos en los ejercicios de 3 o más.' },
};

const SHORT_NIGHT_S = 6 * 3600;
/** A partir de esta hora cuenta como entrenar por la tarde. */
const PM_HOUR = 13;

const fmtH = (s: number) => {
  const min = Math.round(s / 60);
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
};

/** Null si aún no hay datos de la noche de hoy: con datos de ayer no se recomienda nada. */
export function readinessOf(rows: DailyRow[], night: SleepDetail | null | undefined, today: string, hour = new Date().getHours()): Readiness | null {
  const row = rows.find((r) => r.day === today);
  const detail = night?.day === today ? night : null;
  const slept = row?.sleepSeconds || detail?.durationSeconds || null;
  const score = row?.sleepScore ?? detail?.score ?? null;
  const hrv = detail?.hrv;
  if (slept == null && score == null && hrv?.avg == null) return null;

  const signals: Signal[] = [];

  let sleepPts = 0;
  if (slept != null) {
    const short = slept <= SHORT_NIGHT_S;
    const recent = rows.filter((r) => r.day <= today).slice(-3);
    const shortNights = recent.filter((r) => r.sleepSeconds && r.sleepSeconds <= SHORT_NIGHT_S).length;
    const repeated = short && shortNights >= 2;
    const pm = short && hour >= PM_HOUR;
    const points = short ? (repeated || pm ? 2 : 1) : 0;
    const note = repeated ? `${shortNights} noches cortas en 3 días` : pm ? 'Noche corta: por la tarde se nota más' : short ? 'Noche corta: mejor entrenar por la mañana' : 'Más de 6 h';
    signals.push({ key: 'sleep', when: 'noche', label: 'Sueño', value: fmtH(slept), points, note });
    sleepPts = points;
  }
  if (score != null) {
    const points = score < 60 ? 1 : 0;
    signals.push({ key: 'score', when: 'noche', label: 'Puntuación', value: `${score}/100`, points, note: points ? 'Mala según Garmin' : score >= 80 ? 'Buena según Garmin' : 'Aceptable según Garmin' });
    sleepPts = Math.max(sleepPts, points);
  }

  let hrvPts = 0;
  if (hrv?.avg != null) {
    const { avg, baselineLow, baselineHigh, weeklyAvg, status } = hrv;
    const low = status === 'LOW' || status === 'POOR';
    const under = baselineLow != null && (avg < baselineLow || (weeklyAvg != null && weeklyAvg < baselineLow));
    const points = low ? 2 : under ? 1 : 0;
    const range = baselineLow != null && baselineHigh != null ? ` (${baselineLow}–${baselineHigh} ms)` : '';
    const note = low ? 'Media semanal muy por debajo de lo normal' : under ? `Por debajo de tu rango${range}` : baselineLow != null ? `No está por debajo de tu rango${range}` : 'Garmin aún no tiene tu rango';
    signals.push({ key: 'hrv', when: 'noche', label: 'HRV', value: `${avg} ms`, points, note });
    hrvPts = points;
  }

  let energyPts = 0;
  const wake = row?.bodyBatteryAtWake ?? detail?.bodyBattery.atWake ?? null;
  if (wake != null) {
    const points = wake <= 25 ? 2 : wake <= 50 ? 1 : 0;
    signals.push({ key: 'wake', when: 'noche', label: 'Body Battery al despertar', value: `${wake}/100`, points, note: points === 2 ? 'Reserva muy baja' : points ? 'Reserva baja' : 'Has recargado bien' });
    energyPts = points;
  }
  const current = row?.bodyBatteryCurrent ?? null;
  if (current != null) {
    const points = current <= 25 ? 1 : 0;
    signals.push({ key: 'battery', when: 'dia', label: 'Body Battery ahora', value: `${current}/100`, points, note: points ? 'Reserva muy baja' : 'Reserva suficiente' });
    energyPts = Math.max(energyPts, points);
  }
  const stress = row?.stressAvg ?? null;
  // Garmin manda valores negativos cuando no ha podido medir.
  if (stress != null && stress >= 0) {
    const points = stress > 50 ? 1 : 0;
    signals.push({ key: 'stress', when: 'dia', label: 'Estrés de hoy', value: `${stress}/100`, points, note: points ? 'Medio o alto' : 'Bajo' });
    energyPts = Math.max(energyPts, points);
  }

  const total = sleepPts + hrvPts + energyPts;
  const level: Level = total >= 4 ? 'suave' : total >= 2 ? 'ajusta' : 'plan';
  return { ...ADVICE[level], signals };
}
