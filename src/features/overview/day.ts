import type { Transaction } from '../finance/data';

/** Gasto del día con el mismo criterio que el total del mes: cuentan los pendientes de revisar; ingresos y transferencias, no. */
export function daySpend(txs: Pick<Transaction, 'kind' | 'amountCents' | 'occurredOn'>[], day: string): { cents: number; count: number } {
  const list = txs.filter((t) => t.kind === 'expense' && t.occurredOn === day);
  return { cents: list.reduce((sum, t) => sum + t.amountCents, 0), count: list.length };
}
