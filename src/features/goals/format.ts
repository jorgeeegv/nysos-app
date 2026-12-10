import { formatCents, formatEuros, parseEurosToCents } from '../../lib/money';
import type { GoalKind } from './estimate';

export const isMoney = (unit: string) => unit === 'EUR';

const num = (v: number, max = 1) => v.toLocaleString('es-ES', { maximumFractionDigits: max });

export function fmtValue(v: number, unit: string, opts: { compact?: boolean } = {}) {
  if (isMoney(unit)) return opts.compact ? formatEuros(v) : formatCents(v);
  return `${num(v)} ${unit}`;
}

export function parseValue(input: string, unit: string): number | null {
  if (isMoney(unit)) return parseEurosToCents(input);
  const n = Number(input.trim().replace(/\s/g, '').replace(',', '.'));
  return input.trim() && Number.isFinite(n) ? n : null;
}

export const toInput = (v: number, unit: string) => (isMoney(unit) ? num(v / 100, 2) : num(v, 2)).replace(/\./g, '');

/** Ritmo legible: kg por semana; dinero por mes; resto por semana. */
export function fmtRate(perDay: number, unit: string) {
  const sign = perDay > 0 ? '+' : '−';
  if (isMoney(unit)) return `${sign}${formatEuros(Math.abs(perDay) * 30.4375)}/mes`;
  return `${sign}${num(Math.abs(perDay) * 7, 2)} ${unit}/sem`;
}

export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', opts);

export const KIND_LABEL: Record<GoalKind, string> = { weight: 'Peso', savings: 'Ahorro', debt: 'Deuda', custom: 'Otro' };
