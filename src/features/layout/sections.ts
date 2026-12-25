import { Dumbbell, House, Target, Wallet, type LucideIcon } from 'lucide-react';
import type { BlockId, SectionId } from '../../lib/layout';

export const SECTION_INFO: Record<SectionId, { label: string; text: string; icon: LucideIcon; to: '/inicio' | '/objetivos' | '/finanzas' | '/fitness' }> = {
  inicio: { label: 'Inicio', text: 'Tu día de un vistazo: entreno, salud, dinero y objetivos.', icon: House, to: '/inicio' },
  objetivos: { label: 'Objetivos', text: 'Peso, ahorro, deuda o cualquier cifra que quieras seguir.', icon: Target, to: '/objetivos' },
  finanzas: { label: 'Finanzas', text: 'Presupuesto del mes, gastos e ingresos.', icon: Wallet, to: '/finanzas' },
  fitness: { label: 'Fitness', text: 'Rutina, actividades, suplementos y datos de tu reloj.', icon: Dumbbell, to: '/fitness' },
};

export const BLOCK_INFO: Record<BlockId, { label: string; text: string }> = {
  ingesta: { label: 'Gastos automáticos', text: 'Registra tus pagos solos con Atajos de iOS.' },
  simulador: { label: 'Simulador', text: 'Proyecta ahorro e inversión a futuro.' },
  rutina: { label: 'Rutina', text: 'Tu plan de entreno, creado aquí o importado de un Excel.' },
  suplementos: { label: 'Suplementos', text: 'Lista diaria y recordatorios.' },
  salud: { label: 'Salud', text: 'Sueño, pasos y más, desde Garmin o el iPhone.' },
};
/** Bloques opcionales de cada sección, en el orden en que se enseñan (mismo catálogo que la API). */
export const BLOCKS_BY_SECTION: Record<SectionId, readonly BlockId[]> = {
  inicio: [],
  objetivos: [],
  finanzas: ['simulador', 'ingesta'],
  fitness: ['rutina', 'suplementos', 'salud'],
};
