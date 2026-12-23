import { ArrowDown, ArrowUp } from 'lucide-react';
import { activeSections, canDisable, moveSection, toggleBlock, toggleSection, useLayout, type Layout } from '../../lib/layout';
import { toast } from '../training/ui';
import { BLOCKS_BY_SECTION, BLOCK_INFO, SECTION_INFO } from './sections';
import { useSaveLayout } from './useLayoutSync';

/** Cuenta › Secciones: qué se ve en el menú, en qué orden y con qué se abre la app. */
export function SectionsCard() {
  const layout = useLayout();
  const save = useSaveLayout();
  const active = activeSections(layout);
  const apply = (next: Layout) => save.mutate(next, { onError: (e) => toast(e.message) });

  return (
    <>
      <h2>Secciones</h2>
      <div className="card stack-sm" aria-busy={save.isPending}>
        {layout.sections.map((s, i) => {
          const { label, icon: Icon } = SECTION_INFO[s.id];
          const lastOne = s.enabled && !canDisable(layout, s.id);
          return (
            <div key={s.id} className="section-item">
              <div className="switch-row">
                <span className="tile-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <strong className="grow">{label}</strong>
                <button type="button" className="icon ghost" aria-label={`Subir ${label}`} disabled={i === 0 || save.isPending} onClick={() => apply(moveSection(layout, s.id, -1))}>
                  <ArrowUp size={18} />
                </button>
                <button
                  type="button"
                  className="icon ghost"
                  aria-label={`Bajar ${label}`}
                  disabled={i === layout.sections.length - 1 || save.isPending}
                  onClick={() => apply(moveSection(layout, s.id, 1))}
                >
                  <ArrowDown size={18} />
                </button>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={label}
                  checked={s.enabled}
                  disabled={lastOne || save.isPending}
                  onChange={(e) => apply(toggleSection(layout, s.id, e.target.checked))}
                />
              </div>
              {s.enabled &&
                BLOCKS_BY_SECTION[s.id].map((b) => (
                  <label key={b} className="switch-row sub">
                    <span className="grow">
                      {BLOCK_INFO[b].label}
                      <span className="muted small block-text">{BLOCK_INFO[b].text}</span>
                    </span>
                    <input type="checkbox" role="switch" checked={s.blocks.includes(b)} disabled={save.isPending} onChange={(e) => apply(toggleBlock(layout, s.id, b, e.target.checked))} />
                  </label>
                ))}
            </div>
          );
        })}
        <label className="field">
          Abrir la app en
          <select value={layout.home} disabled={save.isPending} onChange={(e) => apply({ ...layout, home: e.target.value as Layout['home'] })}>
            {active.map((s) => (
              <option key={s.id} value={s.id}>
                {SECTION_INFO[s.id].label}
              </option>
            ))}
          </select>
        </label>
        <p className="muted small">Quitar una sección solo la oculta: tus datos siguen ahí si la vuelves a activar.</p>
      </div>
    </>
  );
}
