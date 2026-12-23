import { exerciseKey, formatLog, joinWeeks, parseLog, prescriptionToSets, splitWeeks, volumeOf, weekTag } from './excel/notation';
import { defaultSchedule, detectPlan, type Plan, type PlanDay, type PlanExercise } from './excel/plan';
import { applyEdits, readSheet, writeEdits, type CellEdits, type SheetModel } from './excel/xlsx';
import { addDaysIso, mondayOf } from './dates';
import { ADVICE, type Level } from '../fitness/readiness';
import { guessGroups } from './muscles';
import type { SessionTime } from './timer';
import { adjustLog, pendingText, restoreLog } from './adjust';
import { sessionKey, update, updateBlock, type Adjustment, type ExerciseLog, type SessionState, type SetEntry, type StoredBlock, type TrainingData } from './store';

// ───────────────────────── bloque derivado del Excel ─────────────────────────

export type BlockView = { block: StoredBlock; base: SheetModel; model: SheetModel; plan: Plan };

const baseCache = new WeakMap<Uint8Array, SheetModel>();
const viewCache = new WeakMap<StoredBlock, BlockView>();

export function baseModel(original: Uint8Array): SheetModel {
  let m = baseCache.get(original);
  if (!m) baseCache.set(original, (m = readSheet(original)));
  return m;
}

/** Hoja con los cambios aplicados y plan detectado. Se cachea por versión del bloque (objeto inmutable). */
export function viewOf(block: StoredBlock): BlockView {
  let v = viewCache.get(block);
  if (v) return v;
  const base = baseModel(block.original);
  const model = applyEdits(base, block.edits);
  let plan: Plan;
  try {
    plan = detectPlan(model);
  } catch {
    plan = detectPlan(base); // una edición a mano rompió la estructura: se usa la del original
  }
  v = { block, base, model, plan };
  viewCache.set(block, v);
  return v;
}

/** Grupo escrito por el usuario o en el Excel. */
export const ownSubtitle = (block: StoredBlock, day: PlanDay) => block.subtitles[day.index] ?? day.subtitle;
/** Grupo que toca ese día; si nadie lo indica, se deduce de los ejercicios. */
export const subtitleOf = (block: StoredBlock, day: PlanDay) => ownSubtitle(block, day) || guessGroups(day.exercises.map((e) => e.name));
/** "DÍA 1" → "Día 1". */
export const dayName = (day: PlanDay) => day.label.charAt(0) + day.label.slice(1).toLowerCase();
export const dayTitle = (block: StoredBlock, day: PlanDay) => [dayName(day), subtitleOf(block, day)].filter(Boolean).join(' · ');

const cellText = (model: SheetModel, ref: string) => {
  const v = model.cells.get(ref)?.value;
  return v == null ? '' : String(v);
};

/** Lo registrado en el Excel para un ejercicio y semana. */
export const loggedText = (v: BlockView, ex: PlanExercise, week: number) => splitWeeks(cellText(v.model, ex.logRef), v.plan.weekNumbers)[week] ?? '';

export type SessionStatus = 'in_progress' | 'done' | null;

export function sessionStatus(v: BlockView, week: number, day: PlanDay): SessionStatus {
  const s = v.block.sessions[sessionKey(week, day.index)];
  if (s) return s.status;
  // Sin estado guardado: hecho si el Excel ya trae algo apuntado esa semana (p. ej. importado).
  return day.exercises.some((e) => loggedText(v, e, week)) ? 'done' : null;
}

/** Fecha prevista de un día del plan en una semana del bloque según el horario. */
export function scheduledDate(block: StoredBlock, week: number, dayIdx: number): string | null {
  const weekday = block.schedule.indexOf(dayIdx);
  return weekday < 0 ? null : addDaysIso(mondayOf(block.startDate), week * 7 + weekday);
}

/** Semana del bloque (0..n-1) en la que cae una fecha, o null si queda fuera. */
export function blockWeekOf(v: BlockView, iso: string): number | null {
  const diff = Math.round((Date.parse(mondayOf(iso)) - Date.parse(mondayOf(v.block.startDate))) / 864e5);
  const w = Math.floor(diff / 7);
  return w >= 0 && w < v.plan.weekNumbers.length ? w : null;
}

// ───────────────────────── importación ─────────────────────────

export function readExcel(bytes: Uint8Array) {
  const model = readSheet(bytes);
  return { model, plan: detectPlan(model) };
}

export function importBlock(fileName: string, bytes: Uint8Array, startDate: string, previous: StoredBlock | null) {
  const { plan } = readExcel(bytes);
  const id = `b${Date.now().toString(36)}`;
  // Si el bloque anterior tenía el mismo nº de días, se conservan horario y grupos musculares.
  const prevPlan = previous ? viewOf(previous).plan : null;
  const sameShape = prevPlan?.days.length === plan.days.length;
  const block: StoredBlock = {
    id,
    fileName,
    importedAt: new Date().toISOString(),
    original: bytes,
    edits: {},
    startDate,
    schedule: sameShape ? previous!.schedule : defaultSchedule(plan.days.length),
    subtitles: sameShape ? Object.fromEntries(plan.days.filter((d) => !d.subtitle && previous!.subtitles[d.index]).map((d) => [d.index, previous!.subtitles[d.index]!])) : {},
    sessions: {},
  };
  update((d) => ({ ...d, blocks: [...d.blocks, block], activeId: id }));
  return id;
}

// ───────────────────────── sesiones ─────────────────────────

export type Previous = { label: string; text: string; sets: SetEntry[] };

/** Si aquel día se bajó el peso por recuperación, la referencia sigue siendo el peso previsto, no el rebajado. */
export function plannedWeights(sets: SetEntry[], before: ExerciseLog | undefined): SetEntry[] {
  if (!before) return sets;
  return sets.map((s, i) => {
    const kg = before.sets[i]?.weightKg;
    return kg != null && s.weightKg != null && s.weightKg < kg ? { ...s, weightKg: kg } : s;
  });
}

/** Último registro del mismo ejercicio: semana anterior de este bloque o, si no hay, bloques anteriores. */
export function previousFor(data: TrainingData, v: BlockView, ex: PlanExercise, week: number): Previous | null {
  const day = v.plan.days.find((d) => d.exercises.some((e) => e.row === ex.row));
  for (let w = week - 1; w >= 0; w--) {
    const text = loggedText(v, ex, w);
    const before = day && v.block.sessions[sessionKey(w, day.index)]?.adjusted?.before[ex.row];
    if (text) return { label: weekTag(w), text, sets: plannedWeights(parseLog(text)?.sets ?? [], before) };
  }
  const key = exerciseKey(ex.name);
  const older = data.blocks.filter((b) => b.id !== v.block.id && b.importedAt < v.block.importedAt).sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  for (const b of older) {
    let ov: BlockView;
    try {
      ov = viewOf(b);
    } catch {
      continue;
    }
    for (let w = ov.plan.weekNumbers.length - 1; w >= 0; w--)
      for (const d of ov.plan.days)
        for (const e of d.exercises) {
          if (exerciseKey(e.name) !== key) continue;
          const text = loggedText(ov, e, w);
          if (text) return { label: 'Bloque anterior', text, sets: plannedWeights(parseLog(text)?.sets ?? [], b.sessions[sessionKey(w, d.index)]?.adjusted?.before[e.row]) };
        }
  }
  return null;
}

/** Estado inicial de un ejercicio en el registro: borrador, lo que ya hay en el Excel o la pauta. */
export function initialLog(v: BlockView, ex: PlanExercise, week: number, prev: Previous | null): ExerciseLog {
  const text = loggedText(v, ex, week);
  if (text) {
    const parsed = parseLog(text);
    return parsed ? { sets: parsed.sets, note: parsed.note, customText: null } : { sets: [], note: '', customText: text };
  }
  let sets: SetEntry[] = prescriptionToSets(ex.prescriptions[week] ?? '', ex.rpes[week] ?? null);
  if (!sets.length) sets = [{ weightKg: null, reps: '', rpe: ex.rpes[week] ?? null, done: false }];
  // Propone los kilos de la última vez en las series que la pauta no fija.
  if (prev?.sets.length) sets = sets.map((s, i) => ({ ...s, weightKg: s.weightKg ?? (prev.sets[i] ?? prev.sets.at(-1))!.weightKg }));
  return { sets, note: '', customText: null };
}

/** Series de cada ejercicio tal como se abrirían en la sesión: el borrador o la pauta con los kilos de la última vez. */
export function pendingLogs(data: TrainingData, v: BlockView, week: number, day: PlanDay): Record<number, ExerciseLog> {
  return v.block.sessions[sessionKey(week, day.index)]?.draft ?? Object.fromEntries(day.exercises.map((e) => [e.row, initialLog(v, e, week, previousFor(data, v, e, week))]));
}

/** Qué cambia en cada ejercicio con el ajuste (ya aplicado o por aplicar). */
export function readinessChanges(day: PlanDay, logs: Record<number, ExerciseLog>, level: Level, applied?: Adjustment) {
  return day.exercises.flatMap((e) => {
    const log = logs[e.row];
    if (!log) return [];
    const from = pendingText(applied ? restoreLog(log, applied.before[e.row]) : log);
    const to = pendingText(applied ? log : adjustLog(log, ADVICE[level]));
    return from && to && from !== to ? [{ row: e.row, name: e.name, from, to }] : [];
  });
}

export const exerciseText = (log: ExerciseLog) => (log.customText != null ? log.customText.replace(/\s+/g, ' ').trim() : formatLog(log.sets, log.note));

/** Quita de `edits` lo que coincide con el original para que "Cambios" muestre solo cambios reales. */
function setEdit(edits: CellEdits, base: SheetModel, ref: string, value: string | number | null) {
  const orig = base.cells.get(ref)?.value ?? null;
  const v = value === '' ? null : value;
  if (v === orig || (v != null && orig != null && String(v) === String(orig))) delete edits[ref];
  else edits[ref] = v;
}

const keepAdjusted = (a: Adjustment | null | undefined) => (a ? { adjusted: a } : {});

/** `adjusted`: undefined conserva el ajuste que hubiera; null lo quita. */
export function saveDraft(blockId: string, week: number, day: number, draft: Record<number, ExerciseLog>, adjusted?: Adjustment | null) {
  updateBlock(blockId, (b) => {
    const key = sessionKey(week, day);
    const prev = b.sessions[key];
    const { adjusted: before, ...rest } = prev ?? { status: 'in_progress' as const, performedOn: null };
    const next: SessionState = { ...rest, draft, ...keepAdjusted(adjusted === undefined ? before : adjusted) };
    return { ...b, sessions: { ...b.sessions, [key]: next } };
  });
}

/** Pone en marcha (o reinicia) el cronómetro de la sesión, que pasa a ser de hoy. */
export function startSession(blockId: string, week: number, day: number, today: string) {
  updateBlock(blockId, (b) => {
    const key = sessionKey(week, day);
    return { ...b, sessions: { ...b.sessions, [key]: { ...b.sessions[key], status: b.sessions[key]?.status ?? 'in_progress', performedOn: today, startedAt: Date.now() } } };
  });
}

/** Escribe lo registrado en la columna de registro del Excel (una línea por semana: "S2: 60x6 @7 · nota"). */
export function finishSession(v: BlockView, week: number, day: PlanDay, logs: Record<number, ExerciseLog>, performedOn: string, time?: SessionTime) {
  updateBlock(v.block.id, (b) => {
    const edits = { ...b.edits };
    const model = applyEdits(v.base, b.edits);
    for (const ex of day.exercises) {
      const log = logs[ex.row];
      if (!log) continue;
      const parts = splitWeeks(cellText(model, ex.logRef), v.plan.weekNumbers);
      const text = exerciseText(log);
      if (!text && !parts[week]) continue;
      parts[week] = text;
      setEdit(edits, v.base, ex.logRef, joinWeeks(parts) || null);
    }
    const key = sessionKey(week, day.index);
    const prev = b.sessions[key];
    // Al corregir un entreno ya guardado se conserva su duración.
    const kept = time ?? prev?.time;
    return { ...b, edits, sessions: { ...b.sessions, [key]: { status: 'done', performedOn, ...keepAdjusted(prev?.adjusted), ...(kept ? { time: kept } : {}) } } };
  });
}

export function clearSession(v: BlockView, week: number, day: PlanDay) {
  updateBlock(v.block.id, (b) => {
    const edits = { ...b.edits };
    const model = applyEdits(v.base, b.edits);
    for (const ex of day.exercises) {
      const parts = splitWeeks(cellText(model, ex.logRef), v.plan.weekNumbers);
      if (!parts[week]) continue;
      parts[week] = '';
      setEdit(edits, v.base, ex.logRef, joinWeeks(parts) || null);
    }
    const sessions = { ...b.sessions };
    delete sessions[sessionKey(week, day.index)];
    return { ...b, edits, sessions };
  });
}

/**
 * Cambia lo registrado de un ejercicio en una semana (su línea "S2: …" de la celda de registro).
 * Se puede editar siempre, también semanas pasadas: el Excel es la fuente de verdad.
 */
export function setWeekLog(v: BlockView, ex: PlanExercise, week: number, text: string) {
  updateBlock(v.block.id, (b) => {
    const edits = { ...b.edits };
    const model = applyEdits(v.base, b.edits);
    const parts = splitWeeks(cellText(model, ex.logRef), v.plan.weekNumbers);
    parts[week] = text.replace(/\s+/g, ' ').trim();
    setEdit(edits, v.base, ex.logRef, joinWeeks(parts) || null);
    return { ...b, edits };
  });
}

// ───────────────────────── Excel ─────────────────────────

export function setCell(v: BlockView, ref: string, value: string | null) {
  updateBlock(v.block.id, (b) => {
    const edits = { ...b.edits };
    if (value == null) delete edits[ref];
    else {
      const orig = v.base.cells.get(ref)?.value;
      const asNumber = typeof orig === 'number' && /^-?\d+(?:[.,]\d+)?$/.test(value.trim()) ? Number(value.trim().replace(',', '.')) : null;
      setEdit(edits, v.base, ref, asNumber ?? value.replace(/\s+$/g, ''));
    }
    return { ...b, edits };
  });
}

/** Genera el .xlsx (síncrono para poder compartirlo dentro del gesto del usuario en Safari). */
export function exportFile(block: StoredBlock): File {
  const bytes = writeEdits(block.original, block.edits);
  const name = block.fileName.replace(/\.xlsx$/i, '') + '.xlsx';
  return new File([bytes as Uint8Array<ArrayBuffer>], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ───────────────────────── resumen ─────────────────────────

export type DayPlanSlot = { date: string; weekday: number; week: number | null; day: PlanDay | null; status: SessionStatus };

export function weekSummary(data: TrainingData, v: BlockView | null, today: string) {
  const monday = mondayOf(today);
  const dates = Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
  const slots: DayPlanSlot[] = dates.map((date, weekday) => {
    const week = v ? blockWeekOf(v, date) : null;
    const dayIdx = v && week != null ? v.block.schedule[weekday] : null;
    const day = dayIdx != null && v ? (v.plan.days.find((d) => d.index === dayIdx) ?? null) : null;
    return { date, weekday, week, day, status: day && week != null ? sessionStatus(v!, week, day) : null };
  });

  // Entrenos de esta semana en cualquier bloque: por fecha real o, si no la tienen (importados), por horario.
  let done = 0;
  let sets = 0;
  let volume = 0;
  for (const b of data.blocks) {
    let bv: BlockView;
    try {
      bv = viewOf(b);
    } catch {
      continue;
    }
    for (let w = 0; w < bv.plan.weekNumbers.length; w++)
      for (const d of bv.plan.days) {
        const st = sessionStatus(bv, w, d);
        if (st !== 'done') continue;
        const when = b.sessions[sessionKey(w, d.index)]?.performedOn ?? scheduledDate(b, w, d.index);
        if (!when || when < monday || when > dates[6]!) continue;
        done++;
        for (const e of d.exercises) {
          const parsed = parseLog(loggedText(bv, e, w));
          if (!parsed) continue;
          sets += parsed.sets.filter((s) => s.done).length;
          volume += volumeOf(parsed.sets);
        }
      }
  }

  // Siguiente entreno pendiente del bloque en uso.
  let next: { week: number; day: PlanDay } | null = null;
  if (v)
    outer: for (let w = 0; w < v.plan.weekNumbers.length; w++)
      for (const d of v.plan.days)
        if (sessionStatus(v, w, d) !== 'done') {
          next = { week: w, day: d };
          break outer;
        }

  const supplements = data.supplements.map((s) => ({ ...s, taken: dates.map((d) => data.intakes[d]?.includes(s.id) ?? false) }));
  return { monday, dates, slots, next, stats: { planned: slots.filter((s) => s.day).length, done, sets, volume }, supplements };
}

export type RecentSession = {
  blockId: string;
  active: boolean;
  week: number;
  day: PlanDay;
  title: string;
  date: string | null;
  sets: number;
  volume: number;
  durationS: number | null;
};

/**
 * Entrenos ya registrados en el Excel (todos los bloques), del más reciente al más antiguo.
 * La fecha es la real si se registró en la app o, si vino ya escrito en el Excel, la prevista por horario.
 */
export function recentSessions(data: TrainingData, today: string, limit = 5): RecentSession[] {
  const activeId = (data.blocks.find((b) => b.id === data.activeId) ?? data.blocks.at(-1))?.id;
  const out: RecentSession[] = [];
  for (const b of data.blocks) {
    let bv: BlockView;
    try {
      bv = viewOf(b);
    } catch {
      continue;
    }
    for (let w = 0; w < bv.plan.weekNumbers.length; w++)
      for (const d of bv.plan.days) {
        if (sessionStatus(bv, w, d) !== 'done') continue;
        const date = b.sessions[sessionKey(w, d.index)]?.performedOn ?? scheduledDate(b, w, d.index);
        if (date && date > today) continue;
        let sets = 0;
        let volume = 0;
        for (const e of d.exercises) {
          const parsed = parseLog(loggedText(bv, e, w));
          if (!parsed) continue;
          sets += parsed.sets.filter((s) => s.done).length;
          volume += volumeOf(parsed.sets);
        }
        out.push({ blockId: b.id, active: b.id === activeId, week: w, day: d, title: dayTitle(b, d), date, sets, volume, durationS: b.sessions[sessionKey(w, d.index)]?.time?.durationS ?? null });
      }
  }
  // Más reciente primero; sin fecha al final, y a igualdad, el bloque más nuevo y la semana más alta.
  return out
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (b.r.date ?? '').localeCompare(a.r.date ?? '') || b.i - a.i)
    .slice(0, limit)
    .map(({ r }) => r);
}

export function blockStats(v: BlockView) {
  let done = 0;
  let sets = 0;
  let volume = 0;
  for (let w = 0; w < v.plan.weekNumbers.length; w++)
    for (const d of v.plan.days) {
      if (sessionStatus(v, w, d) === 'done') done++;
      for (const e of d.exercises) {
        const parsed = parseLog(loggedText(v, e, w));
        if (!parsed) continue;
        sets += parsed.sets.filter((s) => s.done).length;
        volume += volumeOf(parsed.sets);
      }
    }
  return { done, total: v.plan.days.length * v.plan.weekNumbers.length, sets, volume };
}

export function toggleIntake(day: string, supplementId: string) {
  update((d) => {
    const list = d.intakes[day] ?? [];
    const next = list.includes(supplementId) ? list.filter((x) => x !== supplementId) : [...list, supplementId];
    const intakes = { ...d.intakes };
    if (next.length) intakes[day] = next;
    else delete intakes[day];
    return { ...d, intakes };
  });
}

/** Texto para WhatsApp con lo registrado en un día. */
export function sessionShareText(v: BlockView, week: number, day: PlanDay, logs?: Record<number, ExerciseLog>): string {
  const lines = [`🏋️ ${dayTitle(v.block, day)} · ${weekTag(week)} (semana ${v.plan.weekNumbers[week]})`];
  for (const ex of day.exercises) {
    const text = logs?.[ex.row] ? exerciseText(logs[ex.row]!) : loggedText(v, ex, week);
    lines.push(`• ${ex.name}: ${text || '—'}`);
  }
  return lines.join('\n');
}
