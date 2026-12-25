import { useMemo } from 'react';
import { viewOf, type BlockView } from './model';
import { activeBlock, type TrainingData } from './store';

/** Bloque en uso, o null si no hay o su Excel no se puede leer (Entreno explica el problema). */
export function useActiveView(data: TrainingData | null): BlockView | null {
  const block = data ? activeBlock(data) : null;
  return useMemo(() => {
    try {
      return block ? viewOf(block) : null;
    } catch {
      return null;
    }
  }, [block]);
}
