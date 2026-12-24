import { Button } from '../components/controls/Fields';
import { AccessField, PasswordVisibility } from '../components/AccessField';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  studioRequest,
  StudioRequestError,
  type OwnerSession,
} from '../data/api';
import { AccessPanel } from './SignIn';
import { portfolioReturn } from '../data/portfolioReturn';

type Purpose = 'setup' | 'reset' | 'invite';
const linkClass = 'text-accent underline';
const loginPath = '/studio/login';
const requestPath = (purpose: Purpose, suffix: string) =>
  (purpose === 'setup' ? loginPath : '/studio/forgot-password') + suffix;
const requestApi = (purpose: Purpose, action: string) =>
  purpose === 'invite'
    ? `access/invite/${action}`
    : `access/${purpose}/${action}`;

function errorMessage(error: unknown) {
  return error instanceof StudioRequestError
    ? error.message
    : 'Could not reach the Studio server. Please try again.';
}

export function RequestAccessLink({
  purpose,
  onSetupRequested,
}: {
  purpose: 'setup' | 'reset';
  onSetupRequested?: () => void;
}) {
  const { search } = useLocation();
  const portfolioLogin = portfolioReturn(search, 'login');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submission = useRef(false);
  const retryDeadline = useRef(0);
  const [retryUntil, setRetryUntil] = useState(0);
  const [clock, setClock] = useState(Date.now);
  const waitSeconds = Math.max(0, Math.ceil((retryUntil - clock) / 1000));

  useEffect(() => {
    if (!retryUntil) return;
    function tick() {
      const now = Date.now();
      setClock(now);
      if (now >= retryUntil) setRetryUntil(0);
    }
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [retryUntil]);

  const setup = purpose === 'setup';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submission.current || sent || Date.now() < retryDeadline.current)
      return;
    submission.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await studioRequest<{ accepted?: boolean }>(
        requestApi(purpose, 'request'),
        {
          email,
          ...(portfolioLogin && { returnTo: 'portfolio' }),
        },
      );
      if (setup && result?.accepted !== true) {
        setError(
          'The Studio server did not confirm that it sent the setup link.',
        );
        return;
      }
      setSent(true);
      onSetupRequested?.();
    } catch (cause) {
      if (
        cause instanceof StudioRequestError &&
        cause.status === 429 &&
        cause.retryAfter !== undefined
      ) {
        const now = Date.now();
        retryDeadline.current = now + cause.retryAfter;
        setClock(now);
        setRetryUntil(retryDeadline.current);
      } else {
        setError(errorMessage(cause));
      }
    } finally {
      submission.current = false;
      setBusy(false);
    }
  }

  return (
    <AccessPanel
      title={
        sent
          ? 'Check your email'
          : setup
            ? 'Set up your Studio'
            : 'Forgot password?'
      }
      description={
        setup || sent
          ? undefined
          : 'Enter the email address you use to sign in. We’ll email a link if the account is eligible.'
      }
    >
      {sent ? (
        <div className="stack">
          <p role="status">
            {setup
              ? 'The mail server accepted your setup email. Open the link to set your password. It expires after 30 minutes.'
              : 'If this address is eligible, a link will arrive shortly. It expires after 30 minutes.'}
          </p>
          <p className="quiet text-sm">
            If nothing arrives after a few minutes, check the address and
            request another link.
          </p>
          <Button type="button" className="btn" onClick={() => setSent(false)}>
            Request another link
          </Button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          <AccessField
            label={setup ? 'Email address' : 'Studio email address'}
            icon="mail"
            required
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
            }}
          />
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          {waitSeconds > 0 && (
            <p role="status" className="text-danger">
              Too many requests. Try again when the countdown ends.
            </p>
          )}
          <Button className="btn primary" disabled={busy || waitSeconds > 0}>
            {busy
              ? 'Sending link…'
              : waitSeconds > 0
                ? 'Try again in ' + waitSeconds + 's'
                : setup
                  ? 'Send setup link'
                  : 'Email reset link'}
          </Button>
        </form>
      )}
      {!setup && (
        <div className="mt-5 text-sm">
          <Link className={linkClass} to={portfolioLogin ?? loginPath}>
            Back to sign in
          </Link>
        </div>
      )}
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
    role?: string;
    email?: string;
  }>();
  const [invitedRole, setInvitedRole] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [completed, setCompleted] = useState<
    OwnerSession['role'] | 'invited'
  >();
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirmation = useRef<HTMLInputElement>(null);
  const setup = purpose === 'setup';
  const title = setup
    ? 'Set password'
    : purpose === 'invite'
      ? 'Activate Account'
      : 'Reset password';

  useEffect(() => {
    if (!token || completed) return;
    const controller = new AbortController();
    void studioRequest<{ role?: string; email?: string } | undefined>(
      requestApi(purpose, 'verify'),
      { token },
      controller.signal,
    )
      .then((details) => {
        if (!controller.signal.aborted) {
          setCheck({ token, role: details?.role, email: details?.email });
          if (purpose === 'invite') setInvitedRole(details?.role);
        }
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
      [...password].length < 15 ||
      new TextEncoder().encode(password).length > 256
    ) {
      setError('Use at least 15 characters and at most 256 UTF-8 bytes.');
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
      if (purpose === 'invite') {
        const accepted = await studioRequest<
          OwnerSession | { accepted: boolean }
        >(requestApi(purpose, 'accept'), {
          token,
          password,
          confirmation: repeated,
        });
        form.reset();
        if ('authenticated' in accepted) {
          onAccess(accepted);
          const portfolio =
            accepted.role === 'portfolio-editor'
              ? portfolioReturn('?returnTo=portfolio', 'editor')
              : undefined;
          if (portfolio) window.location.assign(portfolio);
          else navigate('/', { replace: true });
        } else {
          navigate('/studio/login?activated=1&switch=1', { replace: true });
        }
        return;
      }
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
    if (completed === 'invited') {
      const portfolioLogin = portfolioReturn('?returnTo=portfolio', 'login');
      const destination =
        invitedRole === 'portfolio-editor' && portfolioLogin
          ? portfolioLogin
          : '/studio/login';
      return (
        <AccessPanel
          title="Invitation accepted"
          description="Your account is ready. Sign in with your email and the password you just created."
        >
          <a className="btn primary" href={destination}>
            Go to sign in
          </a>
        </AccessPanel>
      );
    }
    const portfolioEditor =
      completed === 'owner' || completed === 'portfolio-editor'
        ? portfolioReturn(search, 'editor')
        : undefined;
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
      description="Choose a password with at least 15 characters."
    >
      {!currentCheck && <p role="status">Checking your link…</p>}
      {currentCheck?.error && (
        <div className="stack">
          <p role="alert" className="text-danger">
            {currentCheck.error}
          </p>
          <Button
            type="button"
            className="btn"
            onClick={() => {
              setCheck(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}
      {currentCheck && !currentCheck.error && (
        <form className="stack" onSubmit={submit}>
          {purpose === 'invite' && (
            <label>
              Email address
              <input
                className="input"
                readOnly
                autoComplete="username"
                value={currentCheck.email ?? ''}
              />
            </label>
          )}
          <AccessField
            label="New password"
            icon="lock"
            id="studio-new-password"
            required
            type={shown ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            trailing={
              <PasswordVisibility
                shown={shown}
                label={shown ? 'Hide passwords' : 'Show passwords'}
                controls="studio-new-password studio-confirm-password"
                onToggle={() => setShown((value) => !value)}
              />
            }
          />
          <AccessField
            label="Confirm password"
            icon="lock"
            id="studio-confirm-password"
            required
            type={shown ? 'text' : 'password'}
            name="confirmation"
            autoComplete="new-password"
            ref={confirmation}
          />
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <Button className="btn primary" disabled={busy}>
            {busy ? 'Saving password…' : title}
          </Button>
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
