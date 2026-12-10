import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { currentMonth, formatCents, formatPct, parseEurosToCents, today } from '../../lib/money';

export function FinancePage() {
  const [month, setMonth] = useState(currentMonth());
  const qc = useQueryClient();

  const summary = useQuery({
    queryKey: ['summary', month],
    queryFn: async () => (await api.GET('/finance/summary', { params: { query: { month } } })).data,
  });
  const txs = useQuery({
    queryKey: ['transactions', month],
    queryFn: async () => (await api.GET('/finance/transactions', { params: { query: { month } } })).data ?? [],
  });
  const accounts = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => (await api.GET('/finance/accounts')).data ?? [],
  });

  const add = useMutation({
    mutationFn: async (body: { kind: 'income' | 'expense'; amountCents: number; occurredOn: string; note: string | null }) => {
      let accountId = accounts.data?.[0]?.id;
      if (!accountId) {
        const created = await api.POST('/finance/accounts', { body: { name: 'Principal', kind: 'checking', currency: 'EUR', openingBalanceCents: 0 } });
        accountId = created.data?.id;
      }
      if (!accountId) throw new Error('No se pudo crear la cuenta');
      const { error } = await api.POST('/finance/transactions', {
        body: { ...body, accountId, currency: 'EUR', toAccountId: null, categoryId: null, tags: [] },
      });
      if (error) throw new Error('No se pudo guardar');
    },
    onSuccess: () => qc.invalidateQueries(),
  });

  const [formError, setFormError] = useState<string | null>(null);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const amountCents = parseEurosToCents(String(form.get('amount')));
    if (!amountCents) return setFormError('Importe no válido');
    setFormError(null);
    add.mutate(
      {
        kind: form.get('kind') === 'income' ? 'income' : 'expense',
        amountCents,
        occurredOn: String(form.get('date')),
        note: String(form.get('note') || '') || null,
      },
      { onSuccess: () => formEl.reset() },
    );
  }

  const s = summary.data;
  return (
    <section className="stack">
      <header className="row between">
        <h1>Economía</h1>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mes" />
      </header>

      <div className="kpis" aria-busy={summary.isLoading}>
        <Kpi label="Ingresos" value={s ? formatCents(s.incomeCents) : '—'} />
        <Kpi label="Gastos" value={s ? formatCents(s.expenseCents) : '—'} />
        <Kpi label="Ahorro neto" value={s ? formatCents(s.netCents) : '—'} tone={s && s.netCents < 0 ? 'bad' : 'good'} />
        <Kpi label="Tasa de ahorro" value={s?.savingsRate != null ? formatPct(s.savingsRate) : '—'} />
      </div>

      <form className="card stack" onSubmit={onSubmit}>
        <h2>Nuevo movimiento</h2>
        <div className="segmented" role="radiogroup" aria-label="Tipo">
          <label><input type="radio" name="kind" value="expense" defaultChecked /> Gasto</label>
          <label><input type="radio" name="kind" value="income" /> Ingreso</label>
        </div>
        <div className="row">
          <label className="field grow">
            Importe (€)
            <input name="amount" inputMode="decimal" placeholder="0,00" required />
          </label>
          <label className="field grow">
            Fecha
            <input name="date" type="date" defaultValue={today()} required />
          </label>
        </div>
        <label className="field">
          Nota
          <input name="note" maxLength={500} />
        </label>
        {(formError || add.error) && <p role="alert" className="error">{formError ?? add.error?.message}</p>}
        <button className="primary" disabled={add.isPending}>Guardar</button>
      </form>

      <ul className="list" aria-label="Movimientos del mes">
        {txs.data?.map((t) => (
          <li key={t.id} className="row between">
            <span>
              <strong>{t.note ?? (t.kind === 'income' ? 'Ingreso' : 'Gasto')}</strong>
              <small>{t.occurredOn}</small>
            </span>
            <span className={t.kind === 'income' ? 'good' : 'bad'}>
              {t.kind === 'income' ? '+' : '−'}
              {formatCents(t.amountCents)}
            </span>
          </li>
        ))}
        {txs.data?.length === 0 && <li className="muted">Sin movimientos este mes</li>}
      </ul>
    </section>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="card kpi">
      <span className="muted">{label}</span>
      <strong className={tone}>{value}</strong>
    </div>
  );
}
