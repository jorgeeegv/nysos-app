import { useState } from 'react';
import { fmtDate } from '../training/dates';
import { Sheet } from '../training/ui';
import { Summary } from '../../ui/Flow';
import { WATCH_NAME } from '../settings/watch';
import { activityFacts, unlogActivity, type HistoryItem, type WatchActivity } from './model';
import { sportInfo } from './sports';
import type { Sport } from '../training/store';

/** Lista de actividades hechas, con filtro por deporte y detalle con las métricas de cada una. */
export function ActivityHistory({ items, empty }: { items: HistoryItem[]; empty: string }) {
  const [sport, setSport] = useState<Sport | null>(null);
  const [open, setOpen] = useState<HistoryItem | null>(null);
  const sports = [...new Set(items.map((i) => i.sport))];
  const shown = sport && sports.includes(sport) ? items.filter((i) => i.sport === sport) : items;
  if (!items.length) return <p className="muted small">{empty}</p>;
  return (
    <>
      {sports.length > 1 && (
        <div className="chips" role="group" aria-label="Filtrar por deporte">
          {sports.map((s) => (
            <button key={s} type="button" className={`chip ${s === sport ? 'on' : ''}`} aria-pressed={s === sport} onClick={() => setSport(s === sport ? null : s)}>
              {sportInfo(s).label}
            </button>
          ))}
        </div>
      )}
      <ul className="act-list">
        {shown.map((i) => {
          const Icon = sportInfo(i.sport).icon;
          return (
            <li key={i.key}>
              <button type="button" className="act-row" onClick={() => setOpen(i)}>
                <span className="tile-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="grow">
                  <strong>{i.title}</strong>
                  <small>{i.detail}</small>
                </span>
                <span className="act-date">{fmtDate(i.date)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet open={open != null} onClose={() => setOpen(null)} title={open?.title ?? ''}>
        {open?.activity && <Facts a={open.activity} />}
        {open?.log && (
          <>
            <p className="muted small">
              {sportInfo(open.sport).label} · {fmtDate(open.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {open.detail}
            </p>
            <div className="sheet-actions">
              <button
                type="button"
                className="danger-text"
                onClick={() => {
                  unlogActivity(open.log!.planId, open.log!.date);
                  setOpen(null);
                }}
              >
                Quitar registro
              </button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}

function Facts({ a }: { a: WatchActivity }) {
  return (
    <>
      <p className="muted small">
        {sportInfo(a.sport).label} · {new Date(a.startedAt).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · {WATCH_NAME[a.source]}
      </p>
      <Summary rows={activityFacts(a)} />
    </>
  );
}
