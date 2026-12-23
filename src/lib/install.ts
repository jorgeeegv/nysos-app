import { useSyncExternalStore } from 'react';

/**
 * Instalación de la PWA desde un botón propio.
 * - Chrome/Edge/Opera en Android: diálogo nativo con navigator.install() (158+) o, antes, con beforeinstallprompt.
 * - iPhone y iPad: WebKit no expone ninguna API y la hoja de navigator.share() no incluye «Añadir a pantalla de inicio»,
 *   así que solo se puede guiar (https://developer.mozilla.org/docs/Web/API/Navigator/install#browser_compatibility).
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
type InstallNavigator = Navigator & { standalone?: boolean; install?: () => Promise<unknown> };

/** Instrucciones que corresponden a cada navegador cuando no hay diálogo nativo. */
export type InstallGuide = 'ios-safari' | 'ios-browser' | 'ios-inapp' | 'android';

export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as InstallNavigator).standalone === true;

/** Guía según el user agent; null en escritorio, donde no se ofrece. `ios` llega aparte porque el iPad se anuncia como Mac. */
export function guideFor(ua: string, ios: boolean): InstallGuide | null {
  if (ios) {
    if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(ua)) return 'ios-browser';
    // Safari lleva «Version/x Safari/x»; los navegadores incrustados en otras apps (Instagram, Gmail…) no, y no pueden instalar.
    return /Version\/[\d.]+.*Safari\//.test(ua) && !/FBAN|FBAV|Instagram|GSA\//.test(ua) ? 'ios-safari' : 'ios-inapp';
  }
  return /Android/.test(ua) ? 'android' : null;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

// El evento puede llegar antes de que React monte: se escucha al cargar el módulo.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
  });
  window.addEventListener('appinstalled', () => markInstalled());
}

function markInstalled() {
  installed = true;
  deferred = null;
  listeners.forEach((l) => l());
}

/** true cuando la app se ha instalado durante esta visita. */
export function useJustInstalled(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => installed,
  );
}

export type InstallResult = 'installed' | 'dismissed' | 'unavailable';

/** Abre el diálogo nativo. Llamar directamente desde el toque (exige activación del usuario). */
export async function requestInstall(): Promise<InstallResult> {
  // El evento diferido va primero: solo existe si el navegador ya ha validado que la app es instalable.
  if (deferred) {
    const event = deferred;
    deferred = null; // cada evento admite un único prompt(); si se descarta, Chrome emite otro.
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      return outcome === 'accepted' ? 'installed' : 'dismissed';
    } catch {
      return 'unavailable';
    }
  }
  const nav = navigator as InstallNavigator;
  if (typeof nav.install !== 'function') return 'unavailable';
  try {
    await nav.install();
    markInstalled();
    return 'installed';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'dismissed' : 'unavailable';
  }
}
