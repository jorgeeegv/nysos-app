import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { formatLog, formatSets, joinWeeks, parseLog, prescriptionToSets, splitWeeks, volumeOf } from './notation';
import { defaultSchedule, detectPlan } from './plan';
import { applyEdits, readSheet, writeEdits } from './xlsx';

const brief = (sets: ReturnType<typeof prescriptionToSets>) => sets.map((s) => `${s.weightKg ?? ''}x${s.reps || s.hint}${s.rpe == null ? '' : `@${s.rpe}`}`).join(' ');

describe('pauta del entrenador', () => {
  it.each([
    ['4x10', 10, 'x10@10 x10@10 x10@10 x10@10'],
    ['2x8x55', null, '55x8 55x8'],
    ['60x6 2x8x55', null, '60x6 55x8 55x8'],
    ['5x15-12-10-8-8', 10, 'x15@10 x12@10 x10@10 x8@10 x8@10'],
    ['1x8-10 2x12', 10, 'x8-10@10 x12@10 x12@10'],
    ['60xrpe 9 2x10x45', null, '60xRPE 9@9 45x10 45x10'],
    ['55x6 @7 50x8', null, '55x6@7 50x8'],
  ])('%s', (presc, rpe, expected) => {
    expect(brief(prescriptionToSets(presc, rpe))).toBe(expected);
  });
});

describe('registro', () => {
  it('lee pesos, repeticiones, RPE y nota', () => {
    const r = parseLog('60x6@7 55x8x8 @6 · cargó bien');
    expect(r?.note).toBe('cargó bien');
    expect(r?.sets.map((s) => [s.weightKg, s.reps, s.rpe])).toEqual([
      [60, '6', 7],
      [55, '8', 6],
      [55, '8', 6],
    ]);
  });

  it('reparte varias @ entre las series del grupo', () => {
    expect(parseLog('90x8x8x8 @9 @10 @10')?.sets.map((s) => s.rpe)).toEqual([9, 10, 10]);
  });

  it('admite peso corporal, decimales y rest-pause', () => {
    const r = parseLog('PCx12 22,5x10+3')!;
    expect(r.sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [null, '12'],
      [22.5, '10+3'],
    ]);
    expect(volumeOf(r.sets)).toBe(Math.round(22.5 * 13));
  });

  it('devuelve null con texto libre', () => {
    expect(parseLog('no pude hacerlo, molestia en el hombro')).toBeNull();
  });

  it('formatea agrupando y vuelve a leerse igual', () => {
    const text = formatSets([
      { weightKg: 60, reps: '6', rpe: 7 },
      { weightKg: 55, reps: '8', rpe: 6 },
      { weightKg: 55, reps: '8', rpe: 6 },
    ]);
    expect(text).toBe('60x6 @7 55x8x8 @6');
    expect(formatLog(parseLog(text)!.sets, 'ok')).toBe('60x6 @7 55x8x8 @6 · ok');
  });

  it('separa y une semanas', () => {
    expect(splitWeeks('55x8', [9, 10])).toEqual(['55x8', '']);
    expect(splitWeeks('S1: 55x8\nS2: 60x6', [9, 10])).toEqual(['55x8', '60x6']);
    expect(splitWeeks('Semana 10: 60x6', [9, 10])).toEqual(['', '60x6']);
    expect(joinWeeks(['55x8', '60x6'])).toBe('S1: 55x8\nS2: 60x6');
  });
});

/** .xlsx mínimo con la estructura del Excel del entrenador. */
function fixture(): Uint8Array {
  const strings = ['RUTINA ENTRENAMIENTO', 'Nombre: ATLETA', 'Semanas: SEMANA 9 Y 10', 'EJERCICIO', 'SERIES X REPETICIONES', 'RPE', 'Pesos  - Repeticiones - @', 'DÍA 1 - Pierna', 'Sentadilla', '3x8x100', '90x8x8@8', 'DÍA 2', 'Press banca', '4x10'];
  const s = (ref: string, i: number) => `<c r="${ref}" t="s" s="1"><v>${i}</v></c>`;
  const n = (ref: string, v: number) => `<c r="${ref}"><v>${v}</v></c>`;
  const rows = [
    `<row r="1">${s('C1', 0)}</row>`,
    `<row r="2">${s('C2', 1)}</row>`,
    `<row r="3">${s('C3', 2)}</row>`,
    `<row r="5">${s('C5', 3)}${s('D5', 4)}${s('E5', 5)}${s('F5', 4)}${s('G5', 5)}${s('I5', 6)}</row>`,
    `<row r="6">${s('B6', 7)}${s('C6', 8)}${s('D6', 9)}${s('F6', 9)}${s('I6', 10)}</row>`,
    `<row r="8">${s('B8', 11)}${s('C8', 12)}${s('D8', 13)}${n('E8', 10)}${s('F8', 13)}${n('G8', 10)}</row>`,
  ];
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="3" max="3" width="30" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><mergeCells count="1"><mergeCell ref="C1:G1"/></mergeCells></worksheet>`;
  const sst = `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${strings.map((t) => `<si><t>${t}</t></si>`).join('')}</sst>`;
  const styles = `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/></font><font><b/><sz val="12"/><color rgb="FFFF0000"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="0" borderId="0"/></cellXfs></styleSheet>`;
  return zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
    'xl/workbook.xml': strToU8(
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    'xl/worksheets/sheet1.xml': strToU8(sheet),
    'xl/sharedStrings.xml': strToU8(sst),
    'xl/styles.xml': strToU8(styles),
  });
}

describe('Excel', () => {
  it('detecta días, ejercicios, pautas por semana y celda de registro', () => {
    const plan = detectPlan(readSheet(fixture()));
    expect(plan).toMatchObject({ title: 'RUTINA ENTRENAMIENTO', athlete: 'ATLETA', weekNumbers: [9, 10] });
    expect(plan.days.map((d) => [d.label, d.subtitle])).toEqual([
      ['DÍA 1', 'Pierna'],
      ['DÍA 2', ''],
    ]);
    expect(plan.days[1]!.exercises[0]).toMatchObject({ name: 'Press banca', prescriptions: ['4x10', '4x10'], rpes: [10, 10], logRef: 'I8' });
  });

  it('lee estilos y combinadas', () => {
    const m = readSheet(fixture());
    expect(m.merges).toEqual([{ r1: 1, c1: 3, r2: 1, c2: 7 }]);
    expect(m.styles[1]).toMatchObject({ bold: true, size: 12, color: '#FF0000' });
    expect(m.colWidths[3]).toBe(30);
  });

  it('escribe solo las celdas cambiadas y conserva el resto', () => {
    const original = fixture();
    const out = writeEdits(original, { I6: 'S1: 90x8x8 @8\nS2: 95x8', I8: 'S1: 40x10', E8: 9 });
    const m = readSheet(out);
    expect(m.cells.get('I6')?.value).toBe('S1: 90x8x8 @8\nS2: 95x8');
    expect(m.cells.get('I6')?.style).not.toBe(1); // clonado con "ajustar texto"
    expect(m.styles[m.cells.get('I6')!.style]).toMatchObject({ bold: true, wrap: true });
    expect(m.cells.get('E8')?.value).toBe(9);
    expect(m.cells.get('C6')?.value).toBe('Sentadilla');
    expect(m.rowHeights[6]).toBeGreaterThan(15);
    expect(applyEdits(readSheet(original), { I8: 'x' }).cells.get('I8')?.value).toBe('x');
  });

  it('rechaza archivos que no son xlsx', () => {
    expect(() => readSheet(new Uint8Array([1, 2, 3]))).toThrow(/no es un Excel/);
  });

  it('horario por defecto de 4 días: lunes, martes, jueves y viernes', () => {
    expect(defaultSchedule(4)).toEqual([0, 1, null, 2, 3, null, null]);
  });
});

describe('entrenos recientes', () => {
  it('lista lo registrado en el Excel, del más reciente al más antiguo, sin fechas futuras', async () => {
    const { recentSessions } = await import('../model');
    const block = {
      id: 'b1',
      fileName: 'rutina.xlsx',
      importedAt: '2026-12-01T10:00:00Z',
      original: fixture(),
      edits: { I8: 'S1: 40x10x10\nS2: 42x10' },
      startDate: '2026-11-30',
      schedule: defaultSchedule(2),
      subtitles: {},
      sessions: { '0:0': { status: 'done' as const, performedOn: '2026-12-02' } },
    };
    const data = { version: 1 as const, blocks: [block], activeId: 'b1', supplements: [], intakes: {}, activities: [], activityLogs: [] };
    const recent = recentSessions(data, '2026-12-10');
    // Con 2 días, D2 va el jueves: S1 el 3 y S2 el 10 (hoy). D1 S1 se hizo el miércoles 2 (fecha real, no la prevista).
    expect(recent.map((r) => [r.day.label, r.week, r.date])).toEqual([
      ['DÍA 2', 1, '2026-12-10'],
      ['DÍA 2', 0, '2026-12-03'],
      ['DÍA 1', 0, '2026-12-02'],
    ]);
    expect(recent[2]).toMatchObject({ sets: 2, volume: 90 * 16, active: true });
    expect(recentSessions(data, '2026-12-09').map((r) => r.week)).toEqual([0, 0]);
  });
});
