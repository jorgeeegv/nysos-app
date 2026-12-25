import { useState } from 'react';
import { toast, useConfirm } from '../training/ui';
import { CopyChip } from '../../ui/CopyChip';
import { WATCH_INGEST_URL, useCreateWatchToken, useWatch } from './watch';

const when = (iso: string) => new Date(iso).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });

/** Xiaomi no tiene API: Mi Fitness escribe en Salud de Apple y un Atajo lo envía a Cultus con este token. */
export function XiaomiSetup() {
  const watch = useWatch();
  const create = useCreateWatchToken();
  const confirm = useConfirm();
  const [token, setToken] = useState<string | null>(null);
  const w = watch.data;
  const configured = Boolean(w?.tokenCreatedAt);

  async function generate() {
    if (configured && !(await confirm.ask('Cambiar token', 'El token actual dejará de funcionar y tendrás que pegar el nuevo en tu Atajo.', 'Cambiar'))) return;
    create.mutate(undefined, { onSuccess: (r) => setToken(r.token), onError: (e) => toast(e.message) });
  }
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copiado`);
    } catch {
      toast('No se ha podido copiar; mantén pulsado para seleccionarlo');
    }
  }

  return (
    <div className="card stack-sm">
      <div className="row between">
        <strong>Token del Atajo</strong>
        {configured && <span className="pill done">{w?.lastReceivedAt ? 'Conectado' : 'Creado'}</span>}
      </div>
      {token ? (
        <>
          <p className="small">
            <strong>Cópialo ahora:</strong> no se vuelve a mostrar.
          </p>
          <div className="token-box">{token}</div>
          <button type="button" className="primary" onClick={() => void copy(token, 'Token')}>
            Copiar token
          </button>
        </>
      ) : (
        <p className="muted small">
          {configured
            ? `${w?.lastReceivedAt ? `Últimos datos: ${when(w.lastReceivedAt)}.` : 'Aún no ha llegado ningún dato: sigue la guía.'} Por seguridad el token no se puede ver, solo cambiar.`
            : 'Xiaomi no ofrece una clave como la de Garmin. Tus datos llegan desde Salud de Apple con un Atajo del iPhone, que se identifica con este token.'}
        </p>
      )}
      <button type="button" className={configured ? '' : 'primary'} disabled={create.isPending} onClick={() => void generate()}>
        {configured ? 'Cambiar token' : 'Crear token'}
      </button>
      <XiaomiGuide token={token} open={!w?.lastReceivedAt} copy={(t, what) => void copy(t, what)} />
      <p className="muted small">Llegan los pasos, el sueño y sus fases y, si los añades, los entrenos con tiempo, distancia y calorías. La cadencia, el SWOLF, la puntuación de sueño, el estrés y Body Battery son solo de Garmin. Hace falta un iPhone.</p>
      {confirm.node}
    </div>
  );
}

function XiaomiGuide({ token, open, copy }: { token: string | null; open: boolean; copy: (text: string, what: string) => void }) {
  return (
    <details className="shortcut-guide" open={open}>
      <summary>Cómo conectarlo, paso a paso</summary>
      <ol className="steps">
        <li>
          En <strong>Mi Fitness</strong>, abre <strong>Perfil → Datos de terceros</strong>, conecta <strong>Salud de Apple</strong> y permite los pasos y el sueño. El nombre del menú puede variar según la versión.
        </li>
        <li>
          Aquí arriba, pulsa <strong>Crear token</strong> y cópialo.
        </li>
        <li>
          En la app <strong>Atajos</strong>, crea uno nuevo y añade los <strong>pasos</strong>:
          <ul className="steps-sub">
            <li>
              <strong>Buscar muestras de salud</strong>: tipo <strong>Pasos</strong>, fecha de inicio en los <strong>últimos 3 días</strong> y fuente <strong>Mi Fitness</strong>. Sin el filtro de fuente se
              sumarían también los pasos del iPhone.
            </li>
            <li>
              <strong>Repetir con cada uno</strong> y, dentro, <strong>Texto</strong>: <code>Fecha de inicio | Valor</code>, con las dos variables de la muestra.
            </li>
            <li>
              Toca la fecha y elige el formato <strong>ISO 8601</strong> con la hora incluida.
            </li>
            <li>
              Después del bucle, <strong>Combinar texto</strong> con <strong>Líneas nuevas</strong>.
            </li>
          </ul>
        </li>
        <li>
          Repite el paso 3 con el tipo <strong>Análisis del sueño</strong> y este texto: <code>Fecha de inicio | Fecha de fin | Valor</code>.
        </li>
        <li>
          <strong>Entrenos (opcional).</strong> Atajos no puede leerlos por sí solo: instala la app gratuita{' '}
          <a href="https://apps.apple.com/app/id1586435171" target="_blank" rel="noreferrer">
            Actions
          </a>{' '}
          (iOS 26 o posterior) y, en Mi Fitness, permite también los entrenos.
          <ul className="steps-sub">
            <li>
              Añade su acción <strong>Find Workout</strong> con fecha de inicio en los <strong>últimos 3 días</strong>.
            </li>
            <li>
              Igual que en el paso 3, <strong>Repetir con cada uno</strong> con este <strong>Texto</strong>: <code>Fecha de inicio | Fecha de fin | Tipo | Distancia | Calorías</code>. Las dos fechas, en ISO 8601
              con hora. Si no te deja elegir la distancia o las calorías, deja su hueco vacío.
            </li>
            <li>
              <strong>Combinar texto</strong> con <strong>Líneas nuevas</strong>.
            </li>
          </ul>
        </li>
        <li>
          Al final, añade <strong>Obtener contenido de URL</strong> con la dirección <CopyChip copy={copy} text={WATCH_INGEST_URL} what="URL" />
          <ul className="steps-sub">
            <li>
              <strong>Método</strong>: <code>POST</code>.
            </li>
            <li>
              <strong>Encabezado</strong> <CopyChip copy={copy} text="Authorization" what="Authorization" /> con el valor{' '}
              <CopyChip copy={copy} text={token ? `Bearer ${token}` : 'Bearer '} what="valor del encabezado">
                Bearer nyh_…
              </CopyChip>{' '}
              {token ? '(lleva tu token completo).' : '(crea el token para copiarlo entero).'}
            </li>
            <li>
              <strong>Cuerpo</strong>: JSON con un campo de texto por cada dato, <CopyChip copy={copy} text="steps" what="steps" />, <CopyChip copy={copy} text="sleep" what="sleep" /> y, si añadiste los entrenos,{' '}
              <CopyChip copy={copy} text="workouts" what="workouts" />, cada uno con su texto combinado.
            </li>
          </ul>
        </li>
        <li>
          Ejecútalo una vez y acepta los permisos. Aquí arriba pondrá <strong>Conectado</strong>.
        </li>
        <li>
          Para que vaya solo: <strong>Automatización → + → App → Se abre</strong>, elige una app que uses a diario, marca <strong>Ejecutar inmediatamente</strong> y selecciona el Atajo. No uses una hora fija: con el
          iPhone bloqueado, Atajos no puede leer Salud.
        </li>
      </ol>
    </details>
  );
}
