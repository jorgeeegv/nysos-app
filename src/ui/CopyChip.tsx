import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';

/** Valor que se copia al tocarlo, dentro de una guía paso a paso. */
export function CopyChip({ text, what, children, copy }: { text: string; what: string; children?: ReactNode; copy: (text: string, what: string) => void }) {
  return (
    <button type="button" className="copy-chip" onClick={() => copy(text, what)} aria-label={`Copiar ${what}`}>
      <code>{children ?? text}</code>
      <Copy size={14} aria-hidden="true" />
    </button>
  );
}
