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

export const currentMonth = () => new Date().toISOString().slice(0, 7);
export const today = () => new Date().toISOString().slice(0, 10);
