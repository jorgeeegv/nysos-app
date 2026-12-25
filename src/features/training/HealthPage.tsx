import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useGarminAutoSync } from '../fitness/useGarminAutoSync';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api/client';
import { today } from '../../lib/money';
import { keepUntilSynced } from '../fitness/garminQuery';
import { SkChart, SkKpis, SkRows } from '../../ui/Skeleton';
import { HealthPageSkeleton } from '../shell/skeletons';
import { GarminKeyForm } from '../settings/GarminCard';
import { garminErrorText } from '../settings/garmin';
import { WatchSetup } from '../settings/WatchCard';
import { useWatchStatus } from '../settings/watch';

const RANGE_DAYS = 30;
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};
const fmtDuration = (s: number) => `${Math.floor(s / 3600)}h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}m`;
const fmtKm = (m: number | null) => (m ? `${(m / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 })} km` : '');
const fmtDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca';

export function HealthPage() {
  const watch = useWatchStatus();
  const { brand, connected, lastSyncAt, garmin } = watch;
  useGarminAutoSync(!watch.loading && brand === 'garmin');
  const [changingKey, setChangingKey] = useState(false);

  const synced = Boolean(lastSyncAt);
  const range = { from: daysAgo(RANGE_DAYS - 1), to: today() };

  const daily = useQuery({
    queryKey: ['training-daily', range, brand, lastSyncAt],
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, ['training-daily', range, brand, lastSyncAt]),
    enabled: synced,
    queryFn: async () => (await api.GET('/training/daily', { params: { query: range } })).data ?? [],
  });
  const activities = useQuery({
    queryKey: ['training-activities', range, brand, lastSyncAt],
    placeholderData: (prev, prevQuery) => keepUntilSynced(prev, prevQuery, ['training-activities', range, brand, lastSyncAt]),
    enabled: synced,
    queryFn: async () => (await api.GET('/training/activities', { params: { query: range } })).data ?? [],
  });

  if (watch.loading) return <HealthPageSkeleton />;
  // Sin red no se sabe si hay clave: no se pide otra.
  if (watch.offline) return <p className="card muted small">No disponible sin conexión.</p>;
  // En Xiaomi la configuración sigue a la vista hasta que llegan datos: el token solo se enseña una vez.
  if (!connected || (brand === 'xiaomi' && !synced))
    return (
      <section className="stack">
        <h2>Conecta tu reloj</h2>
        <WatchSetup />
      </section>
    );

  const last = daily.data?.at(-1);
  const chart = daily.data?.map((d) => ({
    day: d.day.slice(5),
    pasos: d.steps,
    fcReposo: d.restingHr,
    hrv: d.hrvLastNightAvg,
  }));

  return (
    <section className="stack">
      {garmin?.syncing && (
        <p className="muted" role="status">
          Sincronizando…
        </p>
      )}
      <p className="muted">
        {brand === 'garmin' ? 'Última sincronización' : 'Últimos datos del Xiaomi'}: {synced ? fmtDateTime(lastSyncAt) : garmin?.syncing ? 'importando los últimos 30 días…' : 'pendiente'}
        {garmin?.nextSyncAt && !garmin.syncing && ` · Siguiente al abrir Fitness desde ${fmtDateTime(garmin.nextSyncAt)}`}
        {garmin?.keyExpiresAt && ` · La clave caduca el ${new Date(garmin.keyExpiresAt).toLocaleDateString('es-ES')}`}
      </p>
      {garmin?.lastError && !garmin.syncing && (
        <p role="alert" className="error">
          {garminErrorText(garmin.lastError)}
        </p>
      )}
      {brand === 'garmin' && changingKey && <GarminKeyForm replacing onDone={() => setChangingKey(false)} onCancel={() => setChangingKey(false)} />}
      {brand === 'garmin' && !changingKey && (
        <button type="button" className="small" onClick={() => setChangingKey(true)}>
          Cambiar clave de Garmin
        </button>
      )}

      {daily.isLoading && (
        <>
          <SkKpis n={brand === 'garmin' ? 6 : 2} />
          {brand === 'garmin' && <SkChart height={220} />}
          <SkChart height={180} />
        </>
      )}
      {last && (
        <div className="kpis">
          <Kpi label="Pasos" value={last.steps?.toLocaleString('es-ES')} />
          <Kpi label="Sueño" value={last.sleepSeconds ? fmtDuration(last.sleepSeconds) : undefined} hint={last.sleepScore ? `puntuación ${last.sleepScore}` : undefined} />
          {brand === 'garmin' && (
            <>
              <Kpi label="FC en reposo" value={last.restingHr ? `${last.restingHr} ppm` : undefined} />
              <Kpi label="HRV nocturna" value={last.hrvLastNightAvg ? `${last.hrvLastNightAvg} ms` : undefined} />
              <Kpi label="Body Battery" value={last.bodyBatteryHigh != null ? `${last.bodyBatteryLow ?? '–'} → ${last.bodyBatteryHigh}` : undefined} />
              <Kpi label="Estrés medio" value={last.stressAvg != null ? String(last.stressAvg) : undefined} />
            </>
          )}
        </div>
      )}

      {chart && chart.length > 1 && (
        <>
          {brand === 'garmin' && (
            <div className="card chart" aria-label="FC en reposo y HRV, últimos 30 días">
              <h2 className="chart-title">FC en reposo y HRV</h2>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeOpacity={0.15} vertical={false} />
                  <XAxis dataKey="day" minTickGap={24} />
                  <YAxis width={36} domain={['auto', 'auto']} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="fcReposo" name="FC reposo (ppm)" stroke="var(--chart)" strokeWidth={2} dot={false} connectNulls />
                  <Line type="monotone" dataKey="hrv" name="HRV (ms)" stroke="var(--text-2)" strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="card chart" aria-label="Pasos diarios, últimos 30 días">
            <h2 className="chart-title">Pasos</h2>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeOpacity={0.15} vertical={false} />
                <XAxis dataKey="day" minTickGap={24} />
                <YAxis width={44} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                <Tooltip formatter={(v) => Number(v).toLocaleString('es-ES')} />
                <Bar dataKey="pasos" name="Pasos" fill="var(--chart)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* El Atajo de Xiaomi no envía entrenos: solo se listan si los hay de antes. */}
      {(brand === 'garmin' || Boolean(activities.data?.length)) && (
        <>
          <h2>Actividades</h2>
          {activities.isLoading && <SkRows n={4} />}
          <ul className="list" aria-label="Actividades de los últimos 30 días">
            {activities.data?.map((a) => (
              <li key={a.id} className="row between">
                <span>
                  <strong>{a.name ?? a.type}</strong>
                  <small>
                    {fmtDateTime(a.startedAt)} · {fmtDuration(a.durationS)} {a.distanceM ? `· ${fmtKm(a.distanceM)}` : ''}
                  </small>
                </span>
                {a.avgHr && <span className="muted">{a.avgHr} ppm</span>}
              </li>
            ))}
            {synced && activities.data?.length === 0 && <li className="muted">Sin actividades en los últimos 30 días</li>}
          </ul>
        </>
      )}
    </section>
  );
}

function Kpi({ label, value, hint }: { label: string; value?: string; hint?: string }) {
  return (
    <div className="card kpi">
      <span className="muted">{label}</span>
      <strong>{value ?? '—'}</strong>
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}
