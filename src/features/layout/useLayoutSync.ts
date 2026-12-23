import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { FULL_LAYOUT, getLayoutState, setLayout, type Layout } from '../../lib/layout';
import { getLocalUser } from '../../lib/localUser';

const layoutKey = () => ['layout', getLocalUser()] as const;

/** Trae las secciones de la cuenta. Si falla y no hay copia local, se enseña todo en vez de bloquear la app. */
export function useLayoutSync(enabled: boolean) {
  const query = useQuery({
    queryKey: layoutKey(),
    enabled,
    queryFn: async () => {
      const { data, response } = await api.GET('/account/layout/');
      if (!response.ok) throw new Error('No se han podido cargar tus secciones');
      return data ?? null;
    },
    staleTime: 5 * 60_000,
  });
  useEffect(() => {
    if (!enabled) return;
    if (query.data !== undefined) setLayout(query.data);
    else if (query.isError && getLayoutState() === undefined) setLayout(FULL_LAYOUT, { cache: false });
  }, [enabled, query.data, query.isError]);
}

export function useSaveLayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (layout: Layout) => {
      const { data, error } = await api.PUT('/account/layout/', { body: layout });
      if (error || !data) throw new Error('No se han podido guardar tus secciones. Revisa la conexión.');
      return data;
    },
    onSuccess: (layout) => {
      qc.setQueryData(layoutKey(), layout);
      setLayout(layout);
    },
  });
}
