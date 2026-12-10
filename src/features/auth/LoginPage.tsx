import { useState, type FormEvent } from 'react';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={pending}>
          {pending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  );
}
