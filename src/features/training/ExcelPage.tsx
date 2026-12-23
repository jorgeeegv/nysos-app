import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useBlockView } from './TrainingLayout';
import { blockStats, exportFile, setCell, type BlockView } from './model';
import { toRef, type CellStyle, type SheetModel } from './excel/xlsx';
import { downloadFile, shareFile } from './share';
import { Icon, Sheet, toast } from './ui';
import { SubHeader } from '../../ui/Tile';

type Zoom = 'fit' | 'half' | 'full';
const colPx = (w: number) => Math.round(w * 7 + 5);
const rowPx = (h: number) => Math.round((h * 4) / 3);

export function ExcelPage() {
  const { view } = useBlockView();
  const { block, base, model } = view;
  const [zoom, setZoom] = useState<Zoom>('fit');
  const [editable, setEditable] = useState(false);
  const [highlight, setHighlight] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [frameWidth, setFrameWidth] = useState(360);
  const stats = blockStats(view);
  const complete = stats.done === stats.total;

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFrameWidth(el.clientWidth - 2));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = sheetWidth(model);
  const scale = zoom === 'full' ? 1 : zoom === 'half' ? 0.55 : Math.min(1, frameWidth / width);
  const changes = Object.entries(block.edits).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));

  // El archivo se genera en el mismo clic (síncrono): Safari solo deja compartir dentro del gesto.
  async function share() {
    try {
      const r = await shareFile(exportFile(block));
      if (r === 'downloaded') toast('Este navegador no comparte archivos: se ha descargado para adjuntarlo en WhatsApp');
    } catch {
      toast('No se ha podido compartir el archivo');
    }
  }

  return (
    <section className="stack">
      <SubHeader back={{ to: '/fitness' }} backLabel="Fitness" eyebrow={complete ? 'Bloque completo' : `${stats.done} de ${stats.total} entrenos registrados`} title="Excel" />
      <p className="muted small break">{block.fileName} · Toca “Editar celdas” para cambiar cualquier celda, también de días ya pasados.</p>

      <div className="row between wrap">
        <div className="segmented-pill" role="group" aria-label="Zoom">
          {(
            [
              ['fit', 'Entera'],
              ['half', '55%'],
              ['full', '100%'],
            ] as const
          ).map(([z, label]) => (
            <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className={`small ${editable ? 'primary' : ''}`} aria-pressed={editable} onClick={() => setEditable((v) => !v)}>
          {editable ? 'Toca una celda' : 'Editar celdas'}
        </button>
      </div>

      <div className="sheet-frame" ref={frame}>
        <div style={{ zoom: scale } as CSSProperties}>
          <SheetTable view={view} highlight={highlight} editable={editable} onCell={setEditing} />
        </div>
      </div>

      <details className="card changes">
        <summary>
          Cambios respecto al original ({changes.length})
          <button
            type="button"
            className="small"
            aria-pressed={highlight}
            onClick={(e) => {
              e.preventDefault();
              setHighlight((v) => !v);
            }}
          >
            Resaltar
          </button>
        </summary>
        {changes.length ? (
          <ul className="list compact">
            {changes.map(([ref, v]) => (
              <li key={ref}>
                <button type="button" className="link-row" onClick={() => setEditing(ref)}>
                  <b>{ref}</b> <code>{v == null || v === '' ? '(vacía)' : String(v)}</code>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">Todavía no has cambiado nada.</p>
        )}
      </details>

      <div className="stack-sm">
        <button type="button" className="whatsapp block" onClick={() => void share()}>
          {Icon.whatsapp} Compartir por WhatsApp
        </button>
        <button type="button" className="block" onClick={() => downloadFile(exportFile(block))}>
          {Icon.download} {complete ? 'Exportar Excel completo' : 'Exportar Excel'}
        </button>
        <p className="muted small">
          {complete
            ? 'Al compartir se abre el menú del sistema: elige WhatsApp y el chat al que quieras enviarlo.'
            : 'Aún faltan entrenos por registrar; puedes enviarlo igualmente.'}
        </p>
      </div>

      <Sheet open={editing != null} onClose={() => setEditing(null)} title={`Celda ${editing ?? ''}`}>
        {editing && <CellEditor key={editing} refName={editing} base={base} model={model} edited={editing in block.edits} view={view} onDone={() => setEditing(null)} />}
      </Sheet>
    </section>
  );
}

function CellEditor({ refName, base, model, edited, view, onDone }: { refName: string; base: SheetModel; model: SheetModel; edited: boolean; view: BlockView; onDone: () => void }) {
  const current = model.cells.get(refName)?.value;
  const original = base.cells.get(refName)?.value ?? null;
  const [value, setValue] = useState(current == null ? '' : String(current));
  return (
    <>
      <p className="muted small">{edited ? `Original: ${original == null || original === '' ? '(vacía)' : original}` : 'Cambia el texto tal cual quieres que aparezca en el Excel.'}</p>
      <textarea className="cell-text" value={value} onChange={(e) => setValue(e.target.value)} autoFocus rows={4} />
      <div className="sheet-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            setCell(view, refName, value);
            toast('Celda actualizada');
            onDone();
          }}
        >
          Guardar
        </button>
        {edited && (
          <button
            type="button"
            onClick={() => {
              setCell(view, refName, null);
              toast('Celda restaurada');
              onDone();
            }}
          >
            Restaurar original
          </button>
        )}
        <button type="button" className="ghost" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </>
  );
}

function sheetWidth(m: SheetModel) {
  let w = 0;
  for (let c = 1; c <= m.maxCol; c++) w += colPx(m.colWidths[c] ?? m.defaultColWidth);
  return w;
}

function cellCss(s: CellStyle | undefined, numeric: boolean, right?: CellStyle, bottom?: CellStyle): CSSProperties {
  if (!s) return {};
  return {
    background: s.fill,
    color: s.color,
    fontWeight: s.bold ? 700 : undefined,
    fontStyle: s.italic ? 'italic' : undefined,
    fontSize: `${(((s.size ?? 11) * 4) / 3).toFixed(1)}px`,
    textAlign: ((s.hAlign === 'centerContinuous' ? 'center' : s.hAlign) ?? (numeric ? 'right' : 'left')) as CSSProperties['textAlign'],
    verticalAlign: s.vAlign === 'center' ? 'middle' : s.vAlign === 'top' ? 'top' : 'bottom',
    borderLeft: s.border?.left,
    borderTop: s.border?.top,
    borderRight: (right ?? s).border?.right,
    borderBottom: (bottom ?? s).border?.bottom,
  };
}

/** Pinta la hoja con sus estilos, combinadas, anchos y altos para revisarla como en Excel. */
function SheetTable({ view, highlight, editable, onCell }: { view: BlockView; highlight: boolean; editable: boolean; onCell: (ref: string) => void }) {
  const { model, block } = view;
  const rows = model.maxRow + 1;
  const cols = model.maxCol;
  const covered = new Set<string>();
  const spans = new Map<string, { rows: number; cols: number; r2: number; c2: number }>();
  for (const m of model.merges) {
    spans.set(toRef(m.c1, m.r1), { rows: m.r2 - m.r1 + 1, cols: m.c2 - m.c1 + 1, r2: m.r2, c2: m.c2 });
    for (let r = m.r1; r <= m.r2; r++) for (let c = m.c1; c <= m.c2; c++) if (r !== m.r1 || c !== m.c1) covered.add(toRef(c, r));
  }
  const styleAt = (ref: string) => model.styles[model.cells.get(ref)?.style ?? -1];
  const widths = Array.from({ length: cols }, (_, i) => colPx(model.colWidths[i + 1] ?? model.defaultColWidth));

  const trs = [];
  for (let r = 1; r <= rows; r++) {
    const tds = [];
    for (let c = 1; c <= cols; c++) {
      const ref = toRef(c, r);
      if (covered.has(ref)) continue;
      const cell = model.cells.get(ref);
      const span = spans.get(ref);
      const v = cell?.value;
      const text = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v;
      const st = styleAt(ref);
      const cls = [st?.wrap || text.includes('\n') ? 'wrap' : '', highlight && ref in block.edits ? 'edited' : ''].filter(Boolean).join(' ');
      tds.push(
        <td
          key={ref}
          rowSpan={span?.rows}
          colSpan={span?.cols}
          className={cls || undefined}
          style={cellCss(st, typeof v === 'number', span ? styleAt(toRef(span.c2, r)) : undefined, span ? styleAt(toRef(c, span.r2)) : undefined)}
          onClick={editable ? () => onCell(ref) : undefined}
          title={editable ? ref : undefined}
        >
          {text}
        </td>,
      );
    }
    trs.push(
      <tr key={r} style={{ height: rowPx(model.rowHeights[r] ?? model.defaultRowHeight) }}>
        {tds}
      </tr>,
    );
  }
  return (
    <table className={`xl ${editable ? 'editable' : ''}`} style={{ width: widths.reduce((a, b) => a + b, 0) }}>
      <colgroup>
        {widths.map((w, i) => (
          <col key={i} style={{ width: w }} />
        ))}
      </colgroup>
      <tbody>{trs}</tbody>
    </table>
  );
}
