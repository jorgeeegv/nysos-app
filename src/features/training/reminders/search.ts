/** Parámetros del enlace del aviso: /entreno/recordatorio?dia=YYYY-MM-DD&ids=a,b[&accion=taken|skip]. */
export type ReminderSearch = { dia?: string; ids?: string; accion?: 'taken' | 'skip' };

export const validateReminderSearch = (s: Record<string, unknown>): ReminderSearch => ({
  dia: typeof s.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dia) ? s.dia : undefined,
  ids: typeof s.ids === 'string' ? s.ids.slice(0, 1000) : undefined,
  accion: s.accion === 'taken' || s.accion === 'skip' ? s.accion : undefined,
});
