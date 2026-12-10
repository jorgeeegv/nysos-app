import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api/client';
import { today } from '../../lib/money';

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
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: ['garmin-status'],
    queryFn: async () => (await api.GET('/integrations/garmin')).data,
    // While the first backfill runs, poll until lastSyncAt appears.
    refetchInterval: (q) => (q.state.data?.connected && !q.state.data.lastSyncAt && !q.state.data.lastError ? 5000 : false),
  });

  const connected = status.data?.connected ?? false;
  const synced = Boolean(status.data?.lastSyncAt);
  const range = { from: daysAgo(RANGE_DAYS - 1), to: today() };

  const daily = useQuery({
    queryKey: ['training-daily', range, status.data?.lastSyncAt],
    enabled: synced,
    queryFn: async () => (await api.GET('/training/daily', { params: { query: range } })).data ?? [],
  });
  const activities = useQuery({
    queryKey: ['training-activities', range, status.data?.lastSyncAt],
    enabled: synced,
    queryFn: async () => (await api.GET('/training/activities', { params: { query: range } })).data ?? [],
  });

  const syncNow = useMutation({
    mutationFn: async () => {
      const { data, error } = await api.POST('/integrations/garmin/sync', { body: {} });
      if (error || !data) throw new Error('No se pudo sincronizar');
      if (data.error) throw new Error(data.error);
      return data;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['garmin-status'] }),
  });

  if (status.isLoading) return <section className="stack" aria-busy="true" />;
  if (!connected && status.data?.managedByDoppler)
    return (
      <section className="card stack">
        <h2>Salud · Garmin</h2>
        <p className="muted">
          La clave de Garmin está en Doppler (<code>GARMIN_API_KEY</code>) pero aún no está asociada a tu usuario. Si tienes varios
          usuarios, define <code>GARMIN_USER</code>; se aplica al reiniciar la API o en la próxima sincronización (cada 30 min).
        </p>
      </section>
    );
  if (!connected) return <ConnectGarmin onConnected={() => qc.invalidateQueries({ queryKey: ['garmin-status'] })} />;

  const last = daily.data?.at(-1);
  const chart = daily.data?.map((d) => ({
    day: d.day.slice(5),
    pasos: d.steps,
    fcReposo: d.restingHr,
    hrv: d.hrvLastNightAvg,
  }));

  return (
    <section className="stack">
      <header className="row between">
        <h2>Salud · Garmin</h2>
        <button type="button" onClick={() => syncNow.mutate()} disabled={syncNow.isPending}>
          {syncNow.isPending ? 'Sincronizando…' : 'Sincronizar'}
        </button>
      </header>
      <p className="muted">
        Última sincronización: {synced ? fmtDateTime(status.data!.lastSyncAt) : 'importando los últimos 30 días…'}
        {status.data?.keyExpiresAt && ` · La clave caduca el ${new Date(status.data.keyExpiresAt).toLocaleDateString('es-ES')}`}
        {status.data?.managedByDoppler && ' · Clave gestionada en Doppler'}
      </p>
      {(status.data?.lastError || syncNow.error) && (
        <p role="alert" className="error">
          {syncNow.error?.message ?? status.data?.lastError}
        </p>
      )}

      {last && (
        <div className="kpis">
          <Kpi label="Pasos" value={last.steps?.toLocaleString('es-ES')} />
          <Kpi label="FC en reposo" value={last.restingHr ? `${last.restingHr} ppm` : undefined} />
          <Kpi label="Sueño" value={last.sleepSeconds ? fmtDuration(last.sleepSeconds) : undefined} hint={last.sleepScore ? `puntuación ${last.sleepScore}` : undefined} />
          <Kpi label="HRV nocturna" value={last.hrvLastNightAvg ? `${last.hrvLastNightAvg} ms` : undefined} />
          <Kpi label="Body Battery" value={last.bodyBatteryHigh != null ? `${last.bodyBatteryLow ?? '–'} → ${last.bodyBatteryHigh}` : undefined} />
          <Kpi label="Estrés medio" value={last.stressAvg != null ? String(last.stressAvg) : undefined} />
        </div>
      )}

      {chart && chart.length > 1 && (
        <>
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

      <h2>Actividades</h2>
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
    </section>
  );
}

function ConnectGarmin({ onConnected }: { onConnected: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const connect = useMutation({
    mutationFn: async (body: { apiKey: string; keyExpiresOn: string | null }) => {
      const { error } = await api.PUT('/integrations/garmin', { body });
      if (error) throw new Error('error' in error ? String(error.error) : 'No se pudo conectar');
    },
    onSuccess: onConnected,
    onError: (e) => setError(e.message),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    connect.mutate({ apiKey: String(form.get('apiKey')).trim(), keyExpiresOn: String(form.get('expires') || '') || null });
  }

  return (
    <section className="stack">
      <h2>Salud · Garmin</h2>
      <form className="card stack" onSubmit={onSubmit}>
        <h2>Conectar Garmin</h2>
        <ol className="muted steps">
          <li>En Garmin Connect web, abre la página Personal API Key y pulsa Create Key.</li>
          <li>Elige la caducidad (hasta 1 año) y copia la clave: solo se muestra una vez.</li>
          <li>Pégala aquí. Se valida con Garmin y se guarda cifrada en tu servidor.</li>
        </ol>
        <label className="field">
          Clave personal de API
          <input name="apiKey" type="password" autoComplete="off" spellCheck={false} required minLength={10} />
        </label>
        <label className="field">
          Fecha de caducidad de la clave (opcional, para avisarte)
          <input name="expires" type="date" />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={connect.isPending}>
          {connect.isPending ? 'Validando con Garmin…' : 'Conectar'}
        </button>
      </form>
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
