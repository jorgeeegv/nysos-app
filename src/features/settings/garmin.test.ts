import { describe, expect, it } from 'vitest';
import { garminErrorText, garminSaveErrorText } from './garmin';

describe('mensajes de Garmin', () => {
  it('distingue una clave caducada de un fallo pasajero', () => {
    expect(garminErrorText('Garmin rejected the API key (revoked or expired?)')).toMatch(/Crea otra/);
    expect(garminErrorText('Rate limited by Garmin until 2026-12-23T10:00:00.000Z')).toMatch(/esperar/);
    expect(garminErrorText('GET /usersummary-service failed (500)')).toMatch(/reintentará/);
  });

  it('explica por qué no se ha guardado la clave', () => {
    expect(garminSaveErrorText('garmin_key_rejected')).toMatch(/no acepta/);
    expect(garminSaveErrorText('garmin_unavailable')).toMatch(/no responde/);
    expect(garminSaveErrorText('Too Many Requests', 429)).toMatch(/Espera un minuto/);
    expect(garminSaveErrorText(undefined)).toMatch(/conexión/);
  });
});
