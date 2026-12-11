import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

export type Budget = { monthlyIncomeCents: number; spendLimitCents: number; savingsTargetCents: number };
export type TxInput = { kind: 'income' | 'expense'; amountCents: number; occurredOn: string; note: string | null };

export function useBudget() {
  return useQuery({
    queryKey: ['budget'],
    queryFn: async () => {
      const { data, error } = await api.GET('/finance/budget');
      if (error) throw new Error('No se pudo cargar el presupuesto');
      return data ?? null;
    },
    staleTime: 5 * 60_000,
  });
}

export function useSaveBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Budget) => {
      const { data, error } = await api.PUT('/finance/budget', { body });
      if (error || !data) throw new Error('No se pudo guardar el presupuesto');
      return data;
    },
    onSuccess: (b) => qc.setQueryData(['budget'], b),
  });
}

export function useSummary(month: string) {
  return useQuery({
    queryKey: ['summary', month],
    queryFn: async () => (await api.GET('/finance/summary', { params: { query: { month } } })).data,
  });
}

export function useTransactions(month: string) {
  return useQuery({
    queryKey: ['transactions', month],
    queryFn: async () => (await api.GET('/finance/transactions', { params: { query: { month } } })).data ?? [],
  });
}

export function useAddTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: TxInput) => {
      const accounts = (await api.GET('/finance/accounts')).data ?? [];
      let accountId = accounts.find((a) => !a.archived)?.id;
      if (!accountId) {
        const created = await api.POST('/finance/accounts', { body: { name: 'Principal', kind: 'checking', currency: 'EUR', openingBalanceCents: 0 } });
        accountId = created.data?.id;
      }
      if (!accountId) throw new Error('No se pudo crear la cuenta');
      const { error } = await api.POST('/finance/transactions', {
        body: { ...body, accountId, currency: 'EUR', toAccountId: null, categoryId: null, tags: [] },
      });
      if (error) throw new Error('No se pudo guardar el movimiento');
    },
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => ['summary', 'transactions'].includes(String(q.queryKey[0])) }),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await api.DELETE('/finance/transactions/{id}', { params: { path: { id } } });
      if (error) throw new Error('No se pudo borrar');
    },
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => ['summary', 'transactions'].includes(String(q.queryKey[0])) }),
  });
}
