import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  studioRequest,
  StudioRequestError,
  type OwnerSession,
} from '../data/api';
import { AccessPanel } from './SignIn';
import { portfolioReturn } from '../data/portfolioReturn';

type Purpose = 'setup' | 'reset';
const linkClass = 'text-accent underline';
const loginPath = '/studio/login';
const requestPath = (purpose: Purpose, suffix: string) =>
  (purpose === 'setup' ? '/studio/setup' : '/studio/forgot-password') + suffix;
const requestApi = (purpose: Purpose, action: string) =>
  `access/${purpose}/${action}`;

function errorMessage(error: unknown) {
  return error instanceof StudioRequestError
    ? error.message
    : 'Could not reach the Studio server. Please try again.';
}

export function RequestAccessLink({ purpose }: { purpose: Purpose }) {
  const { search } = useLocation();
  const portfolioLogin = portfolioReturn(search, 'login');
  const suffix = portfolioLogin ? '?returnTo=portfolio' : '';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setup = purpose === 'setup';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await studioRequest(requestApi(purpose, 'request'), {
        email,
        ...(portfolioLogin && { returnTo: 'portfolio' }),
      });
      setSent(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccessPanel
      title={
        sent
          ? 'Check your email'
          : setup
            ? 'First-time setup'
            : 'Forgot password?'
      }
      description={
        sent
          ? 'If this address is eligible, a one-time link will arrive shortly.'
          : setup
            ? 'Enter the approved Owner email address. We’ll email a link to set your password.'
            : 'Enter the email address you use to sign in. We’ll email a link if the account is eligible.'
      }
    >
      {sent ? (
        <div className="stack">
          <p role="status">
            Check your inbox and spam folder. The link expires after 20 minutes.
          </p>
          <p className="quiet text-sm">
            If nothing arrives after a few minutes, check the address and
            request another link.
          </p>
          <button type="button" className="btn" onClick={() => setSent(false)}>
            Request another link
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          <label className="grid gap-2">
            {setup ? 'Owner email address' : 'Studio email address'}
            <input
              required
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy
              ? 'Checking email service…'
              : setup
                ? 'Email setup link'
                : 'Email reset link'}
          </button>
        </form>
      )}
      <div className="mt-5 flex flex-wrap gap-4 text-sm">
        <Link className={linkClass} to={portfolioLogin ?? loginPath}>
          Back to sign in
        </Link>
        {setup && (
          <Link className={linkClass} to={requestPath('reset', suffix)}>
            Already have an account? Reset password
          </Link>
        )}
      </div>
    </AccessPanel>
  );
}

export function SetAccessPassword({
  purpose,
  onAccess,
}: {
  purpose: Purpose;
  onAccess: (session: OwnerSession) => void;
}) {
  const { hash, pathname, search } = useLocation();
  const portfolioLogin = portfolioReturn(search, 'login');
  const suffix = portfolioLogin ? '?returnTo=portfolio' : '';
  const navigate = useNavigate();
  const token = new URLSearchParams(hash.slice(1)).get('token') ?? '';
  const [check, setCheck] = useState<{
    token: string;
    error?: string;
    invalid?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);
  const [completed, setCompleted] = useState<OwnerSession['role']>();
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirmation = useRef<HTMLInputElement>(null);
  const setup = purpose === 'setup';
  const title = setup ? 'Set password' : 'Reset password';

  useEffect(() => {
    if (!token || completed) return;
    const controller = new AbortController();
    void studioRequest(
      requestApi(purpose, 'verify'),
      { token },
      controller.signal,
    )
      .then(() => {
        if (!controller.signal.aborted) setCheck({ token });
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setCheck({
            token,
            error: errorMessage(cause),
            invalid:
              cause instanceof StudioRequestError && cause.status === 410,
          });
      });
    return () => controller.abort();
  }, [token, purpose, attempt, completed]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get('password') ?? '');
    const repeated = data.get('confirmation');
    setError('');
    if (
      [...password].length < 8 ||
      new TextEncoder().encode(password).length > 256
    ) {
      setError('Use at least 8 characters and at most 256 UTF-8 bytes.');
      form.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
      return;
    }
    if (password !== repeated) {
      setError('The passwords do not match.');
      confirmation.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const owner = await studioRequest<OwnerSession>(
        requestApi(purpose, 'complete'),
        { token, password, confirmation: repeated },
      );
      form.reset();
      setCompleted(owner.role);
      onAccess(owner);
      navigate(pathname + suffix, { replace: true });
    } catch (cause) {
      if (cause instanceof StudioRequestError && cause.status === 410) {
        setCheck({ token, error: cause.message, invalid: true });
      } else {
        setError(errorMessage(cause));
      }
    } finally {
      setBusy(false);
    }
  }

  if (completed) {
    const portfolioEditor =
      completed === 'owner' ? portfolioReturn(search, 'editor') : undefined;
    return (
      <AccessPanel
        title={setup ? 'Setup complete' : 'Password reset complete'}
        description={
          setup
            ? 'Your Owner account is ready. You’re signed in to Shree Capture Studio.'
            : 'Your password was changed and earlier sessions were signed out.'
        }
      >
        <Link className="btn primary" to={portfolioEditor ?? '/'} replace>
          {portfolioEditor ? 'Open portfolio editor' : 'Open Studio'}
        </Link>
      </AccessPanel>
    );
  }

  const currentCheck = check?.token === token ? check : undefined;
  if (!token || currentCheck?.invalid)
    return (
      <AccessPanel
        title="Link unavailable"
        description="This link is invalid, expired or already used."
      >
        <div className="stack">
          <Link
            className="btn primary"
            to={requestPath(purpose, suffix)}
            replace
          >
            Request a new link
          </Link>
          <Link className={linkClass} to={portfolioLogin ?? loginPath} replace>
            Back to sign in
          </Link>
        </div>
      </AccessPanel>
    );

  return (
    <AccessPanel
      title={title}
      description="Choose a password with at least 8 characters."
    >
      {!currentCheck && <p role="status">Checking your link…</p>}
      {currentCheck?.error && (
        <div className="stack">
          <p role="alert" className="text-red-800">
            {currentCheck.error}
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setCheck(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}
      {currentCheck && !currentCheck.error && (
        <form className="stack" onSubmit={submit}>
          <label className="grid gap-2">
            New password
            <input
              id="studio-new-password"
              required
              type={shown ? 'text' : 'password'}
              name="password"
              autoComplete="new-password"
            />
          </label>
          <label className="grid gap-2">
            Confirm password
            <input
              id="studio-confirm-password"
              required
              type={shown ? 'text' : 'password'}
              name="confirmation"
              autoComplete="new-password"
              ref={confirmation}
            />
          </label>
          <button
            type="button"
            className={`justify-self-start ${linkClass}`}
            aria-controls="studio-new-password studio-confirm-password"
            onClick={() => setShown((value) => !value)}
          >
            {shown ? 'Hide passwords' : 'Show passwords'}
          </button>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving password…' : title}
          </button>
        </form>
      )}
      <Link
        className={`mt-5 inline-block text-sm ${linkClass}`}
        to={portfolioLogin ?? loginPath}
        replace
      >
        Back to sign in
      </Link>
    </AccessPanel>
  );
}
