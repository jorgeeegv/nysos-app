import { createStore, delMany, get, promisifyRequest } from 'idb-keyval';

/**
 * Usuario dueño de los datos que viven solo en este dispositivo (Entreno, suplementos, foto).
 * Se recuerda en localStorage para poder abrir sus datos sin conexión, antes de renovar la sesión.
 */
const KEY = 'nysos/user';
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

let current: string | null = read();

export const getLocalUser = () => current;

export function setLocalUser(id: string) {
  if (id === current) return;
  current = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* modo privado: solo para esta sesión */
  }
  listeners.forEach((l) => l());
}

export function onLocalUserChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** `sub` del access token. Solo para elegir los datos locales: quien valida el token es la API. */
export function userIdFromToken(token: string): string | null {
  try {
    const payload = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const { sub } = JSON.parse(atob(payload)) as { sub?: unknown };
    return typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
}

const scoped = (key: string, userId: string) => `${key}/u/${userId}`;
const ownerKey = (key: string) => `${key}/owner`;

/**
 * Clave de IndexedDB de `key` para un usuario. Antes la clave era común a todo el navegador: el primer usuario que
 * entra se queda una copia de esos datos y el resto empieza de cero. El original no se borra, por si hay que volver
 * a la versión anterior de la app. Todo en una transacción para que dos pestañas no lo adopten a la vez.
 */
export async function claimKey(key: string, userId: string | null): Promise<string> {
  if (!userId) {
    const owner = await get<string>(ownerKey(key));
    return owner ? scoped(key, owner) : key;
  }
  const mine = scoped(key, userId);
  await createStore('keyval-store', 'keyval')('readwrite', async (store) => {
    if ((await promisifyRequest(store.get(ownerKey(key)))) !== undefined) return;
    const legacy: unknown = await promisifyRequest(store.get(key));
    if (legacy === undefined) return;
    if ((await promisifyRequest(store.get(mine))) === undefined) store.put(legacy, mine);
    store.put(userId, ownerKey(key));
    await promisifyRequest(store.transaction);
  });
  return mine;
}

/** Borra de este dispositivo los datos del usuario actual (al eliminar su cuenta), incluida la copia anterior a separar por usuario. */
export async function forgetLocalUser(keys: string[]) {
  const userId = current;
  if (!userId) return;
  for (const key of keys) {
    const mine = (await get<string>(ownerKey(key))) === userId;
    // El dueño se conserva: así otro usuario no adopta nada después.
    await delMany([scoped(key, userId), ...(mine ? [key] : [])]);
  }
  for (const k of [KEY, `nysos/layout/${userId}`, `nysos/rutina-borrador/${userId}`]) localStorage.removeItem(k);
  current = null;
  listeners.forEach((l) => l());
}

const SESSION_KEY = 'nysos/session';

/** Si al abrir la app conviene dibujar ya sus pantallas. Solo es una pista visual: la sesión la decide la API. */
export function hadSession(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberSession(active: boolean) {
  try {
    if (active) localStorage.setItem(SESSION_KEY, '1');
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* modo privado */
  }
}
