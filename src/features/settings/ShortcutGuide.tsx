import { useState, type ReactNode } from 'react';
import { Copy } from 'lucide-react';

type Mode = 'applepay' | 'notif';

export function CopyChip({ text, what, children, copy }: { text: string; what: string; children?: ReactNode; copy: (text: string, what: string) => void }) {
  return (
    <button type="button" className="copy-chip" onClick={() => copy(text, what)} aria-label={`Copiar ${what}`}>
      <code>{children ?? text}</code>
      <Copy size={14} aria-hidden="true" />
    </button>
  );
}

function Field({ k, v, copy }: { k: string; v: ReactNode; copy: (text: string, what: string) => void }) {
  return (
    <li>
      Clave <CopyChip copy={copy} text={k} what={`clave ${k}`} />, tipo <strong>Texto</strong>, valor: {v}
    </li>
  );
}

/**
 * Guía paso a paso para crear la automatización en la app Atajos (nombres de botones tal y como salen en iOS en español).
 * Dos variantes: pagos con Apple Pay (disparador «Transacción») y notificaciones del banco (disparador «Notificación»).
 */
export function ShortcutGuide({ url, token, copy }: { url: string; token: string | null; copy: (text: string, what: string) => void }) {
  const [mode, setMode] = useState<Mode>('applepay');
  const auth = token ? `Bearer ${token}` : 'Bearer nyf_…';

  return (
    <details className="shortcut-guide">
      <summary>Cómo crear la automatización, paso a paso</summary>
      <div className="stack-sm">
        <div className="segmented-pill full" role="group" aria-label="Tipo de automatización">
          <button type="button" aria-pressed={mode === 'applepay'} onClick={() => setMode('applepay')}>
            Pagos con Apple Pay
          </button>
          <button type="button" aria-pressed={mode === 'notif'} onClick={() => setMode('notif')}>
            Notificación del banco
          </button>
        </div>
        <p className="muted small">
          {mode === 'applepay'
            ? 'Se lanza sola cada vez que pagas con el iPhone o el reloj. Es la más fiable: Cartera da el importe y el comercio ya separados.'
            : 'Se lanza con cada notificación de la app del banco (CaixaBank, Cobee/Pluxee…). Sirve para cobros, Bizum, transferencias y pagos con tarjeta física. Solo está disponible si tu versión de iOS tiene el disparador «Notificación».'}
        </p>

        <ol className="steps">
          <li>
            Arriba, pulsa <strong>Crear token</strong> y deja esta pantalla abierta: lo vas a copiar en el paso 6. Si ya lo creaste y no lo guardaste, genera uno nuevo.
          </li>
          <li>
            Abre la app <strong>Atajos</strong> → pestaña <strong>Automatización</strong> (abajo) → botón <strong>+</strong> (arriba a la derecha).
          </li>
          {mode === 'applepay' ? (
            <li>
              Elige <strong>Transacción</strong> (en la sección Cartera). Marca las tarjetas que quieras registrar y, en «Cuando», deja <strong>Pulsé la tarjeta</strong>. Abajo
              marca <strong>Ejecutar inmediatamente</strong> y desmarca «Notificar al ejecutar». Pulsa <strong>Siguiente</strong>.
            </li>
          ) : (
            <li>
              Elige <strong>Notificación</strong>. En «App», selecciona <strong>CaixaBank</strong> (repite todo el proceso luego para Cobee). Si te deja filtrar por texto,
              pon <code>€</code> para ignorar avisos sin importe. Marca <strong>Ejecutar inmediatamente</strong> y pulsa <strong>Siguiente</strong>.
            </li>
          )}
          <li>
            Pulsa <strong>Nueva automatización en blanco</strong> → <strong>Añadir acción</strong>, busca <strong>Obtener contenido de URL</strong> y añádela.
          </li>
          <li>
            Toca el campo «URL» de la acción y pega: <CopyChip copy={copy} text={url} what="URL" />
          </li>
          <li>
            Pulsa la flecha <strong>›</strong> de la acción (Mostrar más) y configura:
            <ul className="steps-sub">
              <li>
                <strong>Método</strong>: <code>POST</code>.
              </li>
              <li>
                <strong>Encabezados</strong> → <strong>Añadir nuevo encabezado</strong>. Clave <CopyChip copy={copy} text="Authorization" what="Authorization" />, valor{' '}
                <CopyChip copy={copy} text={auth} what="valor del encabezado">
                  {token ? 'Bearer nyf_…' : auth}
                </CopyChip>{' '}
                {token ? '(lleva tu token completo).' : '(crea el token para poder copiarlo entero).'} Fíjate en que haya un espacio tras «Bearer».
              </li>
              <li>
                <strong>Cuerpo de la solicitud</strong>: <strong>JSON</strong>. Añade estos campos con <strong>Añadir nuevo campo → Texto</strong>:
              </li>
            </ul>
          </li>
          <li>
            Campos del JSON. Para elegir una variable, toca el valor y, en la barra sobre el teclado, pulsa <strong>Entrada del atajo</strong>; luego vuelve a tocar la variable
            azul y elige la propiedad indicada:
            <ul className="steps-sub">
              {mode === 'applepay' ? (
                <>
                  <Field copy={copy} k="amount" v={<><strong>Entrada del atajo → Importe</strong></>} />
                  <Field copy={copy} k="merchant" v={<><strong>Entrada del atajo → Comerciante</strong> (o «Comercio»)</>} />
                  <Field copy={copy} k="card" v={<><strong>Entrada del atajo → Tarjeta o pase</strong> (opcional; si su nombre coincide con una cuenta, se asigna a esa cuenta)</>} />
                </>
              ) : (
                <>
                  <Field copy={copy} k="text" v={<><strong>Entrada del atajo → Cuerpo</strong> (el texto de la notificación)</>} />
                  <Field copy={copy} k="account" v={<>escribe a mano el nombre de la cuenta en NySo’s, p. ej. <code>CaixaBank</code> o <code>Cobee</code></>} />
                </>
              )}
            </ul>
          </li>
          <li>
            Pulsa <strong>OK</strong> arriba a la derecha. Comprueba en la lista de automatizaciones que está activada y que pone «Ejecutar inmediatamente».
          </li>
          <li>
            Prueba: {mode === 'applepay' ? 'haz un pago pequeño con Apple Pay' : 'espera a la próxima notificación del banco'}. En unos segundos verás el movimiento en{' '}
            <strong>Finanzas → Por revisar</strong>, te llegará el aviso y aquí arriba cambiará «Último uso».
          </li>
        </ol>

        <p className="muted small">
          {mode === 'applepay'
            ? 'Las devoluciones llegan con importe negativo y se guardan como ingreso. Si tienes las dos automatizaciones y un pago llega por ambas en menos de 15 minutos, se guarda una vez.'
            : 'El importe, si es gasto o ingreso y el comercio se sacan del texto. Si el banco cambia el formato y algo sale mal, lo corriges al revisarlo. Si un pago llega también por Apple Pay en menos de 15 minutos, se guarda una vez.'}
        </p>
        <p className="muted small">
          Si no aparece nada: revisa que la URL empiece por <code>https://</code>, que el encabezado sea exactamente <code>Authorization</code> y que el token sea el último que
          has generado (generar uno nuevo invalida el anterior). Si la app responde «No sé a qué cuenta asignarlo», elige arriba una cuenta por defecto.
        </p>
      </div>
    </details>
  );
}
