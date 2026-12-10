import { useSyncExternalStore } from 'react';

/** Tema de la app. Se guarda en el dispositivo (aplicación inmediata, sin parpadeo) y en la cuenta (sincroniza dispositivos). */
export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'nysos/theme';
const BAR = { light: '#f4f4f1', dark: '#0a0a0b' } as const;
const listeners = new Set<() => void>();
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function read(): ThemePreference {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

let current: ThemePreference = read();

export const resolvedTheme = (pref: ThemePreference = current): 'light' | 'dark' =>
  pref === 'system' ? (media?.matches ? 'dark' : 'light') : pref;

/** Aplica el tema al documento (atributo data-theme y color de la barra de estado). */
export function applyTheme(pref: ThemePreference = current) {
  const root = document.documentElement;
  if (pref === 'system') delete root.dataset.theme;
  else root.dataset.theme = pref;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', BAR[resolvedTheme(pref)]));
}

export function setTheme(pref: ThemePreference) {
  if (pref === current) return;
  current = pref;
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* modo privado: solo para esta sesión */
  }
  applyTheme(pref);
  listeners.forEach((l) => l());
}

media?.addEventListener('change', () => current === 'system' && applyTheme());

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
