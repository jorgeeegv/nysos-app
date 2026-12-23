import { useSyncExternalStore } from 'react';
import { del, get, set } from 'idb-keyval';
import { claimKey, getLocalUser, onLocalUserChange } from './localUser';

/**
 * Foto de perfil guardada SOLO en este dispositivo (IndexedDB del navegador/webview). Nunca se envía al servidor.
 * Cada usuario del dispositivo tiene la suya. Se reescala a 320 px para que ocupe poco (~20-40 KB).
 */
export const AVATAR_KEY = 'nysos/avatar';
const KEY = AVATAR_KEY;
const SIZE = 320;

let url: string | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setBlob(blob: Blob | null) {
  if (url) URL.revokeObjectURL(url);
  url = blob ? URL.createObjectURL(blob) : null;
  emit();
}

async function load() {
  if (loaded) return;
  loaded = true;
  const userId = getLocalUser();
  try {
    const blob = await get<Blob>(await claimKey(KEY, userId));
    if (blob && userId === getLocalUser()) setBlob(blob);
  } catch {
    /* almacenamiento no disponible (modo privado): sin foto */
  }
}

onLocalUserChange(() => {
  if (!loaded) return;
  loaded = false;
  setBlob(null);
  void load();
});

/** Recorta al centro en cuadrado y reescala. */
async function squash(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/jpeg', 0.86));
}

export async function saveAvatar(file: File) {
  const blob = await squash(file);
  await set(await claimKey(KEY, getLocalUser()), blob);
  setBlob(blob);
}

export async function removeAvatar() {
  await del(await claimKey(KEY, getLocalUser()));
  setBlob(null);
}

export function useAvatar(): string | null {
  void load();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => url,
  );
}
