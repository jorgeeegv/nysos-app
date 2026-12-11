import { toRef, XlsxError, type SheetModel } from './xlsx';

/**
 * Detecta la rutina dentro de la hoja del entrenador:
 *   - cabecera "EJERCICIO" y, en su fila (o la siguiente), una columna "SERIES X REPETICIONES"
 *     por semana, cada una seguida de su "RPE", y la columna "Pesos - Repeticiones - @" (registro).
 *   - "DÍA n" a la izquierda de los ejercicios marca dónde empieza cada día.
 *   - "RUTINA…", "Nombre: …" y "Semanas: SEMANA 9 Y 10" son opcionales.
 */

export type PlanExercise = {
  row: number;
  name: string;
  /** Pauta por semana del bloque. */
  prescriptions: string[];
  rpes: (number | null)[];
  logRef: string;
};

export type PlanDay = { index: number; label: string; subtitle: string; exercises: PlanExercise[] };

export type Plan = {
  title: string;
  athlete: string;
  weeksLabel: string;
  /** Números de semana del entrenador (p. ej. [9, 10]); su longitud es el nº de semanas del bloque. */
  weekNumbers: number[];
  days: PlanDay[];
};

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

function text(model: SheetModel, col: number, row: number): string {
  const v = model.cells.get(toRef(col, row))?.value;
  return v == null ? '' : String(v).trim();
}

function num(model: SheetModel, col: number, row: number): number | null {
  const v = model.cells.get(toRef(col, row))?.value;
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && /^\d+(?:[.,]\d+)?$/.test(v.trim())) return Number(v.trim().replace(',', '.'));
  return null;
}

function splitDayLabel(raw: string): { label: string; subtitle: string } {
  const m = /^\s*(D[IÍ]A\s*\d+)\s*[-–—:·.,/|]*\s*([\s\S]*)$/i.exec(raw);
  if (!m) return { label: raw.trim(), subtitle: '' };
  return {
    label: m[1]!.replace(/\s+/g, ' ').toUpperCase().replace('DIA', 'DÍA'),
    subtitle: m[2]!.replace(/\s+/g, ' ').replace(/^\(|\)$/g, '').trim(),
  };
}

export function detectPlan(model: SheetModel): Plan {
  const strings = [...model.cells.values()].filter((c) => typeof c.value === 'string');
  const find = (pred: (v: string) => boolean) => strings.find((c) => pred(norm(String(c.value))));

  const header = find((v) => v === 'EJERCICIO' || v === 'EJERCICIOS');
  if (!header) throw new XlsxError('No encuentro la cabecera "EJERCICIO" en el Excel');
  const nameCol = header.col;
  const headerCells = strings.filter((c) => c.row === header.row || c.row === header.row + 1).sort((a, b) => a.col - b.col);
  const seriesCols = headerCells.filter((c) => norm(String(c.value)).startsWith('SERIES')).map((c) => c.col);
  const rpeCols = headerCells.filter((c) => norm(String(c.value)) === 'RPE').map((c) => c.col);
  if (!seriesCols.length) seriesCols.push(nameCol + 4);

  const prescCols = seriesCols;
  const rpeFor = prescCols.map((col, i) => {
    const next = prescCols[i + 1] ?? Infinity;
    return rpeCols.find((r) => r > col && r < next) ?? null;
  });
  const logHeader =
    headerCells.find((c) => norm(String(c.value)).startsWith('PESOS')) ??
    find((v) => v.startsWith('PESOS') && v.includes('REPETICIONES')) ??
    find((v) => v === 'FEEDBACK');
  const logCol = logHeader?.col ?? Math.max(...prescCols, ...rpeCols) + 2;

  const dayCells = strings.filter((c) => c.col < nameCol && /^DIA\s*\d+/.test(norm(String(c.value)))).sort((a, b) => a.row - b.row);
  if (!dayCells.length) throw new XlsxError('No encuentro los días ("DÍA 1", "DÍA 2"…) en el Excel');
  const lastRow = Math.max(model.maxRow, ...dayCells.map((c) => c.row));

  const days: PlanDay[] = dayCells
    .map((cell, i) => {
      const end = i + 1 < dayCells.length ? dayCells[i + 1]!.row - 1 : lastRow;
      const exercises: PlanExercise[] = [];
      for (let row = Math.max(cell.row, header.row + 1); row <= end; row++) {
        const name = text(model, nameCol, row);
        if (!name || norm(name) === 'EJERCICIO') continue;
        exercises.push({
          row,
          name: name.replace(/\s+/g, ' '),
          prescriptions: prescCols.map((c) => text(model, c, row)),
          rpes: rpeFor.map((c) => (c == null ? null : num(model, c, row))),
          logRef: toRef(logCol, row),
        });
      }
      return { index: i, ...splitDayLabel(String(cell.value)), exercises };
    })
    .filter((d) => d.exercises.length)
    .map((d, i) => ({ ...d, index: i }));
  if (!days.length) throw new XlsxError('Los días del Excel no tienen ejercicios');

  const afterColon = (v: unknown) => String(v ?? '').replace(/^[^:]*:\s*/, '').trim();
  const title = find((v) => v.startsWith('RUTINA'));
  const athlete = find((v) => v.startsWith('NOMBRE'));
  const weeks = find((v) => v.startsWith('SEMANAS') || v.startsWith('SEMANA '));
  const weeksLabel = weeks ? afterColon(weeks.value) : '';
  const found = (weeksLabel.match(/\d+/g) ?? []).map(Number);
  const n = prescCols.length;
  const weekNumbers = Array.from({ length: n }, (_, i) => (found[i] != null ? found[i]! : (found[0] ?? 1) + i));

  return {
    title: title ? String(title.value).trim() : 'Rutina',
    athlete: athlete ? afterColon(athlete.value) : '',
    weeksLabel: weeksLabel || weekNumbers.map((w) => `SEMANA ${w}`).join(' Y '),
    weekNumbers,
    days,
  };
}

/** Horario por defecto (lunes = 0) según nº de días: 4 días → L, M, J, V. */
export function defaultSchedule(dayCount: number): (number | null)[] {
  const slots: Record<number, number[]> = {
    1: [0],
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 3, 4],
    6: [0, 1, 2, 3, 4, 5],
    7: [0, 1, 2, 3, 4, 5, 6],
  };
  const out: (number | null)[] = Array(7).fill(null);
  (slots[Math.min(Math.max(dayCount, 1), 7)] ?? []).forEach((weekday, day) => (out[weekday] = day));
  return out;
}
