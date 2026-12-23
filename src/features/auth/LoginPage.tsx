import { useState, type FormEvent } from 'react';
import { Hourglass, Mail, ShieldX } from 'lucide-react';
import { useAuth } from './AuthContext';
import { GOOGLE_START, clearAccessStatus, googleMessage, returnCode, storedAccessStatus, useGoogleEnabled, type AccessStatus } from './google';
import { GoogleLogo } from './GoogleLogo';
import { InstallCard } from './InstallCard';
import './auth.css';

/** Error de vuelta de Google que no es un estado de la cuenta (pending/rejected/blocked tienen su pantalla). */
const returnError = returnCode && returnCode !== 'pending' && returnCode !== 'rejected' && returnCode !== 'blocked' ? googleMessage(returnCode) : null;

export function LoginPage() {
  const [status, setStatus] = useState<AccessStatus | null>(storedAccessStatus);
  if (status)
    return (
      <AccessWaitPage
        status={status}
        onBack={() => {
          clearAccessStatus();
          setStatus(null);
        }}
      />
    );
  return <SignIn />;
}

function Brand() {
  return (
    <header className="auth-brand">
      <span className="auth-logo">
        <img src="/logo.svg" alt="" width="88" height="88" />
      </span>
      <h1 id="auth-title">Cultus</h1>
      <p className="auth-tagline">Tus objetivos, finanzas y entreno, en un solo sitio.</p>
    </header>
  );
}

function SignIn() {
  const { login } = useAuth();
  const google = useGoogleEnabled();
  const [error, setError] = useState<string | null>(returnError);
  const [pending, setPending] = useState(false);
  const [toGoogle, setToGoogle] = useState(false);
  // Con Google disponible el email queda como alternativa plegada; sin él, el formulario es la única vía.
  const [withEmail, setWithEmail] = useState(false);
  const showForm = withEmail || google.data === false;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    const result = await login(String(form.get('email')), String(form.get('password')));
    setError(result);
    setPending(false);
  }

  return (
    <main className="auth" aria-labelledby="auth-title">
      <div className="auth-glow" aria-hidden="true" />
      <Brand />
      {/* Al elegir email se retira: deja sitio al formulario y al teclado. */}
      {!withEmail && <InstallCard />}

      <section className="auth-panel">
        {google.data && (
          <a className="button auth-google" href={GOOGLE_START} aria-disabled={toGoogle} onClick={() => setToGoogle(true)}>
            <span className="auth-google-mark">
              <GoogleLogo size={18} />
            </span>
            {toGoogle ? 'Abriendo Google…' : 'Continuar con Google'}
          </a>
        )}

        {google.data && !showForm && (
          <button type="button" className="ghost auth-alt" onClick={() => setWithEmail(true)}>
            <Mail size={17} aria-hidden="true" /> Entrar con email y contraseña
          </button>
        )}

        {google.data && showForm && (
          <p className="divider muted small" aria-hidden="true">
            o con tu email
          </p>
        )}

        {showForm && (
          <form className="stack-sm auth-form" onSubmit={onSubmit}>
            <label className="field">
              <span className="sr-only">Usuario o email</span>
              <input
                name="email"
                type="text"
                placeholder="Usuario o email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus={withEmail}
              />
            </label>
            <label className="field">
              <span className="sr-only">Contraseña</span>
              <input name="password" type="password" placeholder="Contraseña" autoComplete="current-password" required />
            </label>
            <button className="primary block" disabled={pending || toGoogle}>
              {pending ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
        <p className="auth-foot muted small">Acceso privado. Las cuentas nuevas necesitan la aprobación del administrador.</p>
      </section>
    </main>
  );
}

/** Espera de activación: la cuenta de Google ha pedido acceso y el administrador aún no la ha aprobado (o la denegó). */
function AccessWaitPage({ status, onBack }: { status: AccessStatus; onBack: () => void }) {
  const [checking, setChecking] = useState(false);
  const blocked = status === 'blocked';
  const rejected = status !== 'pending';
  return (
    <main className="auth" aria-labelledby="wait-title">
      <div className="auth-glow" aria-hidden="true" />
      <section className="auth-wait">
        <span className={`auth-wait-icon${rejected ? ' rejected' : ''}`} aria-hidden="true">
          {rejected ? <ShieldX size={34} /> : <Hourglass size={34} />}
        </span>
        <p className="eyebrow">{blocked ? 'Cuenta bloqueada' : rejected ? 'Acceso denegado' : 'Pendiente de activación'}</p>
        <h1 id="wait-title">{rejected ? 'No puedes entrar con esta cuenta' : 'Tu solicitud está en revisión'}</h1>
        <p className="muted">
          {blocked
            ? 'El administrador ha bloqueado esta cuenta. Si crees que es un error, contacta con él.'
            : rejected
            ? 'El administrador ha denegado el acceso a esta cuenta de Google. Si crees que es un error, contacta con él.'
            : 'Hemos avisado al administrador. Cuando active tu cuenta podrás entrar con Google; no hace falta que vuelvas a pedirlo.'}
        </p>

        {!rejected && (
          <ol className="auth-steps">
            <li className="done">Solicitud enviada</li>
            <li className="current">El administrador la revisa</li>
            <li>Entras en Cultus</li>
          </ol>
        )}
      </section>

      <section className="auth-panel">
        {!rejected && (
          <a className="button auth-google" href={GOOGLE_START} aria-disabled={checking} onClick={() => setChecking(true)}>
            <span className="auth-google-mark">
              <GoogleLogo size={18} />
            </span>
            {checking ? 'Comprobando…' : 'Comprobar si ya está activa'}
          </a>
        )}
        <button type="button" className={rejected ? 'auth-google' : 'ghost auth-alt'} onClick={onBack}>
          Usar otra cuenta
        </button>
      </section>
    </main>
  );
}
