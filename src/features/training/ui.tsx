import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useDragToClose } from '../../lib/dragToClose';

/** Hoja inferior modal sobre <dialog> nativo (foco, Escape y fondo inerte gratis). Se cierra deslizando hacia abajo. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useDragToClose(ref);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.scrollTop = 0;
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="sheet-body">
          <header className="sheet-head" data-grab>
            <span className="grabber" aria-hidden="true" />
            <h2>{title}</h2>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}

// ───────────────────────── avisos breves ─────────────────────────

let toastMsg: { id: number; text: string } | null = null;
const toastListeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string) {
  toastMsg = { id: Date.now(), text };
  toastListeners.forEach((l) => l());
  clearTimeout(timer);
  timer = setTimeout(() => {
    toastMsg = null;
    toastListeners.forEach((l) => l());
  }, 3200);
}

export function Toaster() {
  const msg = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toastMsg,
  );
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {msg && (
        <div key={msg.id} className="toast">
          {msg.text}
        </div>
      )}
    </div>
  );
}

/** Confirmación con hoja inferior; devuelve una promesa con la respuesta. */
export function useConfirm() {
  const [req, setReq] = useState<{ title: string; text: string; action: string; tone: 'danger' | 'primary'; resolve: (ok: boolean) => void } | null>(null);
  const ask = (title: string, text: string, action: string, tone: 'danger' | 'primary' = 'danger') =>
    new Promise<boolean>((resolve) => setReq({ title, text, action, tone, resolve }));
  const close = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };
  const node = (
    <Sheet open={Boolean(req)} onClose={() => close(false)} title={req?.title ?? ''}>
      <p className="muted">{req?.text}</p>
      <div className="sheet-actions">
        <button type="button" className={req?.tone ?? 'danger'} onClick={() => close(true)}>
          {req?.action}
        </button>
        <button type="button" onClick={() => close(false)}>
          Cancelar
        </button>
      </div>
    </Sheet>
  );
  return { ask, node };
}

export const Icon = {
  whatsapp: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.1-1.2-.2-.2-.5-.3Z" />
    </svg>
  ),
  download: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12 5 5 9-10" />
    </svg>
  ),
};
