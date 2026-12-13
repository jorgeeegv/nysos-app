import { api } from '../../../api/client';

/**
 * Web Push en la PWA. En iPhone solo funciona con la app añadida a la pantalla de inicio (iOS 16.4+), el permiso
 * se pide tras un toque del usuario y la suscripción puede perderse sin aviso (iOS no lanza pushsubscriptionchange):
 * por eso se vuelve a registrar en cada arranque si el permiso sigue concedido.
 */

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const sameBytes = (a: ArrayBuffer | null | undefined, b: Uint8Array) => {
  if (!a || a.byteLength !== b.byteLength) return false;
  const v = new Uint8Array(a);
  return v.every((x, i) => x === b[i]);
};

/** Clave pública VAPID del servidor (se pide una vez y se reutiliza: el toque del usuario no debe esperar a la red). */
let keyPromise: Promise<string | null> | null = null;
export function serverKey(): Promise<string | null> {
  keyPromise ??= api
    .GET('/reminders/push/key')
    .then(({ data }) => data?.publicKey ?? null)
    .catch(() => {
      keyPromise = null;
      return null;
    });
  return keyPromise;
}

/**
 * Suscripción vigente de este dispositivo, o null. Una suscripción hecha con otra clave VAPID (claves rotadas, o creada
 * contra otro servidor) no vale: Apple responde VapidPkHashMismatch y el aviso nunca llega, así que se trata como inexistente.
 */
async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = (await reg?.pushManager.getSubscription()) ?? null;
  if (!sub) return null;
  const key = await serverKey();
  if (key && !sameBytes(sub.options.applicationServerKey, keyBytes(key))) return null;
  return sub;
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  return (await currentSubscription()) ? 'on' : 'off';
}

async function subscribe(): Promise<PushSubscription> {
  const key = await serverKey();
  if (!key) throw new Error('El servidor no tiene las notificaciones configuradas (faltan las claves VAPID).');
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing && sameBytes(existing.options.applicationServerKey, keyBytes(key))) return existing;
  // Con otra clave no se puede reutilizar (InvalidStateError): se borra y se crea de nuevo.
  if (existing) await existing.unsubscribe().catch(() => false);
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

async function register(sub: PushSubscription) {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('Suscripción no válida');
  const { error } = await api.PUT('/reminders/push/subscription', { body: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } } });
  if (error) throw new Error('No se ha podido registrar el dispositivo.');
}

/** Llamar desde un toque del usuario (iOS no muestra el permiso si no). El permiso se pide antes de cualquier otra espera. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return pushState();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  await register(await subscribe());
  return 'on';
}

/** Rehace la suscripción desde cero (desde un toque): arregla endpoints que iOS ha invalidado sin avisar. */
export async function resetPush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.DELETE('/reminders/push/subscription', { body: { endpoint: sub.endpoint } }).catch(() => undefined);
    await sub.unsubscribe().catch(() => false);
  }
  return enablePush();
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api.DELETE('/reminders/push/subscription', { body: { endpoint: sub.endpoint } });
  await sub.unsubscribe();
}

/** Al arrancar: si hay permiso, asegura suscripción (con la clave actual) y que el servidor la conoce, sin pedir nada. */
export async function resyncPush(): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  await register(await subscribe());
}

export type PushDiagnostics = NonNullable<Awaited<ReturnType<typeof fetchDiagnostics>>>;
async function fetchDiagnostics(endpoint: string | undefined) {
  const { data } = await api.GET('/reminders/push/status', { params: { query: endpoint ? { endpoint } : {} } });
  return data ?? null;
}

/** Estado del servidor para este dispositivo: claves, registro, último resultado del servicio push y worker. */
export async function pushDiagnostics() {
  const reg = pushSupported() ? await navigator.serviceWorker.getRegistration() : undefined;
  const sub = await reg?.pushManager.getSubscription();
  return fetchDiagnostics(sub?.endpoint);
}

export type TestResult = { sent: number; results: { host: string; ok: boolean; status: number | null; reason: string | null }[] };

export async function sendTestPush(): Promise<TestResult> {
  const { data, error } = await api.POST('/reminders/push/test');
  if (error || !data) throw new Error((error as { error?: string } | undefined)?.error ?? 'No se ha podido enviar la prueba.');
  return data;
}
