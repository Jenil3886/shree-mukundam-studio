import { studioBrand } from '../data/model';
import { useState, type FormEvent } from 'react';
import { studioRequest, type OwnerSession } from '../data/api';

export const portfolioUrl =
  import.meta.env.VITE_PORTFOLIO_URL ||
  (import.meta.env.DEV ? 'http://localhost:5175' : '/');

export default function SignIn({
  onAccess,
}: {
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
        (session.role !== 'owner' && session.role !== 'editor')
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
    <main className="mx-auto min-h-screen max-w-7xl px-5 py-6 md:px-12">
      <a className="text-accent hover:underline" href={portfolioUrl}>
        ← Back to Public Portfolio
      </a>
      <div className="panel mx-auto mt-12 max-w-md md:mt-20 md:p-10">
        <p className="eyebrow">Private Studio Access</p>
        <h1 className="mt-2">{studioBrand.name} Studio</h1>
        <p className="quiet mb-6 mt-2">
          Bookings, clients and accounts for your studio
        </p>
        <form className="stack" onSubmit={submit}>
          <label className="grid gap-2">
            Studio email address
            <input
              required
              type="email"
              name="email"
              autoComplete="username"
              maxLength={254}
            />
          </label>
          <label className="grid gap-2">
            Password
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
              maxLength={256}
            />
          </label>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
        </form>
      </div>
      <p className="quiet mt-8 text-center text-xs">
        {studioBrand.name} · Private Studio
      </p>
    </main>
  );
}
