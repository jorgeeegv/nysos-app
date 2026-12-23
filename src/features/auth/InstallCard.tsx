import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, Check, Copy, Ellipsis, EllipsisVertical, Maximize, Plus, Share, Smartphone, SquarePlus, X, Zap } from 'lucide-react';
import { guideFor, isIos, isStandalone, requestInstall, useJustInstalled, type InstallGuide } from '../../lib/install';
import { useDragToClose } from '../../lib/dragToClose';
import './install.css';

/** Presentación de la app con el botón de instalarla. Solo en móvil y si no se ha abierto ya desde su icono. */
export function InstallCard() {
  const [guide] = useState(() => (isStandalone() ? null : guideFor(navigator.userAgent, isIos())));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const installed = useJustInstalled();
  if (!guide) return null;

  async function install() {
    setBusy(true);
    const result = await requestInstall();
    setBusy(false);
    if (result === 'unavailable') setOpen(true);
  }

  return (
    <section className="install" aria-labelledby="install-title">
      <div className="install-top">
        <div className="install-copy">
          <h2 id="install-title">{installed ? 'Ya la tienes instalada' : 'Llévala siempre contigo'}</h2>
          <p>{installed ? 'Abre Cultus desde su icono en la pantalla de inicio.' : 'Se instala en segundos, sin pasar por ninguna tienda.'}</p>
        </div>
        <HomeScreenArt />
      </div>
      <ul className="install-perks">
        <li>
          <Maximize size={15} aria-hidden="true" /> Pantalla completa
        </li>
        <li>
          <Bell size={15} aria-hidden="true" /> Avisos
        </li>
        <li>
          <Zap size={15} aria-hidden="true" /> A un toque
        </li>
      </ul>
      {!installed && (
        <button type="button" className="primary block" disabled={busy} onClick={() => void install()}>
          <SquarePlus size={19} aria-hidden="true" /> Añadir a pantalla de inicio
        </button>
      )}
      <GuideSheet guide={guide} open={open} onClose={() => setOpen(false)} />
    </section>
  );
}

/** Pantalla de inicio en miniatura con el icono de Cultus entre huecos de otras apps. */
function HomeScreenArt() {
  return (
    <div className="install-art" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (i === 4 ? <img key={i} src="/logo.svg" alt="" /> : <span key={i} />))}
    </div>
  );
}

type Step = { icon: ReactNode; text: ReactNode };
const ADD: Step = {
  icon: <SquarePlus size={20} />,
  text: (
    <>
      Baja por la lista y elige <b>Añadir a pantalla de inicio</b>
    </>
  ),
};
const OPEN: Step = { icon: <img src="/logo.svg" alt="" />, text: <>Abre Cultus desde su icono y entra con tu cuenta</> };

const GUIDES: Record<InstallGuide, { intro: string; steps: Step[] }> = {
  // https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios
  'ios-safari': {
    intro: 'En iPhone lo confirma Safari. Son unos pocos toques:',
    steps: [
      {
        icon: <Ellipsis size={20} />,
        text: (
          <>
            Toca el menú <b>···</b> de la barra de Safari. Si ya ves el botón de compartir, sáltate este paso
          </>
        ),
      },
      {
        icon: <Share size={20} />,
        text: (
          <>
            Toca <b>Compartir</b>
          </>
        ),
      },
      ADD,
      {
        icon: <Plus size={20} />,
        text: (
          <>
            Deja activado <b>Abrir como app web</b> y toca <b>Añadir</b>
          </>
        ),
      },
      OPEN,
    ],
  },
  'ios-browser': {
    intro: 'En iPhone lo confirma el navegador:',
    steps: [
      {
        icon: <Share size={20} />,
        text: (
          <>
            Toca <b>Compartir</b> en la barra de direcciones o en el menú
          </>
        ),
      },
      ADD,
      {
        icon: <Plus size={20} />,
        text: (
          <>
            Toca <b>Añadir</b>
          </>
        ),
      },
      OPEN,
    ],
  },
  'ios-inapp': {
    intro: 'Estás en el navegador de otra app y desde aquí no se puede instalar:',
    steps: [
      { icon: <Copy size={20} />, text: <>Copia el enlace con el botón de abajo</> },
      {
        icon: <Smartphone size={20} />,
        text: (
          <>
            Ábrelo en <b>Safari</b> y vuelve a tocar <b>Añadir a pantalla de inicio</b>
          </>
        ),
      },
    ],
  },
  android: {
    intro: 'Tu navegador lo hace desde su menú:',
    steps: [
      {
        icon: <EllipsisVertical size={20} />,
        text: (
          <>
            Abre el <b>menú</b> del navegador
          </>
        ),
      },
      {
        icon: <SquarePlus size={20} />,
        text: (
          <>
            Elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>
          </>
        ),
      },
      OPEN,
    ],
  },
};

function GuideSheet({ guide, open, onClose }: { guide: InstallGuide; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { intro, steps } = GUIDES[guide];
  useDragToClose(ref);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="install-sheet"
      aria-labelledby="install-guide-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // toque en el fondo
      }}
    >
      <div className="install-sheet-body">
        <header className="install-sheet-head" data-grab>
          <span className="grabber" aria-hidden="true" />
          <div className="row between">
            <h2 id="install-guide-title">Añadir a pantalla de inicio</h2>
            <button type="button" className="icon ghost" aria-label="Cerrar" onClick={onClose}>
              <X size={22} />
            </button>
          </div>
        </header>
        <p className="muted">{intro}</p>
        <ol className="install-steps">
          {steps.map(({ icon, text }, i) => (
            <li key={i}>
              <span className="install-step-icon" aria-hidden="true">
                {icon}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        {guide === 'ios-inapp' ? (
          <CopyLink />
        ) : (
          <button type="button" className="dark block" onClick={onClose}>
            Entendido
          </button>
        )}
      </div>
    </dialog>
  );
}

function CopyLink() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const url = window.location.origin;
  return (
    <>
      <button
        type="button"
        className="dark block"
        onClick={() =>
          void navigator.clipboard.writeText(url).then(
            () => setState('copied'),
            () => setState('failed'),
          )
        }
      >
        {state === 'copied' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        {state === 'copied' ? 'Enlace copiado' : 'Copiar enlace'}
      </button>
      {state === 'failed' && (
        <p role="alert" className="small">
          No se ha podido copiar. Escribe esta dirección en Safari: <b>{url}</b>
        </p>
      )}
    </>
  );
}
