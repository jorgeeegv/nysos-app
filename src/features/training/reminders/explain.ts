import type { TestResult } from './push';

/** Traduce lo que contestó el servicio push (Apple: web.push.apple.com) a qué hacer. */
export function explainPush(status: number | null, reason: string | null): string {
  if (status && status >= 200 && status < 300) return 'Apple lo aceptó';
  switch (reason) {
    case 'BadJwtToken':
    case 'BadAuthorizationHeader':
    case 'BadVapidPublicKey':
      return 'Apple rechaza la firma del servidor: revisa VAPID_PRIVATE_KEY / VAPID_SUBJECT en Doppler';
    case 'VapidPkHashMismatch':
      return 'Las claves del servidor cambiaron: pulsa «Reactivar»';
    case 'TooManyRequests':
      return 'Demasiados avisos seguidos: Apple frena el envío un rato';
    default:
      if (status === 410 || status === 404) return 'La suscripción ha caducado: pulsa «Reactivar»';
      if (status === null) return `No se pudo contactar con el servicio push${reason ? ` (${reason})` : ''}`;
      return `Rechazado (${status}${reason ? ` · ${reason}` : ''})`;
  }
}

export function testSummary(r: TestResult): string {
  if (!r.results.length) return 'No hay dispositivos registrados: pulsa «Reactivar»';
  const bad = r.results.find((x) => !x.ok);
  return bad ? explainPush(bad.status, bad.reason) : 'Aviso de prueba enviado: debería llegar en unos segundos';
}
