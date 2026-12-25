import { createContext, useContext, type ReactElement } from 'react';
import { ResponsiveContainer } from 'recharts';
import { Box, Sk } from './Skeleton';

/** true mientras la pantalla solo se está asomando al deslizar entre pestañas. */
export const PeekContext = createContext(false);

/**
 * Marco de una gráfica. Montar una gráfica bloquea el hilo principal lo bastante como para que la pantalla deje de
 * seguir al dedo, así que mientras se desliza se enseña su hueco y se pinta al llegar.
 */
export function ChartFrame({ height, children }: { height: number; children: ReactElement }) {
  if (useContext(PeekContext))
    return (
      <Sk className="sk-plain">
        <Box h={height} r={12} />
      </Sk>
    );
  return (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );
}
