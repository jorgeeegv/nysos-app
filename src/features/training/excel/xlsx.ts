import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { DOMParser, XMLSerializer, type Document, type Element } from '@xmldom/xmldom';

/**
 * Lectura/escritura mínima de .xlsx sin reconstruir el libro: al exportar solo se reescriben
 * las celdas cambiadas en el XML de la hoja, así se conserva tal cual el formato del entrenador
 * (estilos, combinadas, anchos, colores).
 */

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const MAX_UNZIPPED_BYTES = 50 * 1024 * 1024;

export type CellValue = string | number | null;
export type CellEdits = Record<string, CellValue>;

export type CellStyle = {
  bold?: boolean;
  italic?: boolean;
  size?: number;
  color?: string;
  fill?: string;
  hAlign?: string;
  vAlign?: string;
  wrap?: boolean;
  border?: { top?: string; right?: string; bottom?: string; left?: string };
};

export type Cell = { ref: string; row: number; col: number; value: CellValue; style: number };
export type Merge = { r1: number; c1: number; r2: number; c2: number };

export type SheetModel = {
  sheetName: string;
  cells: Map<string, Cell>;
  merges: Merge[];
  colWidths: Record<number, number>;
  rowHeights: Record<number, number>;
  defaultColWidth: number;
  defaultRowHeight: number;
  styles: CellStyle[];
  maxRow: number;
  maxCol: number;
};

export class XlsxError extends Error {}

// ───────────────────────── referencias A1 ─────────────────────────

export function parseRef(ref: string): { row: number; col: number } {
  const m = /^([A-Z]+)(\d+)$/.exec(ref.toUpperCase());
  if (!m) throw new XlsxError(`Referencia de celda no válida: ${ref}`);
  let col = 0;
  for (const ch of m[1]!) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { row: Number(m[2]), col };
}

export function toRef(col: number, row: number): string {
  let s = '';
  for (let n = col; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return `${s}${row}`;
}

// ───────────────────────── utilidades XML ─────────────────────────

const parseXml = (xml: string): Document => {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (!doc.documentElement) throw new XlsxError('XML no válido dentro del Excel');
  return doc;
};
const children = (el: Element | Document, local: string): Element[] =>
  Array.from(el.getElementsByTagNameNS(NS, local)) as unknown as Element[];
const child = (el: Element | Document, local: string): Element | undefined => children(el, local)[0];
const textOf = (el: Element | undefined): string => {
  if (!el) return '';
  // <si> / <is> pueden tener runs <r><t>; se ignoran los <rPh> (fonética).
  const ts = children(el, 't').filter((t) => (t.parentNode as Element | null)?.localName !== 'rPh');
  return ts.map((t) => t.textContent ?? '').join('');
};

type Package = { files: Record<string, Uint8Array>; sheetPath: string; sheetName: string };

function openPackage(bytes: Uint8Array): Package {
  let files: Record<string, Uint8Array>;
  try {
    let total = 0;
    files = unzipSync(bytes, {
      filter: (f) => {
        total += f.originalSize;
        if (total > MAX_UNZIPPED_BYTES) throw new XlsxError('El Excel es demasiado grande');
        return true;
      },
    });
  } catch (e) {
    if (e instanceof XlsxError) throw e;
    throw new XlsxError('El archivo no es un Excel .xlsx válido');
  }
  const read = (p: string) => (files[p] ? strFromU8(files[p]) : null);
  const workbook = read('xl/workbook.xml');
  if (!workbook) throw new XlsxError('El archivo no es un Excel .xlsx válido');
  const wb = parseXml(workbook);
  const sheet = child(wb, 'sheet');
  if (!sheet) throw new XlsxError('El Excel no tiene hojas');
  const rid = sheet.getAttributeNS(NS_REL, 'id') ?? sheet.getAttribute('r:id');
  const rels = parseXml(read('xl/_rels/workbook.xml.rels') ?? '<Relationships/>');
  const rel = (Array.from(rels.getElementsByTagNameNS(NS_PKG_REL, 'Relationship')) as unknown as Element[]).find(
    (r) => r.getAttribute('Id') === rid,
  );
  const target = rel?.getAttribute('Target') ?? 'worksheets/sheet1.xml';
  const sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  if (!files[sheetPath]) throw new XlsxError('No encuentro la primera hoja del Excel');
  return { files, sheetPath, sheetName: sheet.getAttribute('name') ?? 'Hoja1' };
}

// ───────────────────────── estilos ─────────────────────────

const INDEXED: Record<number, string> = { 8: '#000000', 9: '#FFFFFF', 10: '#FF0000', 11: '#00FF00', 12: '#0000FF', 13: '#FFFF00', 64: '#000000' };

function colorOf(el: Element | undefined, theme: string[]): string | undefined {
  if (!el) return undefined;
  const rgb = el.getAttribute('rgb');
  if (rgb && rgb.length >= 6) return `#${rgb.slice(-6)}`;
  const idx = el.getAttribute('indexed');
  if (idx) return INDEXED[Number(idx)];
  const th = el.getAttribute('theme');
  if (th != null && theme[Number(th)]) {
    const base = theme[Number(th)]!;
    const tint = Number(el.getAttribute('tint') ?? 0);
    return tint ? applyTint(base, tint) : base;
  }
  return undefined;
}

function applyTint(hex: string, tint: number): string {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const out = ch.map((c) => Math.round(tint < 0 ? c * (1 + tint) : c + (255 - c) * tint));
  return `#${out.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function readTheme(files: Record<string, Uint8Array>): string[] {
  const f = files['xl/theme/theme1.xml'];
  if (!f) return [];
  const doc = parseXml(strFromU8(f));
  const scheme = doc.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'clrScheme')[0] as unknown as Element | undefined;
  if (!scheme) return [];
  // Orden de índices de tema en Excel: lt1, dk1, lt2, dk2, accent1..6
  const order = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
  return order.map((name) => {
    const node = Array.from(scheme.childNodes).find((n) => (n as Element).localName === name) as Element | undefined;
    const c = node && (Array.from(node.childNodes).find((n) => (n as Element).nodeType === 1) as Element | undefined);
    const v = c?.getAttribute('val') ?? c?.getAttribute('lastClr');
    return v ? `#${v}` : '';
  });
}

function readStyles(files: Record<string, Uint8Array>): CellStyle[] {
  const f = files['xl/styles.xml'];
  if (!f) return [{}];
  const theme = readTheme(files);
  const doc = parseXml(strFromU8(f));
  const fonts = children(child(doc, 'fonts') ?? doc, 'font').map((font) => ({
    bold: Boolean(child(font, 'b')) && child(font, 'b')!.getAttribute('val') !== '0',
    italic: Boolean(child(font, 'i')) && child(font, 'i')!.getAttribute('val') !== '0',
    size: Number(child(font, 'sz')?.getAttribute('val') ?? 11),
    color: colorOf(child(font, 'color'), theme),
  }));
  const fills = children(child(doc, 'fills') ?? doc, 'fill').map((fill) => {
    const p = child(fill, 'patternFill');
    return p && p.getAttribute('patternType') === 'solid' ? colorOf(child(p, 'fgColor'), theme) : undefined;
  });
  const borders = children(child(doc, 'borders') ?? doc, 'border').map((b) => {
    const side = (name: string) => {
      const el = child(b, name);
      const style = el?.getAttribute('style');
      if (!el || !style) return undefined;
      const width = style === 'thick' ? 3 : style.startsWith('medium') ? 2 : 1;
      const kind = style.includes('dash') ? 'dashed' : style === 'dotted' || style === 'hair' ? 'dotted' : style === 'double' ? 'double' : 'solid';
      return `${style === 'double' ? 3 : width}px ${kind} ${colorOf(child(el, 'color'), theme) ?? '#000000'}`;
    };
    return { top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left') };
  });
  const xfs = children(child(doc, 'cellXfs') ?? doc, 'xf');
  if (!xfs.length) return [{}];
  return xfs.map((xf) => {
    const font = fonts[Number(xf.getAttribute('fontId') ?? 0)];
    const align = child(xf, 'alignment');
    const style: CellStyle = {
      ...(font?.bold ? { bold: true } : {}),
      ...(font?.italic ? { italic: true } : {}),
      size: font?.size ?? 11,
      ...(font?.color ? { color: font.color } : {}),
      ...(fills[Number(xf.getAttribute('fillId') ?? 0)] ? { fill: fills[Number(xf.getAttribute('fillId') ?? 0)] } : {}),
      border: borders[Number(xf.getAttribute('borderId') ?? 0)] ?? {},
    };
    if (align?.getAttribute('horizontal')) style.hAlign = align.getAttribute('horizontal')!;
    if (align?.getAttribute('vertical')) style.vAlign = align.getAttribute('vertical')!;
    if (align?.getAttribute('wrapText') === '1') style.wrap = true;
    return style;
  });
}

// ───────────────────────── lectura ─────────────────────────

export function readSheet(bytes: Uint8Array): SheetModel {
  const pkg = openPackage(bytes);
  const sst = pkg.files['xl/sharedStrings.xml'] ? children(parseXml(strFromU8(pkg.files['xl/sharedStrings.xml'])), 'si').map((si) => textOf(si)) : [];
  const doc = parseXml(strFromU8(pkg.files[pkg.sheetPath]!));
  const cells = new Map<string, Cell>();
  const rowHeights: Record<number, number> = {};
  let maxRow = 0;
  let maxCol = 0;

  for (const row of children(doc, 'row')) {
    const r = Number(row.getAttribute('r'));
    if (row.getAttribute('ht') && row.getAttribute('customHeight') === '1') rowHeights[r] = Number(row.getAttribute('ht'));
    for (const c of children(row, 'c')) {
      const ref = c.getAttribute('r');
      if (!ref) continue;
      const { col } = parseRef(ref);
      const t = c.getAttribute('t');
      const raw = child(c, 'v')?.textContent ?? null;
      let value: CellValue = null;
      if (t === 's') value = raw == null ? null : (sst[Number(raw)] ?? '');
      else if (t === 'inlineStr') value = textOf(child(c, 'is'));
      else if (t === 'str' || t === 'e') value = raw;
      else if (t === 'b') value = raw === '1' ? 'VERDADERO' : 'FALSO';
      else if (raw != null && raw !== '') value = Number(raw);
      if (value === '') value = null;
      cells.set(ref, { ref, row: r, col, value, style: Number(c.getAttribute('s') ?? 0) });
      if (value != null) {
        maxRow = Math.max(maxRow, r);
        maxCol = Math.max(maxCol, col);
      }
    }
  }

  const merges: Merge[] = [];
  for (const m of children(doc, 'mergeCell')) {
    const [a, b] = (m.getAttribute('ref') ?? '').split(':');
    if (!a || !b) continue;
    const p = parseRef(a);
    const q = parseRef(b);
    merges.push({ r1: p.row, c1: p.col, r2: q.row, c2: q.col });
    maxRow = Math.max(maxRow, q.row);
    maxCol = Math.max(maxCol, q.col);
  }

  const colWidths: Record<number, number> = {};
  for (const col of children(doc, 'col')) {
    const width = Number(col.getAttribute('width'));
    for (let n = Number(col.getAttribute('min')); n <= Math.min(Number(col.getAttribute('max')), 200); n++) colWidths[n] = width;
  }
  const fmt = child(doc, 'sheetFormatPr');

  return {
    sheetName: pkg.sheetName,
    cells,
    merges,
    colWidths,
    rowHeights,
    defaultColWidth: Number(fmt?.getAttribute('defaultColWidth') ?? 8.43),
    defaultRowHeight: Number(fmt?.getAttribute('defaultRowHeight') ?? 15),
    styles: readStyles(pkg.files),
    maxRow,
    maxCol,
  };
}

/** Modelo con los cambios aplicados (para detectar el plan y para pintarlo). */
export function applyEdits(model: SheetModel, edits: CellEdits): SheetModel {
  const cells = new Map(model.cells);
  let { maxRow, maxCol } = model;
  for (const [ref, raw] of Object.entries(edits)) {
    const { row, col } = parseRef(ref);
    const value = raw === '' ? null : raw;
    cells.set(ref, { ref, row, col, value, style: cells.get(ref)?.style ?? 0 });
    if (value != null) {
      maxRow = Math.max(maxRow, row);
      maxCol = Math.max(maxCol, col);
    }
  }
  return { ...model, cells, maxRow, maxCol };
}

// ───────────────────────── escritura ─────────────────────────

// eslint-disable-next-line no-control-regex -- caracteres prohibidos en XML 1.0
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

function rowEl(doc: Document, sheetData: Element, r: number): Element {
  let before: Element | null = null;
  for (const row of children(sheetData, 'row')) {
    const n = Number(row.getAttribute('r'));
    if (n === r) return row;
    if (n > r) {
      before = row;
      break;
    }
  }
  const el = doc.createElementNS(NS, 'row');
  el.setAttribute('r', String(r));
  sheetData.insertBefore(el, before);
  return el;
}

function cellEl(doc: Document, row: Element, ref: string, col: number): Element {
  let before: Element | null = null;
  for (const c of children(row, 'c')) {
    const r = c.getAttribute('r');
    if (r === ref) return c;
    if (r && parseRef(r).col > col) {
      before = c;
      break;
    }
  }
  const el = doc.createElementNS(NS, 'c');
  el.setAttribute('r', ref);
  row.insertBefore(el, before);
  return el;
}

/**
 * Devuelve el .xlsx original con las celdas editadas. Los textos se escriben como inlineStr
 * (no hace falta tocar sharedStrings.xml) y las filas con varias líneas crecen para que se lean.
 */
export function writeEdits(original: Uint8Array, edits: CellEdits): Uint8Array {
  const pkg = openPackage(original);
  const doc = parseXml(strFromU8(pkg.files[pkg.sheetPath]!));
  const ws = doc.documentElement!;
  let sheetData = child(doc, 'sheetData');
  if (!sheetData) {
    sheetData = doc.createElementNS(NS, 'sheetData');
    ws.appendChild(sheetData);
  }
  const model = readSheet(original);
  const grow = new Map<number, number>();
  const wrap = wrapStyles(pkg.files);

  for (const [ref, value] of Object.entries(edits)) {
    const { row, col } = parseRef(ref);
    const c = cellEl(doc, rowEl(doc, sheetData, row), ref, col);
    while (c.firstChild) c.removeChild(c.firstChild);
    c.removeAttribute('t');
    if (value == null || value === '') continue;
    if (typeof value === 'number') {
      const v = doc.createElementNS(NS, 'v');
      v.textContent = String(value);
      c.appendChild(v);
      continue;
    }
    const text = value.replace(INVALID_XML, '');
    c.setAttribute('t', 'inlineStr');
    const is = doc.createElementNS(NS, 'is');
    const t = doc.createElementNS(NS, 't');
    t.setAttribute('xml:space', 'preserve');
    t.textContent = text;
    is.appendChild(t);
    c.appendChild(is);
    const lines = text.split('\n').length;
    if (lines > 1) {
      c.setAttribute('s', String(wrap.indexFor(Number(c.getAttribute('s') ?? 0))));
      const size = model.styles[model.cells.get(ref)?.style ?? 0]?.size ?? 11;
      const needed = Math.ceil(lines * Math.max(15, size * 1.32));
      if (needed > (model.rowHeights[row] ?? model.defaultRowHeight)) grow.set(row, Math.max(grow.get(row) ?? 0, needed));
    }
  }
  for (const [r, ht] of grow) {
    const row = rowEl(doc, sheetData, r);
    row.setAttribute('ht', String(ht));
    row.setAttribute('customHeight', '1');
  }

  const out: Zippable = {};
  for (const [path, data] of Object.entries(pkg.files)) out[path] = data;
  out[pkg.sheetPath] = strToU8(new XMLSerializer().serializeToString(doc));
  const styles = wrap.serialize();
  if (styles) out['xl/styles.xml'] = styles;
  return zipSync(out, { level: 6 });
}

/** Clona estilos de celda añadiendo "ajustar texto" para que las celdas con varias líneas se vean enteras. */
function wrapStyles(files: Record<string, Uint8Array>) {
  const f = files['xl/styles.xml'];
  const doc = f ? parseXml(strFromU8(f)) : null;
  const cellXfs = doc ? child(doc, 'cellXfs') : undefined;
  const xfs = cellXfs ? children(cellXfs, 'xf') : [];
  const cache = new Map<number, number>();
  let changed = false;
  return {
    indexFor(style: number): number {
      const base = xfs[style];
      if (!doc || !cellXfs || !base) return style;
      if (child(base, 'alignment')?.getAttribute('wrapText') === '1') return style;
      const hit = cache.get(style);
      if (hit != null) return hit;
      const clone = base.cloneNode(true) as Element;
      let align = child(clone, 'alignment');
      if (!align) {
        align = doc.createElementNS(NS, 'alignment');
        clone.insertBefore(align, clone.firstChild);
      }
      align.setAttribute('wrapText', '1');
      if (!align.getAttribute('vertical')) align.setAttribute('vertical', 'top');
      clone.setAttribute('applyAlignment', '1');
      cellXfs.appendChild(clone);
      xfs.push(clone);
      cellXfs.setAttribute('count', String(xfs.length));
      cache.set(style, xfs.length - 1);
      changed = true;
      return xfs.length - 1;
    },
    serialize: () => (doc && changed ? strToU8(new XMLSerializer().serializeToString(doc)) : null),
  };
}

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
