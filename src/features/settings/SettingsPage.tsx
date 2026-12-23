import { useEffect, useState, type FormEvent } from 'react';
import { Camera } from 'lucide-react';
import { AVATAR_KEY, removeAvatar, saveAvatar, useAvatar } from '../../lib/avatar';
import { hasBlock, routeAllowed, useLayout } from '../../lib/layout';
import { forgetLocalUser } from '../../lib/localUser';
import { SectionsCard } from '../layout/SectionsCard';
import { Link } from '@tanstack/react-router';
import { useAuth } from '../auth/AuthContext';
import { useThemePreference, type ThemePreference } from '../../lib/theme';
import { ImportCard } from '../training/TrainingLayout';
import { TRAINING_KEY, activeBlock, useTrainingStore } from '../training/store';
import { exportFile, viewOf } from '../training/model';
import { fmtDate } from '../training/dates';
import { shareFile } from '../training/share';
import { toast, useConfirm } from '../training/ui';
import { AppleHealthLink } from '../health/AppleHealthLink';
import { FinanceAlertsCard } from './FinanceAlertsCard';
import { WatchCard } from './WatchCard';
import { forgetReturnParam, googleMessage, takeReturnParam, useGoogleEnabled, useGoogleIdentity, useLinkGoogle, useUnlinkGoogle } from '../auth/google';
import { GoogleLogo } from '../auth/GoogleLogo';
import {
  ApiError,
  deviceLabel,
  useAccessRequests,
  useAccount,
  useDecideAccess,
  useDeleteAccount,
  useChangePassword,
  useChangeTheme,
  useRevokeSession,
  useSessions,
  useUpdateAccount,
  type AccessRequest,
  type Account,
} from './account';

/** Ajustes del usuario: perfil, apariencia, secciones, plantilla de Entreno, finanzas, seguridad y salir. */
export function SettingsPage() {
  const account = useAccount();
  const layout = useLayout();
  const { logout } = useAuth();
  const confirm = useConfirm();

  async function onLogout() {
    const ok = await confirm.ask(
      'Cerrar sesión',
      'Saldrás de Cultus en este dispositivo. Tus entrenos y el Excel se quedan guardados aquí y los verás al volver a entrar.',
      'Cerrar sesión',
    );
    if (ok) await logout();
  }

  return (
    <section className="training settings">
      <p className="eyebrow">Cuenta</p>
      <header className="profile-card card">
        <AvatarPicker fallback={initials(account.data)} />
        <span className="break">
          <h1>{account.data?.displayName || 'Tu cuenta'}</h1>
          <p className="muted small">{account.data?.email ?? (account.isError ? 'Sin conexión' : ' ')}</p>
        </span>
      </header>

      {account.data ? <ProfileCard key={`${account.data.displayName}|${account.data.email}`} account={account.data} /> : account.isError && <p className="card muted small">No se pueden cargar tus datos sin conexión.</p>}
      <AppearanceCard />
      <SectionsCard />
      {hasBlock(layout, 'fitness', 'rutina') && <TemplateCard />}
      {hasBlock(layout, 'fitness', 'salud') && (
        <>
          <WatchCard />
          <AppleHealthLink />
        </>
      )}
      {routeAllowed(layout, '/finanzas') && <FinanceAlertsCard />}
      {account.data?.isAdmin && <AccessRequestsCard />}
      <SecurityCard hasPassword={account.data?.hasPassword ?? true} />

      <button type="button" className="danger block" onClick={() => void onLogout()}>
        Cerrar sesión
      </button>
      {account.data && !account.data.isAdmin && <DeleteAccount account={account.data} />}
      <p className="muted small center-text">
        Tu foto de perfil se guarda solo en este dispositivo. La sesión no caduca: sigues dentro hasta que la cierres tú o la cierres desde otro dispositivo.
        {account.data && ` Cuenta creada el ${fmtDate(account.data.createdAt.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })}.`}
      </p>
      {confirm.node}
    </section>
  );
}

/** Foto de perfil: se elige con la cámara o la galería y se guarda solo en este dispositivo. */
function AvatarPicker({ fallback }: { fallback: string }) {
  const photo = useAvatar();
  const [busy, setBusy] = useState(false);
  async function onPick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      await saveAvatar(file);
      toast('Foto actualizada en este dispositivo');
    } catch {
      toast('No se ha podido usar esa imagen');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="avatar-picker">
      <label className="avatar lg" aria-busy={busy}>
        {photo ? <img src={photo} alt="" /> : <span aria-hidden="true">{fallback}</span>}
        <input type="file" accept="image/*" className="sr-only" aria-label="Cambiar foto de perfil" onChange={(e) => void onPick(e.target.files?.[0])} />
        <span className="avatar-badge" aria-hidden="true">
          <Camera size={16} />
        </span>
      </label>
      {photo && (
        <button type="button" className="small ghost" onClick={() => void removeAvatar()}>
          Quitar
        </button>
      )}
    </div>
  );
}

function initials(a: Account | undefined) {
  const src = a?.displayName?.trim() || a?.email || '';
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '·';
}

const ERRORS: Record<string, string> = {
  owner_account: 'La cuenta del administrador no se puede eliminar',
  email_mismatch: 'El email no coincide con el de tu cuenta',
  invalid_password: 'La contraseña actual no es correcta',
  email_taken: 'Ese email ya lo usa otra cuenta',
};
const errorText = (e: unknown) => (e instanceof ApiError && ERRORS[e.code]) || 'No se ha podido guardar. Revisa la conexión.';

// ───────────────────────── Eliminar cuenta ─────────────────────────

function DeleteAccount({ account }: { account: Account }) {
  const { logout } = useAuth();
  const remove = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await remove.mutateAsync(account.hasPassword ? { currentPassword: value } : { confirmEmail: value });
    } catch {
      return; // el error se muestra en el formulario
    }
    // La cuenta ya no existe: si el almacenamiento falla, se sale igualmente.
    await forgetLocalUser([TRAINING_KEY, AVATAR_KEY]).catch(() => undefined);
    await logout();
  }

  if (!open)
    return (
      <button type="button" className="ghost danger-text" onClick={() => setOpen(true)}>
        Eliminar cuenta
      </button>
    );
  return (
    <form className="card stack-sm" onSubmit={(e) => void onSubmit(e)}>
      <strong>Eliminar cuenta</strong>
      <p className="muted small">
        Se borran tus finanzas, objetivos y datos de salud del servidor, y tus entrenos y tu foto de este dispositivo. No se puede deshacer: exporta antes el Excel si lo
        quieres conservar.
      </p>
      <label className="field">
        {account.hasPassword ? 'Contraseña actual' : `Escribe ${account.email} para confirmar`}
        <input
          type={account.hasPassword ? 'password' : 'text'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete={account.hasPassword ? 'current-password' : 'off'}
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </label>
      {remove.isError && (
        <p role="alert" className="error small">
          {errorText(remove.error)}
        </p>
      )}
      <div className="row">
        <button type="button" className="grow" onClick={() => setOpen(false)}>
          Cancelar
        </button>
        <button type="submit" className="grow danger" disabled={remove.isPending || !value}>
          {remove.isPending ? 'Eliminando…' : 'Eliminar'}
        </button>
      </div>
    </form>
  );
}

// ───────────────────────── Perfil ─────────────────────────

function ProfileCard({ account }: { account: Account }) {
  const update = useUpdateAccount();
  const [name, setName] = useState(account.displayName ?? '');
  const [email, setEmail] = useState(account.email);
  const [password, setPassword] = useState('');
  const emailChanged = email.trim().toLowerCase() !== account.email;
  const dirty = name.trim() !== (account.displayName ?? '') || emailChanged;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await update.mutateAsync({
        displayName: name.trim() || null,
        ...(emailChanged ? { email: email.trim(), currentPassword: password } : {}),
      });
      setPassword('');
      toast('Datos guardados');
    } catch {
      /* el error se muestra en el formulario */
    }
  }

  return (
    <>
      <h2>Tus datos</h2>
      <form className="card stack-sm" onSubmit={(e) => void onSubmit(e)}>
        <label className="field">
          Nombre
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" placeholder="Cómo quieres que te llame" />
        </label>
        <label className="field">
          Email
          <input
            type={emailChanged ? 'email' : 'text'}
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </label>
        {emailChanged && (
          <label className="field">
            Contraseña actual (para cambiar el email)
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
        )}
        {update.isError && (
          <p role="alert" className="error small">
            {errorText(update.error)}
          </p>
        )}
        <button type="submit" className="primary" disabled={!dirty || update.isPending}>
          {update.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
    </>
  );
}

// ───────────────────────── Apariencia ─────────────────────────

const THEMES: [ThemePreference, string][] = [
  ['system', 'Sistema'],
  ['light', 'Claro'],
  ['dark', 'Oscuro'],
];

function AppearanceCard() {
  const theme = useThemePreference();
  const change = useChangeTheme();
  return (
    <>
      <h2>Apariencia</h2>
      <div className="card stack-sm">
        <div className="segmented-pill full" role="group" aria-label="Tema">
          {THEMES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={theme === value} onClick={() => change(value)}>
              {label}
            </button>
          ))}
        </div>
        <p className="muted small">“Sistema” sigue el modo claro u oscuro del móvil. Se guarda en tu cuenta para el resto de dispositivos.</p>
      </div>
    </>
  );
}

// ───────────────────────── Plantilla Excel (Entreno) ─────────────────────────

function TemplateCard() {
  const store = useTrainingStore();
  const [replacing, setReplacing] = useState(false);
  const block = store.status === 'ready' ? activeBlock(store.data) : null;
  let weeks: string | null = null;
  try {
    weeks = block ? viewOf(block).plan.weeksLabel : null;
  } catch {
    /* Excel dañado: se muestra solo el nombre */
  }

  async function share() {
    if (!block) return;
    try {
      const r = await shareFile(exportFile(block));
      if (r === 'downloaded') toast('Excel descargado');
    } catch {
      toast('No se ha podido exportar el Excel');
    }
  }

  return (
    <>
      <div className="row between">
        <h2>Plantilla de entreno</h2>
        <Link to="/entreno/ajustes" className="small">
          Ajustes de entreno
        </Link>
      </div>
      <div className="card stack-sm">
        {store.status === 'loading' && <p className="muted small">Cargando…</p>}
        {store.status === 'error' && <p className="error small">{store.message}</p>}
        {store.status === 'ready' &&
          (block ? (
            <div className="row top">
              <span className="file-badge" aria-hidden="true">
                XLSX
              </span>
              <span className="break grow">
                <strong>{block.fileName}</strong>
                <small className="muted">
                  {weeks ? `${weeks} · ` : ''}añadido el {fmtDate(block.importedAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}
                </small>
              </span>
            </div>
          ) : (
            <p className="muted small">Aún no tienes rutina. Créala en Fitness o importa un Excel.</p>
          ))}
        {store.status === 'ready' &&
          (replacing ? (
            <ImportCard onDone={() => setReplacing(false)} />
          ) : (
            <div className="row wrap">
              {block && (
                <button type="button" className="grow" onClick={() => void share()}>
                  Exportar con lo registrado
                </button>
              )}
              <button type="button" className="grow primary" onClick={() => setReplacing(true)}>
                {block ? 'Sustituir Excel' : 'Importar Excel'}
              </button>
            </div>
          ))}
        {replacing && (
          <button type="button" className="ghost" onClick={() => setReplacing(false)}>
            Cancelar
          </button>
        )}
        <p className="muted small">
          Al sustituirlo se crea un bloque nuevo y el anterior se conserva en Ajustes de entreno. El Excel se guarda solo en este dispositivo.
        </p>
      </div>
    </>
  );
}

// ───────────────────────── Seguridad ─────────────────────────

function SecurityCard({ hasPassword }: { hasPassword: boolean }) {
  return (
    <>
      <h2>Seguridad</h2>
      <PasswordForm hasPassword={hasPassword} />
      <GoogleCard />
      <SessionsList />
    </>
  );
}

/** Sin contraseña (alta con Google) se pone una primera contraseña sin pedir la actual. */
function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const change = useChangePassword();
  const [open, setOpen] = useState(false);
  const [mismatch, setMismatch] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const next = String(f.get('next'));
    if (next !== String(f.get('repeat'))) return setMismatch(true);
    setMismatch(false);
    try {
      await change.mutateAsync({ currentPassword: hasPassword ? String(f.get('current')) : '-', newPassword: next });
      form.reset();
      setOpen(false);
      toast(hasPassword ? 'Contraseña cambiada. Se han cerrado las demás sesiones.' : 'Contraseña creada. Ya puedes entrar también con ella.');
    } catch {
      /* se muestra abajo */
    }
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)}>
        {hasPassword ? 'Cambiar contraseña' : 'Crear contraseña'}
      </button>
    );

  return (
    <form className="card stack-sm" onSubmit={(e) => void onSubmit(e)}>
      <input type="text" name="username" autoComplete="username" hidden readOnly />
      {hasPassword && (
        <label className="field">
          Contraseña actual
          <input name="current" type="password" autoComplete="current-password" required />
        </label>
      )}
      <label className="field">
        Nueva contraseña
        <input name="next" type="password" autoComplete="new-password" minLength={12} required />
      </label>
      <label className="field">
        Repite la nueva
        <input name="repeat" type="password" autoComplete="new-password" minLength={12} required />
      </label>
      <p className="muted small">Mínimo 12 caracteres. Se cerrará la sesión en el resto de dispositivos.</p>
      {(mismatch || change.isError) && (
        <p role="alert" className="error small">
          {mismatch ? 'Las contraseñas nuevas no coinciden' : errorText(change.error)}
        </p>
      )}
      <div className="row">
        <button type="button" className="grow" onClick={() => setOpen(false)}>
          Cancelar
        </button>
        <button type="submit" className="grow primary" disabled={change.isPending}>
          {change.isPending ? 'Guardando…' : hasPassword ? 'Cambiar' : 'Crear'}
        </button>
      </div>
    </form>
  );
}

function GoogleCard() {
  const enabled = useGoogleEnabled();
  const identity = useGoogleIdentity(enabled.data === true);
  const link = useLinkGoogle();
  const unlink = useUnlinkGoogle();
  const confirm = useConfirm();
  // Vuelta de Google tras vincular: ?google=linked o un código de error.
  const [returned] = useState(() => takeReturnParam('google'));
  const notice = returned && returned !== 'linked' ? googleMessage(returned) : null;
  useEffect(() => {
    if (forgetReturnParam('google') && returned === 'linked') toast('Cuenta de Google vinculada');
  }, [returned]);

  if (!enabled.data) return null;

  async function onUnlink() {
    const ok = await confirm.ask('Desvincular Google', 'Ya no podrás entrar con Google en Cultus. Tu contraseña sigue funcionando.', 'Desvincular');
    if (!ok) return;
    unlink.mutate(undefined, { onSuccess: () => toast('Google desvinculado'), onError: () => toast('No se ha podido desvincular') });
  }

  return (
    <div className="card stack-sm">
      <div className="row between">
        <strong className="row">
          <GoogleLogo /> Google
        </strong>
        {identity.data?.linked && <span className="pill done">Vinculada</span>}
      </div>
      {identity.isPending && <p className="muted small">Cargando…</p>}
      {identity.isError && <p className="muted small">No disponible sin conexión.</p>}
      {identity.data && (
        <p className="muted small break">
          {identity.data.linked ? `Puedes entrar con ${identity.data.email ?? 'tu cuenta de Google'}.` : 'Vincula tu cuenta para entrar con Google sin contraseña.'}
        </p>
      )}
      {notice && (
        <p role="alert" className="error small">
          {notice}
        </p>
      )}
      {identity.data &&
        (identity.data.linked ? (
          <button type="button" className="small danger-text" disabled={unlink.isPending} onClick={() => void onUnlink()}>
            Desvincular
          </button>
        ) : (
          <button type="button" className="small" disabled={link.isPending} onClick={() => link.mutate(undefined, { onError: () => toast('No se ha podido abrir Google') })}>
            {link.isPending ? 'Abriendo Google…' : 'Vincular cuenta de Google'}
          </button>
        ))}
    </div>
  );
}

/** Solicitudes de acceso (solo administrador): quien intenta entrar sin usuario espera aquí a que se apruebe. */
function AccessRequestsCard() {
  const requests = useAccessRequests(true);
  const decide = useDecideAccess();
  const confirm = useConfirm();
  const loaded = requests.isSuccess;
  // El aviso push abre /ajustes#solicitudes: la sección se pinta después de cargar, así que se lleva a la vista a mano.
  useEffect(() => {
    if (loaded && window.location.hash === '#solicitudes') document.getElementById('solicitudes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [loaded]);

  async function onDecide(r: AccessRequest, approve: boolean) {
    if (approve) {
      const ok = await confirm.ask('Permitir acceso', `${r.email} tendrá su propia cuenta en Cultus y podrá entrar${r.method === 'google' ? ' con Google' : ' con la contraseña que eligió'}.`, 'Permitir');
      if (!ok) return;
    }
    decide.mutate(
      { id: r.id, approve },
      {
        onSuccess: () => toast(approve ? `Acceso permitido a ${r.email}` : 'Solicitud denegada'),
        onError: (err) => toast(err instanceof ApiError && err.code === 'email_taken' ? 'Ya existe un usuario con ese email' : 'No se ha podido guardar'),
      },
    );
  }

  return (
    <>
      <h2 id="solicitudes">Solicitudes de acceso</h2>
      <div className="card stack-sm">
        {requests.isPending && <p className="muted small">Cargando…</p>}
        {requests.isError && <p className="muted small">No disponible sin conexión.</p>}
        {requests.data?.length === 0 && <p className="muted small">No hay solicitudes. Solo tú puedes crear usuario; si alguien más intenta entrar, aparecerá aquí.</p>}
        {!!requests.data?.length && (
          <ul className="list compact">
            {requests.data.map((r) => (
              <li key={r.id} className="stack-sm">
                <span className="break">
                  <strong className="row">
                    {r.method === 'google' && <GoogleLogo size={14} />}
                    {r.email}
                  </strong>
                  <small className="muted">
                    {r.method === 'google' ? 'Con Google' : 'Con contraseña'} · {deviceLabel(r.userAgent)} · {relative(r.lastAttemptAt)}
                    {r.attempts > 1 && ` · ${r.attempts} intentos`}
                  </small>
                </span>
                <div className="row">
                  <button type="button" className="small grow" disabled={decide.isPending} onClick={() => void onDecide(r, false)}>
                    Denegar
                  </button>
                  <button type="button" className="small grow primary" disabled={decide.isPending} onClick={() => void onDecide(r, true)}>
                    Permitir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function SessionsList() {
  const sessions = useSessions();
  const revoke = useRevokeSession();
  const others = sessions.data?.filter((s) => !s.current) ?? [];

  async function close(id: string) {
    try {
      await revoke.mutateAsync(id);
      toast('Sesión cerrada');
    } catch {
      toast('No se ha podido cerrar la sesión');
    }
  }

  return (
    <div className="card stack-sm">
      <div className="row between">
        <strong>Dispositivos con sesión</strong>
        {sessions.data && <span className="muted small">{sessions.data.length}</span>}
      </div>
      {sessions.isPending && <p className="muted small">Cargando…</p>}
      {sessions.isError && <p className="muted small">No disponible sin conexión.</p>}
      {sessions.data && (
        <ul className="list compact">
          {sessions.data.map((s) => (
            <li key={s.id} className="row between">
              <span className="break">
                {deviceLabel(s.userAgent)}
                {s.current && <span className="pill done">Este</span>}
                <small className="muted">
                  Activa {relative(s.lastUsedAt)} · desde el {fmtDate(s.createdAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}
                </small>
              </span>
              {!s.current && (
                <button type="button" className="small danger-text" disabled={revoke.isPending} onClick={() => void close(s.id)}>
                  Cerrar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <button
          type="button"
          className="small"
          disabled={revoke.isPending}
          onClick={() =>
            revoke.mutate('others', { onSuccess: () => toast('Sesiones cerradas'), onError: () => toast('No se han podido cerrar las sesiones') })
          }
        >
          Cerrar las demás sesiones
        </button>
      )}
    </div>
  );
}

const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
function relative(iso: string) {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (mins > -2) return 'ahora';
  if (mins > -60) return rtf.format(mins, 'minute');
  const hours = Math.round(mins / 60);
  if (hours > -24) return rtf.format(hours, 'hour');
  return rtf.format(Math.round(hours / 24), 'day');
}
