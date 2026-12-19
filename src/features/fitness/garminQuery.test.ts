import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { keepUntilSynced, markSyncStarted } from './garminQuery';

describe('keepUntilSynced', () => {
  const range = { from: '2026-12-13', to: '2026-12-19' };
  it('mantiene los datos al cambiar solo lastSyncAt', () => {
    expect(keepUntilSynced([1], { queryKey: ['training-daily', range, 'a'] }, ['training-daily', { ...range }, 'b'])).toEqual([1]);
  });
  it('no mezcla otro rango u otro día', () => {
    expect(keepUntilSynced([1], { queryKey: ['training-daily', range, 'a'] }, ['training-daily', { ...range, to: '2026-12-20' }, 'a'])).toBeUndefined();
    expect(keepUntilSynced({ d: 1 }, { queryKey: ['training-sleep', '2026-12-18', 'a'] }, ['training-sleep', '2026-12-19', 'a'])).toBeUndefined();
  });
});

describe('markSyncStarted', () => {
  it('marca syncing para que empiece el sondeo', () => {
    const qc = new QueryClient();
    qc.setQueryData(['garmin-status'], { connected: true, syncing: false, lastSyncAt: 'x' });
    markSyncStarted(qc);
    expect(qc.getQueryData(['garmin-status'])).toMatchObject({ syncing: true, lastSyncAt: 'x' });
  });
});
