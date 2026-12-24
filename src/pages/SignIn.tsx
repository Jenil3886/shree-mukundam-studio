import StudioWordmark from '../components/StudioWordmark';
import { Button } from '../components/controls/Fields';
import { AccessField, PasswordVisibility } from '../components/AccessField';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { studioRequest, type OwnerSession } from '../data/api';

export const portfolioUrl =
  import.meta.env.VITE_PORTFOLIO_URL ||
  (import.meta.env.DEV ? 'http://localhost:5175' : '/');

export function AccessPanel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="studio-access">
      <div className="access-photography">
        <p className="access-statement">
          Every moment.
          <br />A timeless story.
        </p>
      </div>
      <div className="access-panel">
        <div className="access-content">
          <StudioWordmark />
          <section
            className="access-form"
            aria-labelledby="studio-access-title"
          >
            <header className="mb-6 lg:mb-8">
              <h1 id="studio-access-title">{title}</h1>
              {description && <p className="mt-2 text-muted">{description}</p>}
            </header>
            <div className="stack">{children}</div>
          </section>
          <a
            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink hover:underline"
            href={portfolioUrl}
          >
            View public website
            <WorkspaceIcon name="external" className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </main>
  );
}

export default function SignIn({
  onAccess,
  expired,
  revoked = false,
}: {
  expired: boolean;
  revoked?: boolean;
  onAccess: (session: OwnerSession) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const session = await studioRequest<OwnerSession>('login', {
        email: values.get('email'),
        password: values.get('password'),
      });
      if (
        !session.authenticated ||
        !['owner', 'manager', 'editor', 'portfolio-editor'].includes(
          session.role,
        )
      ) {
        throw new Error('Studio sign-in required.');
      }
      onAccess(session);
    } catch (cause) {
      setError(
        cause instanceof TypeError
          ? 'Could not reach the Studio server. Please try again.'
          : cause instanceof Error
            ? cause.message
            : 'Could not sign in.',
      );
    } finally {
      const password = form.elements.namedItem('password');
      if (password instanceof HTMLInputElement) password.value = '';
      setShown(false);
      setBusy(false);
    }
  }

  return (
    <AccessPanel
      title="Welcome back"
      description="Sign in to your studio workspace"
    >
      {new URLSearchParams(window.location.search).has('activated') && (
        <p role="status" className="text-success">
          Account activated. Sign in with your new password.
        </p>
      )}
      {revoked ? (
        <p role="status" className="studio-feedback studio-feedback-success">
          Signed out of all devices.
        </p>
      ) : (
        expired && (
          <p role="status">
            Your Studio session ended. Sign in again to continue.
          </p>
        )
      )}
      <form className="stack" onSubmit={submit}>
        <AccessField
          label="Studio email address"
          icon="mail"
          required
          type="email"
          name="email"
          autoComplete="username"
          maxLength={254}
        />
        <AccessField
          label="Password"
          icon="lock"
          id="studio-sign-in-password"
          required
          type={shown ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          maxLength={256}
          trailing={
            <PasswordVisibility
              shown={shown}
              label={shown ? 'Hide password' : 'Show password'}
              controls="studio-sign-in-password"
              onToggle={() => setShown((value) => !value)}
            />
          }
        />
        <Link
          className="self-end text-accent hover:underline"
          to="/studio/forgot-password"
        >
          Forgot password?
        </Link>
        <Button className="btn primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </form>
    </AccessPanel>
  );
}
