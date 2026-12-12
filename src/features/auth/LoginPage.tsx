import { useState, type FormEvent } from 'react';
import { useAuth } from './AuthContext';
import { GOOGLE_START, googleMessage, takeReturnParam, useGoogleEnabled } from './google';
import { GoogleLogo } from './GoogleLogo';

/** Aviso de vuelta de Google (?auth_error=google_*), leído una vez al cargar. Pendiente no es un error. */
const returnCode = takeReturnParam('auth_error')?.replace(/^google_/, '') ?? null;
const returnNotice = returnCode === 'pending' ? googleMessage(returnCode) : null;
const returnError = returnCode && returnCode !== 'pending' ? googleMessage(returnCode) : null;

export function LoginPage() {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(returnError);
  const [pending, setPending] = useState(false);
  const [toGoogle, setToGoogle] = useState(false);
  const google = useGoogleEnabled();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(await login(String(form.get('email')), String(form.get('password'))));
    setPending(false);
  }

  return (
    <main className="screen center">
      <form className="card stack" onSubmit={onSubmit} aria-labelledby="login-title">
        <img src="/logo.svg" alt="" width="64" height="64" style={{ borderRadius: 16 }} />
        <h1 id="login-title">NySo's</h1>
        <label className="field">
          Usuario o email
          <input name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        </label>
        <label className="field">
          Contraseña
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {returnNotice && !error && (
          <p role="status" className="notice small">
            {returnNotice}
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={pending || toGoogle}>
          {pending ? 'Entrando…' : 'Entrar'}
        </button>
        {google.data && (
          <>
            <p className="divider muted small" aria-hidden="true">
              o
            </p>
            <a
              className="button google"
              href={GOOGLE_START}
              aria-disabled={toGoogle}
              onClick={() => setToGoogle(true)}
            >
              <GoogleLogo />
              {toGoogle ? 'Abriendo Google…' : 'Continuar con Google'}
            </a>
          </>
        )}
      </form>
    </main>
  );
}
