/** Fechas en hora local (YYYY-MM-DD); la semana empieza en lunes. */

export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function localIso(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

export function addDaysIso(iso: string, days: number): string {
  const d = parse(iso);
  d.setDate(d.getDate() + days);
  return localIso(d);
}

export const weekdayOf = (iso: string) => (parse(iso).getDay() + 6) % 7;
export const mondayOf = (iso: string) => addDaysIso(iso, -weekdayOf(iso));

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => parse(iso).toLocaleDateString('es-ES', opts);

export const kg = (n: number) => `${n.toLocaleString('es-ES')} kg`;

/** Separa "Peso muerto (ponte los discos de 20)" en nombre e indicación. */
export function splitName(name: string): [string, string] {
  const m = /^(.*?)\s*\(\s*(.*?)\s*\)\s*$/.exec(name.trim());
  return m && m[1] ? [m[1], m[2] ?? ''] : [name.trim(), ''];
}
