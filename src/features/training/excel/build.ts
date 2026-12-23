import { strToU8, zipSync } from 'fflate';
import { prescriptionToSets } from './notation';
import type { Plan } from './plan';
import { toRef } from './xlsx';

/**
 * Rutina creada en la app. Se convierte en un .xlsx con la misma estructura que `detectPlan` reconoce,
 * así registro, historial y exportación funcionan igual que con un Excel importado.
 */
export type RoutineExercise = {
  name: string;
  sets: number;
  /** "10" o un rango "8-10". */
  reps: string;
  rpe: number | null;
  /** Pauta en notación libre ("60x6 2x8x55") cuando no cabe en series × repeticiones. Manda sobre `sets` y `reps`. */
  custom?: string;
};
export type RoutineDay = { focus: string; exercises: RoutineExercise[] };
export type Routine = { name: string; weeks: number; days: RoutineDay[] };

export const MAX_WEEKS = 12;
export const MAX_DAYS = 7;

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
export const prescriptionOf = (e: RoutineExercise) => clean(e.custom ?? `${e.sets}x${e.reps.replace(/\s/g, '')}`);

function validReps(e: RoutineExercise) {
  if (e.custom != null) return prescriptionToSets(e.custom, null).length > 0;
  const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(e.reps.replace(/\s/g, ''));
  return Boolean(m && Number(m[1]) > 0 && (m[2] == null || Number(m[1]) < Number(m[2])));
}

/** Primer problema que impide crear la rutina, o null si está completa. */
export function routineError(r: Routine): string | null {
  if (!clean(r.name)) return 'Ponle un nombre a la rutina';
  for (const [i, d] of r.days.entries()) {
    if (!d.exercises.length) return `Añade algún ejercicio al día ${i + 1}`;
    for (const e of d.exercises) {
      if (!clean(e.name)) return `Hay un ejercicio sin nombre en el día ${i + 1}`;
      if (!validReps(e)) return `Revisa las repeticiones de ${clean(e.name)}: un número (10) o un rango (8-10)`;
    }
  }
  return r.days.length ? null : 'Añade al menos un día';
}

/** Copia editable de un plan (pauta de su última semana) para preparar el siguiente bloque. */
export function routineFromPlan(plan: Plan, subtitles: Record<number, string> = {}): Routine {
  const last = plan.weekNumbers.length - 1;
  return {
    name: clean(plan.title.replace(/^rutina\s*/i, '')),
    weeks: Math.min(plan.weekNumbers.length, MAX_WEEKS),
    days: plan.days.slice(0, MAX_DAYS).map((d) => ({
      focus: subtitles[d.index] ?? d.subtitle,
      exercises: d.exercises.map((e) => {
        const text = clean(e.prescriptions[last] || e.prescriptions.find(Boolean) || '');
        const rpe = e.rpes[last] ?? null;
        const m = /^([1-6])\s*x\s*(\d+|\d+-\d+)$/i.exec(text);
        const simple: RoutineExercise = { name: e.name, sets: m ? Number(m[1]) : 3, reps: m ? m[2]! : '', rpe };
        return !text || (m && validReps(simple)) ? simple : { ...simple, custom: text };
      }),
    })),
  };
}

// ───────────────────────── .xlsx ─────────────────────────

// eslint-disable-next-line no-control-regex -- caracteres prohibidos en XML 1.0
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
const esc = (s: string) => s.replace(INVALID_XML, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';

const STYLE = { text: 1, title: 2, head: 3, day: 4, center: 5 } as const;
const DAY_COL = 2;
const NAME_COL = 3;
const HEAD_ROW = 4;

export function buildRoutineXlsx(r: Routine): { fileName: string; bytes: Uint8Array } {
  const weeks = Math.min(Math.max(Math.trunc(r.weeks), 1), MAX_WEEKS);
  const logCol = NAME_COL + weeks * 2 + 1;
  const rows = new Map<number, string[]>();
  const put = (col: number, row: number, value: string | number, style: number) => {
    const ref = toRef(col, row);
    const cell = typeof value === 'number' ? `<c r="${ref}" s="${style}"><v>${value}</v></c>` : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
    rows.set(row, [...(rows.get(row) ?? []), cell]);
  };

  const nums = Array.from({ length: weeks }, (_, i) => i + 1);
  const label = weeks === 1 ? '1' : `${nums.slice(0, -1).join(', ')} Y ${weeks}`;
  put(NAME_COL, 1, `RUTINA ${clean(r.name)}`, STYLE.title);
  put(NAME_COL, 2, `Semanas: SEMANA ${label}`, STYLE.text);
  put(NAME_COL, HEAD_ROW, 'EJERCICIO', STYLE.head);
  for (let w = 0; w < weeks; w++) {
    put(NAME_COL + 1 + w * 2, HEAD_ROW, 'SERIES X REPETICIONES', STYLE.head);
    put(NAME_COL + 2 + w * 2, HEAD_ROW, 'RPE', STYLE.head);
  }
  put(logCol, HEAD_ROW, 'Pesos - Repeticiones - @', STYLE.head);

  let row = HEAD_ROW + 1;
  r.days.forEach((d, i) => {
    const focus = clean(d.focus);
    d.exercises.forEach((e, k) => {
      if (k === 0) put(DAY_COL, row, `DÍA ${i + 1}${focus ? ` - ${focus}` : ''}`, STYLE.day);
      put(NAME_COL, row, clean(e.name), STYLE.text);
      for (let w = 0; w < weeks; w++) {
        put(NAME_COL + 1 + w * 2, row, prescriptionOf(e), STYLE.center);
        if (e.rpe != null) put(NAME_COL + 2 + w * 2, row, e.rpe, STYLE.center);
      }
      put(logCol, row, '', STYLE.text);
      row++;
    });
    row++; // fila en blanco entre días
  });

  const width = (from: number, to: number, w: number) => `<col min="${from}" max="${to}" width="${w}" customWidth="1"/>`;
  const weekCols = nums.map((_, w) => width(NAME_COL + 1 + w * 2, NAME_COL + 1 + w * 2, 24) + width(NAME_COL + 2 + w * 2, NAME_COL + 2 + w * 2, 7)).join('');
  const sheetData = [...rows].map(([n, cells]) => `<row r="${n}">${cells.join('')}</row>`).join('');
  const align = (h: string) => `<alignment horizontal="${h}" vertical="center" wrapText="1"/>`;

  const files: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="Rutina" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}"><sheetFormatPr defaultRowHeight="18"/><cols>${width(1, 1, 3)}${width(DAY_COL, DAY_COL, 22)}${width(NAME_COL, NAME_COL, 34)}${weekCols}${width(logCol, logCol, 44)}</cols><sheetData>${sheetData}</sheetData></worksheet>`,
    'xl/styles.xml': `<styleSheet xmlns="${MAIN}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFD60A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D0CC"/></left><right style="thin"><color rgb="FFD0D0CC"/></right><top style="thin"><color rgb="FFD0D0CC"/></top><bottom style="thin"><color rgb="FFD0D0CC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${align('left')}</xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align('center')}</xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${align('left')}</xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${align('center')}</xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(XML + xml)])));
  // Sin caracteres que los sistemas de archivos no admiten.
  const safe = clean(r.name).replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
  return { fileName: `Rutina ${safe}.xlsx`, bytes };
}
