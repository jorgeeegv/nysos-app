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

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function subscribe(): Promise<PushSubscription> {
  const { data } = await api.GET('/reminders/push/key');
  if (!data?.publicKey) throw new Error('El servidor no tiene las notificaciones configuradas.');
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) });
}

async function register(sub: PushSubscription) {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('Suscripción no válida');
  const { error } = await api.PUT('/reminders/push/subscription', { body: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } } });
  if (error) throw new Error('No se ha podido registrar el dispositivo.');
}

/** Llamar desde un toque del usuario (iOS no muestra el permiso si no). */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return pushState();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  await register(await subscribe());
  return 'on';
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api.DELETE('/reminders/push/subscription', { body: { endpoint: sub.endpoint } });
  await sub.unsubscribe();
}

/** Al arrancar: si hay permiso, asegura suscripción y que el servidor la conoce (sin pedir nada al usuario). */
export async function resyncPush(): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  await register(await subscribe());
}

export async function sendTestPush(): Promise<number> {
  const { data, error } = await api.POST('/reminders/push/test');
  if (error || !data) throw new Error('No se ha podido enviar la prueba.');
  return data.sent;
}
