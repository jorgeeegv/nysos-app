import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CopyChip } from '../../ui/CopyChip';
import { Txt } from '../../ui/Skeleton';
import { SubHeader } from '../../ui/Tile';
import { ago } from '../fitness/wellness';
import { toast, useConfirm } from '../training/ui';
import { useAppleHealthStatus, useAppleHealthToken } from './data';
import { RUN_SHORTCUT_URL, SHORTCUT_NAME, isIphone } from './shortcut';

const INGEST_URL = new URL('/api/integrations/apple-health/ingest', window.location.origin).toString();

/** Conectar Apple Salud: una web app no puede leer HealthKit, así que los datos los envía un Atajo. */
export function AppleHealthPage() {
  const status = useAppleHealthStatus();
  const { create, disconnect } = useAppleHealthToken();
  const confirm = useConfirm();
  const [token, setToken] = useState<string | null>(null);
  const s = status.data;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`Copiado: ${what}`);
    } catch {
      toast('No se ha podido copiar');
    }
  }
  async function generate() {
    if (s?.configured && !(await confirm.ask('Generar token nuevo', 'El Atajo dejará de enviar datos hasta que pegues el token nuevo.', 'Generar'))) return;
    create.mutate(undefined, { onSuccess: (r) => setToken(r.token), onError: (e) => toast(e.message) });
  }
  async function onDisconnect() {
    if (!(await confirm.ask('Desconectar Salud', 'Se anula el token y se borran de Cultus los datos recibidos. En la app Salud no cambia nada.', 'Desconectar'))) return;
    disconnect.mutate(undefined, { onSuccess: () => (setToken(null), toast('Salud desconectada')), onError: (e) => toast(e.message) });
  }

  return (
    <section className="stack">
      <SubHeader back={{ to: '/cuenta' }} backLabel="Cuenta" eyebrow="Apple Salud" title="Salud del iPhone" />

      <section className="card stack-sm" aria-busy={status.isLoading}>
        <strong>{status.isLoading ? <Txt w="16ch" /> : !s?.configured ? 'Sin conectar' : s.lastUsedAt ? `Conectada · actualizada ${ago(s.lastUsedAt)}` : 'Falta ejecutar el Atajo'}</strong>
        <p className="muted small">
          Un Atajo lee sueño, pasos, peso y pulso en reposo de la app Salud y los envía a Cultus. Solo se envía lo que añadas al Atajo.
        </p>
        {status.isError && <p className="error small">No se ha podido consultar el estado. Revisa la conexión.</p>}
        {token && (
          <>
            <p className="small">
              <strong>Cópialo ahora:</strong> no se vuelve a mostrar.
            </p>
            <div className="token-box">{token}</div>
          </>
        )}
        {s?.configured && isIphone() && !token && (
          <a className="button primary block" href={RUN_SHORTCUT_URL}>
            <RefreshCw size={18} aria-hidden="true" /> Actualizar ahora
          </a>
        )}
        <div className="row">
          <button type="button" className={s?.configured ? 'grow' : 'primary grow'} disabled={create.isPending || !s} onClick={() => void generate()}>
            {s?.configured ? 'Token nuevo' : 'Crear token'}
          </button>
          {s?.configured && (
            <button type="button" className="ghost danger-text" disabled={disconnect.isPending} onClick={() => void onDisconnect()}>
              Desconectar
            </button>
          )}
        </div>
      </section>

      <Guide token={token} copy={(t, w) => void copy(t, w)} />
      {confirm.node}
    </section>
  );
}

type Search = { name: string; filter: string; extra?: string; fields: [key: string, value: string][] };

/** Una acción «Buscar muestras de salud» por métrica; las claves son las que espera la API. */
const SEARCHES: Search[] = [
  { name: 'Pasos', filter: 'últimos 7 días', extra: 'Agrupar por: Día', fields: [['steps', 'Valor'], ['stepsDates', 'Fecha de inicio']] },
  { name: 'Sueño', filter: 'últimos 3 días', fields: [['sleepStages', 'Valor'], ['sleepStarts', 'Fecha de inicio'], ['sleepEnds', 'Fecha de fin']] },
  { name: 'Peso', filter: 'últimos 30 días', fields: [['weight', 'Valor'], ['weightDates', 'Fecha de inicio']] },
  { name: 'Frecuencia cardiaca en reposo', filter: 'últimos 7 días', fields: [['restingHr', 'Valor'], ['restingHrDates', 'Fecha de inicio']] },
];

function Guide({ token, copy }: { token: string | null; copy: (text: string, what: string) => void }) {
  const auth = token ? `Bearer ${token}` : 'Bearer nyh_…';
  return (
    <section className="card stack-sm shortcut-guide" aria-labelledby="guide-title">
      <h2 id="guide-title">Crear el Atajo, paso a paso</h2>
      <p className="muted small">Se hace una vez y lleva unos minutos. Puedes empezar solo con Pasos y Sueño y añadir el resto después.</p>
      <ol className="steps">
        <li>
          Arriba, pulsa <strong>Crear token</strong> y deja esta pantalla abierta.
        </li>
        <li>
          En la app <strong>Atajos</strong>, pulsa <strong>+</strong> y ponle este nombre: <CopyChip copy={copy} text={SHORTCUT_NAME} what="nombre del Atajo" />
        </li>
        <li>
          Añade una acción <strong>Buscar muestras de salud</strong> por cada dato, con estos filtros:
          <ul className="steps-sub">
            {SEARCHES.map((q) => (
              <li key={q.name}>
                <strong>Tipo</strong> es {q.name}; <strong>Fecha de inicio</strong> está en los {q.filter}
                {q.extra && (
                  <>
                    ; <strong>{q.extra}</strong>
                  </>
                )}
                .
              </li>
            ))}
          </ul>
        </li>
        <li>
          Al final, añade <strong>Obtener contenido de URL</strong> con la URL <CopyChip copy={copy} text={INGEST_URL} what="URL" />
        </li>
        <li>
          Despliega la acción: <strong>Método</strong> POST, y en <strong>Encabezados</strong> añade <CopyChip copy={copy} text="Authorization" what="Authorization" /> con el valor{' '}
          <CopyChip copy={copy} text={auth} what="valor del encabezado">
            Bearer nyh_…
          </CopyChip>{' '}
          {token ? '(lleva tu token completo).' : '(crea el token para copiarlo entero).'}
        </li>
        <li>
          En <strong>Cuerpo de la solicitud</strong> elige <strong>JSON</strong> y añade estos campos de tipo <strong>Texto</strong>. En cada uno, inserta el resultado de su búsqueda y
          toca la variable para elegir la propiedad:
          <ul className="steps-sub">
            {SEARCHES.flatMap((q) =>
              q.fields.map(([key, value]) => (
                <li key={key}>
                  <CopyChip copy={copy} text={key} what={`clave ${key}`} /> {q.name} → <strong>{value}</strong>
                </li>
              )),
            )}
          </ul>
        </li>
        <li>
          En todas las fechas, pon <strong>Formato de fecha: ISO 8601</strong> y activa <strong>Incluir hora ISO 8601</strong>.
        </li>
        <li>
          Ejecútalo con <strong>▶</strong> y acepta los permisos de Salud. Si va bien, responde «Cultus ha guardado…»; si no, explica qué campo hay que corregir.
        </li>
        <li>
          Para que se actualice solo: <strong>Automatización</strong> → <strong>+</strong> → <strong>App</strong>, elige una que abras a diario, marca <strong>Se abre</strong> y{' '}
          <strong>Ejecutar inmediatamente</strong>, y selecciona «{SHORTCUT_NAME}».
        </li>
      </ol>
      <p className="muted small">
        Se usa «al abrir una app» y no una hora fija porque el iPhone cierra el acceso a Salud 10 minutos después de bloquearse. Repetir el envío no duplica nada.
      </p>
    </section>
  );
}
