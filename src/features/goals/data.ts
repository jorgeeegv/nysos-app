import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { GoalKind } from './estimate';

export type Goal = {
  id: string;
  kind: GoalKind;
  title: string;
  unit: string;
  startValue: number;
  targetValue: number;
  startDate: string;
  deadline: string | null;
  archived: boolean;
  createdAt: string;
  entries: { id: string; recordedOn: string; value: number }[];
};
export type GoalInput = Pick<Goal, 'kind' | 'title' | 'unit' | 'startValue' | 'targetValue' | 'startDate' | 'deadline'>;

const key = ['goals'] as const;

export function useGoals() {
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<Goal[]> => {
      const { data, error } = await api.GET('/goals/', { params: { query: {} } });
      if (error || !data) throw new Error('No se pudieron cargar los objetivos');
      return data;
    },
  });
}

export function useGoalMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: key });
  const create = useMutation({
    mutationFn: async (body: GoalInput) => {
      const { error } = await api.POST('/goals/', { body });
      if (error) throw new Error('No se pudo crear el objetivo');
    },
    onSuccess: done,
  });
  const addEntry = useMutation({
    mutationFn: async ({ id, recordedOn, value }: { id: string; recordedOn: string; value: number }) => {
      const { error } = await api.POST('/goals/{id}/entries', { params: { path: { id } }, body: { recordedOn, value } });
      if (error) throw new Error('No se pudo guardar la medición');
    },
    onSuccess: done,
  });
  const removeEntry = useMutation({
    mutationFn: async ({ id, entryId }: { id: string; entryId: string }) => {
      await api.DELETE('/goals/{id}/entries/{entryId}', { params: { path: { id, entryId } } });
    },
    onSuccess: done,
  });
  const archive = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await api.PATCH('/goals/{id}', { params: { path: { id } }, body: { archived: true } });
      if (error) throw new Error('No se pudo archivar');
    },
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.DELETE('/goals/{id}', { params: { path: { id } } });
    },
    onSuccess: done,
  });
  return { create, addEntry, removeEntry, archive, remove };
}
