import { describe, expect, it } from 'vitest';
import { scrollFor } from './scrollTarget';

const view = { height: 660, head: 120, foot: 140 };

describe('scrollFor', () => {
  it('no se mueve si el objetivo ya se ve', () => {
    expect(scrollFor({ top: 400, bottom: 444 }, null, view)).toBe(0);
  });
  it('sin grupo baja lo justo para que no lo tapen las barras', () => {
    expect(scrollFor({ top: 600, bottom: 644 }, null, view)).toBe(136);
  });
  it('con grupo deja su inicio bajo la cabecera', () => {
    expect(scrollFor({ top: 1200, bottom: 1244 }, { top: 1000, bottom: 1500 }, view)).toBe(868);
  });
  it('si el grupo es muy alto manda el objetivo', () => {
    const top = scrollFor({ top: 1600, bottom: 1644 }, { top: 1000, bottom: 1900 }, view);
    expect(top).toBe(1136);
    expect(1600 - top).toBeGreaterThan(view.head);
  });
});
