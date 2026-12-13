import { describe, expect, it } from 'vitest';
import { explainPush, testSummary } from './explain';

describe('explicación de resultados de Web Push', () => {
  it('traduce los motivos de Apple a qué hacer', () => {
    expect(explainPush(201, null)).toBe('Apple lo aceptó');
    expect(explainPush(403, 'BadJwtToken')).toMatch(/VAPID/);
    expect(explainPush(400, 'VapidPkHashMismatch')).toMatch(/Reactivar/);
    expect(explainPush(410, 'Unregistered')).toMatch(/caducado/);
    expect(explainPush(null, 'ETIMEDOUT')).toMatch(/No se pudo contactar/);
  });
  it('resume la prueba por el primer fallo', () => {
    expect(testSummary({ sent: 0, results: [] })).toMatch(/No hay dispositivos/);
    expect(testSummary({ sent: 1, results: [{ host: 'web.push.apple.com', ok: true, status: 201, reason: null }] })).toMatch(/debería llegar/);
    expect(testSummary({ sent: 1, results: [{ host: 'a', ok: true, status: 201, reason: null }, { host: 'b', ok: false, status: 403, reason: 'BadJwtToken' }] })).toMatch(/firma/);
  });
});
