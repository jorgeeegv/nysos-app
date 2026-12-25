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
    queryFn: async () => {
      const { data } = await api.GET('/finance/transactions', { params: { query: { month } } });
      // Un fallo no puede pasar por «sin movimientos»: Inicio enseñaría 0 € gastados.
      if (!data) throw new Error('No se pudieron cargar los movimientos');
      return data;
    },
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
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => ['summary', 'transactions', 'pending'].includes(String(q.queryKey[0])) }),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await api.DELETE('/finance/transactions/{id}', { params: { path: { id } } });
      if (error) throw new Error('No se pudo borrar');
    },
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => ['summary', 'transactions', 'pending'].includes(String(q.queryKey[0])) }),
  });
}

// ───────────────────────── Movimientos que entran solos (Atajos de iOS) ─────────────────────────

export type Transaction = NonNullable<Awaited<ReturnType<typeof fetchPending>>>[number];
export type TxPatch = { kind?: 'income' | 'expense'; amountCents?: number; occurredOn?: string; note?: string | null; merchant?: string | null; status?: 'confirmed' | 'pending' };

const invalidateFinance = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ predicate: (q) => ['summary', 'transactions', 'pending'].includes(String(q.queryKey[0])) });

async function fetchPending() {
  const { data, error } = await api.GET('/finance/transactions/pending');
  if (error) throw new Error('No se pudieron cargar los movimientos por revisar');
  return data;
}

export function usePending() {
  return useQuery({ queryKey: ['pending'], queryFn: fetchPending, staleTime: 30_000 });
}

export function usePatchTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: TxPatch & { id: string }) => {
      const { data, error } = await api.PATCH('/finance/transactions/{id}', { params: { path: { id } }, body });
      if (error || !data) throw new Error('No se pudo guardar el movimiento');
      return data;
    },
    onSuccess: () => invalidateFinance(qc),
  });
}

/** Confirma de golpe todos los pendientes (sin tocar importes). */
export function useConfirmAll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.all(ids.map((id) => api.PATCH('/finance/transactions/{id}', { params: { path: { id } }, body: { status: 'confirmed' } })));
      if (results.some((r) => r.error)) throw new Error('Alguno no se pudo confirmar');
    },
    onSettled: () => invalidateFinance(qc),
  });
}

// ───────────────────────── Avisos y token del Atajo ─────────────────────────

export type NotifySettings = { newTransactions: boolean; budget: boolean };

export function useNotifySettings() {
  return useQuery({
    queryKey: ['finance-notify'],
    queryFn: async () => {
      const { data, error } = await api.GET('/finance/notifications');
      if (error || !data) throw new Error('No se pudieron cargar los avisos');
      return data;
    },
  });
}

export function useSaveNotifySettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: NotifySettings) => {
      const { data, error } = await api.PUT('/finance/notifications', { body });
      if (error || !data) throw new Error('No se pudieron guardar los avisos');
      return data;
    },
    onMutate: (body) => qc.setQueryData(['finance-notify'], body),
    onError: () => qc.invalidateQueries({ queryKey: ['finance-notify'] }),
  });
}

export function useAccounts() {
  return useQuery({ queryKey: ['accounts'], queryFn: async () => ((await api.GET('/finance/accounts')).data ?? []).filter((a) => !a.archived), staleTime: 5 * 60_000 });
}

export function useIngestToken() {
  return useQuery({
    queryKey: ['ingest-token'],
    queryFn: async () => {
      const { data, error } = await api.GET('/finance/ingest-token');
      if (error || !data) throw new Error('No se pudo cargar el token');
      return data;
    },
  });
}

/** Crea o rota el token. Devuelve el valor en claro: solo se ve esta vez. */
export function useCreateIngestToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (defaultAccountId: string | null) => {
      const { data, error } = await api.POST('/finance/ingest-token', { body: { defaultAccountId } });
      if (error || !data) throw new Error('No se pudo crear el token');
      return data;
    },
    onSuccess: ({ token: _token, ...info }) => qc.setQueryData(['ingest-token'], info),
  });
}

export function useSetIngestAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (defaultAccountId: string | null) => {
      const { data, error } = await api.PATCH('/finance/ingest-token', { body: { defaultAccountId } });
      if (error || !data) throw new Error('No se pudo cambiar la cuenta');
      return data;
    },
    onSuccess: (info) => qc.setQueryData(['ingest-token'], info),
  });
}

export function useRevokeIngestToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await api.DELETE('/finance/ingest-token');
      if (error) throw new Error('No se pudo revocar el token');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ingest-token'] }),
  });
}
