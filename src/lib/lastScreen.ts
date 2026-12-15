import { tabIndex } from './transition';

/**
 * Última pantalla abierta en este dispositivo (ruta + búsqueda + scroll), para volver a ella al reabrir la PWA.
 * iOS descarta la PWA en segundo plano y la relanza en start_url ('/'): sin esto siempre se cae en Objetivos.
 * Solo localStorage del dispositivo, nunca servidor.
 */
const KEY = 'nysos/last-screen';
const DEFAULT = '/objetivos';

export interface LastScreen {
  href: string;
  scroll: number;
}

/** Pantallas de paso que no tiene sentido reabrir (se llega desde un aviso y se cierran al actuar). */
const TRANSIENT = ['/entreno/recordatorio'];
/** Parámetros de un solo uso (abren una hoja desde un aviso): no se guardan. */
const ONE_SHOT_PARAMS = ['revisar'];

/** href que se guarda para una ruta, o null si esa pantalla no se recuerda. */
export function screenHref(pathname: string, search: string): string | null {
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return null;
  if (tabIndex(pathname) < 0 || TRANSIENT.includes(pathname)) return null;
  const params = new URLSearchParams(search);
  for (const p of ONE_SHOT_PARAMS) params.delete(p);
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/** Destino al abrir la app en '/': la última pantalla válida, o Objetivos. */
export function restoreHref(saved: LastScreen | null): string {
  if (!saved) return DEFAULT;
  const url = new URL(saved.href, 'https://nysos.local');
  return screenHref(url.pathname, url.search) ?? DEFAULT;
}

export function readLastScreen(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): LastScreen | null {
  try {
    const v: unknown = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (v && typeof v === 'object' && typeof (v as LastScreen).href === 'string') {
      const scroll = Number((v as LastScreen).scroll);
      return { href: (v as LastScreen).href, scroll: Number.isFinite(scroll) && scroll > 0 ? Math.round(scroll) : 0 };
    }
  } catch {
    // JSON corrupto o storage bloqueado: se empieza en Objetivos.
  }
  return null;
}

export function writeLastScreen(value: LastScreen, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(value));
  } catch {
    // Modo privado o cuota llena: no recordar no rompe nada.
  }
}

export function clearLastScreen(storage: Pick<Storage, 'removeItem'> | undefined = globalThis.localStorage) {
  try {
    storage?.removeItem(KEY);
  } catch {
    // idem
  }
}
