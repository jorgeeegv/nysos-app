const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const pct = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1 });

export const formatCents = (cents: number) => eur.format(cents / 100);
export const formatPct = (value: number) => pct.format(value);

/** Parses user input like "1.234,56" or "12.5" into integer cents. */
export function parseEurosToCents(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

/** En hora local: con UTC, un gasto apuntado de madrugada caía en el día (o el mes) anterior. */
export const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const currentMonth = () => today().slice(0, 7);

const eur0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
/** Importe redondeado a euros, para cifras protagonistas. */
export const formatEuros = (cents: number) => eur0.format(Math.round(cents / 100));
/** Céntimos → texto editable ("1234,5"). */
export const centsToInput = (cents: number) => (cents / 100).toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false });
export const monthLabel = (month: string, opts: Intl.DateTimeFormatOptions = { month: 'long' }) =>
  new Date(`${month}-01T12:00:00`).toLocaleDateString('es-ES', opts);
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}
export const daysInMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
