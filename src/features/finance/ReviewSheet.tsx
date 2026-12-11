import { useState } from 'react';
import { Sheet, toast } from '../training/ui';
import { centsToInput, parseEurosToCents } from '../../lib/money';
import { useDeleteTransaction, usePatchTransaction, type Transaction } from './data';

/**
 * Revisión de un movimiento que entró solo (Atajo de iOS): se corrige lo que haga falta y se confirma.
 * Se abre desde la lista «Por revisar» o al pulsar el aviso push (/finanzas?revisar=<id>).
 */
export function ReviewSheet({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  return (
    <Sheet open={tx !== null} onClose={onClose} title="Revisar movimiento">
      {tx && <ReviewForm key={tx.id} tx={tx} onDone={onClose} />}
    </Sheet>
  );
}

function ReviewForm({ tx, onDone }: { tx: Transaction; onDone: () => void }) {
  const patch = usePatchTransaction();
  const del = useDeleteTransaction();
  const [kind, setKind] = useState<'income' | 'expense'>(tx.kind === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(centsToInput(tx.amountCents));
  const [merchant, setMerchant] = useState(tx.merchant ?? '');
  const [note, setNote] = useState(tx.note ?? '');
  const [date, setDate] = useState(tx.occurredOn);
  const cents = parseEurosToCents(amount);
  const busy = patch.isPending || del.isPending;

  function confirm() {
    if (!cents || cents <= 0) return;
    patch.mutate(
      { id: tx.id, kind, amountCents: cents, merchant: merchant.trim() || null, note: note.trim() || null, occurredOn: date, status: 'confirmed' },
      {
        onSuccess: () => {
          toast('Movimiento confirmado');
          onDone();
        },
      },
    );
  }

  return (
    <form
      className="stack-sm"
      onSubmit={(e) => {
        e.preventDefault();
        confirm();
      }}
    >
      <div className="segmented-pill full" role="group" aria-label="Tipo">
        <button type="button" aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>
          Gasto
        </button>
        <button type="button" aria-pressed={kind === 'income'} onClick={() => setKind('income')}>
          Ingreso
        </button>
      </div>
      <label className="field">
        Importe (€)
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!cents || cents <= 0} required />
      </label>
      <label className="field">
        Comercio
        <input value={merchant} onChange={(e) => setMerchant(e.target.value)} maxLength={120} placeholder="Mercadona, Amazon…" />
      </label>
      <label className="field">
        Concepto
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} />
      </label>
      <label className="field">
        Fecha
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      {(patch.error || del.error) && <p className="error small">{(patch.error ?? del.error)?.message}</p>}
      <button type="submit" className="primary block" disabled={busy || !cents || cents <= 0}>
        Confirmar
      </button>
      <button
        type="button"
        className="ghost block danger-text"
        disabled={busy}
        onClick={() =>
          del.mutate(tx.id, {
            onSuccess: () => {
              toast('Movimiento descartado');
              onDone();
            },
          })
        }
      >
        Descartar (no es mío o está repetido)
      </button>
    </form>
  );
}
