import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentMonth, today } from '../../lib/money';
import { daySpend } from './day';

const tx = (kind: 'income' | 'expense' | 'transfer', amountCents: number, occurredOn: string) => ({ kind, amountCents, occurredOn });

describe('daySpend', () => {
  it('suma solo los gastos de ese día', () => {
    const txs = [tx('expense', 1250, '2026-12-25'), tx('expense', 399, '2026-12-25'), tx('income', 90000, '2026-12-25'), tx('transfer', 5000, '2026-12-25'), tx('expense', 700, '2026-12-24')];
    expect(daySpend(txs, '2026-12-25')).toEqual({ cents: 1649, count: 2 });
  });
  it('sin gastos es cero', () => expect(daySpend([], '2026-12-25')).toEqual({ cents: 0, count: 0 }));
});

describe('today', () => {
  afterEach(() => vi.useRealTimers());
  it('usa la hora local, no UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 1, 0, 30));
    expect(today()).toBe('2027-01-01');
    expect(currentMonth()).toBe('2027-01');
  });
});
