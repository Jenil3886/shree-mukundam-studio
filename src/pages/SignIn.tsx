import StudioWordmark from '../components/StudioWordmark';
import { Input, Button } from '../components/controls/Fields';
import { studioBrand } from '../data/model';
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
  setup = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  setup?: boolean;
}) {
  return (
    <main className="studio-access">
      <div className="access-identity">
        <StudioWordmark />
        <span>Studio workspace</span>
        {!setup && <a href={portfolioUrl}>View public website ↗</a>}
      </div>
      <section className="access-content">
        <div className="access-form">
          <h1>{title}</h1>
          {description && <p className="quiet mb-6 mt-2">{description}</p>}
          {children}
        </div>
      </section>
    </main>
  );
}

export default function SignIn({
  onAccess,
  expired,
}: {
  expired: boolean;
  onAccess: (session: OwnerSession) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
      setBusy(false);
    }
  }

  return (
    <AccessPanel
      title={`${studioBrand.name} Studio`}
      description="Bookings, clients and accounts for your studio"
    >
      {expired && (
        <p role="status">
          Your Studio session ended. Sign in again to continue.
        </p>
      )}
      <form className="stack" onSubmit={submit}>
        <label className="grid gap-2">
          Studio email address
          <Input
            required
            type="email"
            name="email"
            autoComplete="username"
            maxLength={254}
          />
        </label>
        <label className="grid gap-2">
          Password
          <Input
            required
            type="password"
            name="password"
            autoComplete="current-password"
            maxLength={256}
          />
        </label>
        <Button className="btn primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </form>
      <nav
        aria-label="Account access"
        className="mt-5 flex flex-wrap justify-between gap-3 text-sm"
      >
        <Link className="text-accent underline" to="/studio/forgot-password">
          Forgot password?
        </Link>
      </nav>
    </AccessPanel>
  );
}
