/** Compartir con WhatsApp desde la PWA (iOS/Android): archivo con la hoja de compartir del sistema y texto con wa.me. */

export type ShareResult = 'shared' | 'cancelled' | 'downloaded';

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Abre la hoja de compartir con el .xlsx adjunto (en ella se elige WhatsApp y el chat del entrenador).
 * Si el navegador no comparte archivos (escritorio, HTTP), lo descarga para adjuntarlo a mano.
 */
export async function shareFile(file: File, text?: string): Promise<ShareResult> {
  const data: ShareData = { files: [file], title: file.name, ...(text ? { text } : {}) };
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      throw e;
    }
  }
  downloadFile(file);
  return 'downloaded';
}

/** Abre WhatsApp con el texto escrito; el contacto se elige en WhatsApp. */
export function shareTextOnWhatsApp(text: string) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
