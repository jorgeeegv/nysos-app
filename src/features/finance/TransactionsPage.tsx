import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { capitalize, currentMonth, monthLabel } from '../../lib/money';
import { useConfirm, toast } from '../training/ui';
import { SkRows } from '../../ui/Skeleton';
import { PageHead } from '../../ui/Tile';
import { useDeleteTransaction, useTransactions } from './data';
import { TxList } from './FinancePanel';

export function TransactionsPage() {
  const { month = currentMonth() } = useSearch({ strict: false }) as { month?: string };
  const navigate = useNavigate();
  const txs = useTransactions(month);
  const del = useDeleteTransaction();
  const confirm = useConfirm();

  async function onDelete(id: string) {
    if (await confirm.ask('Borrar movimiento', 'Se elimina de este mes y de los totales.', 'Borrar')) {
      del.mutate(id, { onSuccess: () => toast('Movimiento borrado') });
    }
  }

  return (
    <section className="stack">
      <Link to="/finanzas" className="button small ghost" style={{ alignSelf: 'flex-start', paddingLeft: 4 }}>
        <ChevronLeft size={18} /> Finanzas
      </Link>
      <PageHead eyebrow="Movimientos" title={capitalize(monthLabel(month, { month: 'long', year: 'numeric' }))}>
        <input type="month" value={month} aria-label="Mes" onChange={(e) => e.target.value && void navigate({ to: '/finanzas/movimientos', search: { month: e.target.value } })} />
      </PageHead>
      <div className="card" aria-busy={txs.isLoading}>
        {txs.isLoading ? <SkRows n={8} icon /> : <TxList txs={txs.data ?? []} onDelete={(id) => void onDelete(id)} />}
      </div>
      {confirm.node}
    </section>
  );
}
