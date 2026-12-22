import ConfirmationProvider from './components/ConfirmationProvider';
import { useAccountGuard } from './data/account';
import { UpdateStudio } from './pwa';
import PasswordConfirmation from './components/PasswordConfirmation';
import { Button } from './components/controls/Fields';
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Layout from './components/Layout';
import { Missing, Panel } from './components/ui';
import {
  readWithRetry,
  studioRequest,
  StudioRequestError,
  type OwnerSession,
} from './data/api';
import {
  StudioContext,
  type Command,
  type CommandResult,
  type WorkspaceRecords,
} from './data/store';
import { useOwnerSession } from './data/useOwnerSession';
import type { SessionStatus } from './data/useSession';
import SignIn, { AccessPanel } from './pages/SignIn';
import { RequestAccessLink, SetAccessPassword } from './pages/PasswordAccess';
import type { LegacyEstimateDraft } from './data/store';
import type { EstimateDraft } from './data/estimateDraft';

const directory = () => import('./pages/Directory');
const estimates = () => import('./pages/Estimates');
const editing = () => import('./pages/Editing');
const calendar = () => import('./pages/Calendar');
const teamPayments = () => import('./pages/TeamPayments');
const finance = () => import('./pages/Finance');
const workspace = () => import('./pages/Workspace');
const assignments = () => import('./pages/Assignments');
const members = () => import('./pages/TeamMembers');

const Clients = lazy(() => directory().then((m) => ({ default: m.Clients })));
const ClientProfile = lazy(() =>
  directory().then((m) => ({ default: m.ClientProfile })),
);
const Enquiries = lazy(() =>
  directory().then((m) => ({ default: m.Enquiries })),
);
const DocumentRegister = lazy(() => import('./pages/DocumentRegister'));
const Bookings = lazy(() => estimates().then((m) => ({ default: m.Bookings })));
const Estimates = lazy(() =>
  estimates().then((m) => ({ default: m.Estimates })),
);
const EstimateEditor = lazy(() =>
  estimates().then((m) => ({ default: m.EstimateEditor })),
);
const EstimateDetails = lazy(() =>
  estimates().then((m) => ({ default: m.EstimateDetails })),
);
const DeliveryPage = lazy(editing);
const EditingDetail = lazy(() =>
  editing().then((m) => ({ default: m.EditingDetail })),
);
const Calendar = lazy(() => calendar().then((m) => ({ default: m.Calendar })));
const ShootDetails = lazy(() =>
  calendar().then((m) => ({ default: m.ShootDetails })),
);
const TeamPayments = lazy(teamPayments);
const TeamDocument = lazy(() =>
  teamPayments().then((m) => ({ default: m.TeamDocument })),
);
const Expenses = lazy(() => finance().then((m) => ({ default: m.Expenses })));
const Payments = lazy(() => finance().then((m) => ({ default: m.Payments })));
const ProfitLoss = lazy(() =>
  finance().then((m) => ({ default: m.ProfitLoss })),
);
const Dashboard = lazy(() =>
  workspace().then((m) => ({ default: m.Dashboard })),
);
const ApplicationSettings = lazy(() => import('./pages/ApplicationSettings'));

const Assignments = lazy(assignments);
const AssignmentDetails = lazy(() =>
  assignments().then((m) => ({ default: m.AssignmentDetails })),
);
const TeamMembers = lazy(members);
const MemberProfile = lazy(() =>
  members().then((m) => ({ default: m.MemberProfile })),
);
const StructuredEstimates = lazy(() =>
  import('./pages/StructuredEstimates').then((m) => ({
    default: m.StructuredEstimates,
  })),
);
const SamplePackages = lazy(() => import('./pages/SamplePackages'));
const BookingDetails = lazy(() => import('./pages/Booking'));
const Media = lazy(() => import('./pages/Media'));
const Documents = lazy(() => import('./pages/Documents'));
const ActivityLog = lazy(() => import('./pages/ActivityLog'));
const TeamAccess = lazy(() => import('./pages/TeamAccess'));

function RouteLoading() {
  return (
    <div className="studio-route-loading" role="status">
      <span className="sr-only">Loading this page…</span>
      <div className="studio-skeleton-title" aria-hidden="true" />
      <div className="studio-skeleton-panel" aria-hidden="true">
        <div />
        <div />
        <div />
      </div>
    </div>
  );
}

class StudioRouteBoundary extends Component<
  { pathname: string; children: ReactNode },
  { pathname: string; failed: boolean }
> {
  state = { pathname: this.props.pathname, failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    { pathname }: { pathname: string },
    state: { pathname: string },
  ) {
    return pathname === state.pathname ? null : { pathname, failed: false };
  }

  render() {
    if (this.state.failed) {
      return (
        <Panel title="This Studio page could not load">
          <p role="alert">Check your connection or choose another page.</p>
          <Button className="btn" onClick={() => window.location.reload()}>
            Reload Studio
          </Button>
        </Panel>
      );
    }
    return (
      <Suspense fallback={<RouteLoading />}>{this.props.children}</Suspense>
    );
  }
}

const screens = [
  { path: '/dashboard', title: 'Studio Dashboard', Page: Dashboard },
  { path: '/clients', title: 'Clients', Page: Clients },
  { path: '/clients/:id', title: 'Client Profile', Page: ClientProfile },
  { path: '/enquiries', title: 'Enquiries & Follow-ups', Page: Enquiries },
  { path: '/bookings', title: 'Bookings & Documents', Page: Bookings },
  { path: '/bookings/:id', title: 'Booking Details', Page: BookingDetails },
  { path: '/estimates', title: 'Estimates', Page: Estimates },
  { path: '/estimates/packages', title: 'Packages', Page: SamplePackages },
  {
    path: '/estimates/structured/new',
    title: 'Structured Estimate',
    Page: StructuredEstimates,
  },
  {
    path: '/estimates/structured/:id',
    title: 'Structured Estimate',
    Page: StructuredEstimates,
  },
  { path: '/estimates/new', title: 'New Estimate', Page: EstimateEditor },
  { path: '/estimates/:id', title: 'Estimate Details', Page: EstimateDetails },
  { path: '/estimates/:id/edit', title: 'Edit Estimate', Page: EstimateEditor },
  { path: '/assignments', title: 'Work Assignments', Page: Assignments },
  { path: '/assignments/:id', title: 'Assignment', Page: AssignmentDetails },
  { path: '/calendar', title: 'Shoot Calendar', Page: Calendar },
  { path: '/calendar/:id', title: 'Shoot Details', Page: ShootDetails },
  { path: '/delivery/:id', title: 'Editing Job', Page: EditingDetail },
  { path: '/delivery', title: 'Editing & Delivery', Page: DeliveryPage },
  { path: '/team-payments', title: 'Team Payments', Page: TeamPayments },
  { path: '/team-payments/:id', title: 'Team document', Page: TeamDocument },
  { path: '/payments', title: 'Payments & Outstanding', Page: Payments },
  { path: '/expenses', title: 'Expenses', Page: Expenses },
  { path: '/profit-loss', title: 'Profit & Loss', Page: ProfitLoss },
  { path: '/team-members', title: 'Team Members', Page: TeamMembers },
  { path: '/team-members/:id', title: 'Team Member', Page: MemberProfile },
  { path: '/activity-log', title: 'Activity Log', Page: ActivityLog },
  { path: '/team', title: 'Team & Access', Page: TeamAccess },
  { path: '/documents', title: 'Document register', Page: DocumentRegister },
  { path: '/documents/:id', title: 'Document Preview', Page: Documents },
];

function returnPath(search: string) {
  const target = new URLSearchParams(search).get('next');
  if (
    !target?.startsWith('/') ||
    target.startsWith('//') ||
    target.includes('\\')
  )
    return '/dashboard';
  const parsed = new URL(target, window.location.origin);
  if (
    parsed.origin !== window.location.origin ||
    parsed.pathname.startsWith('//') ||
    /^\/studio\/login\/?$/i.test(parsed.pathname)
  )
    return '/dashboard';
  return parsed.pathname + parsed.search + parsed.hash;
}

function Workspace({
  role,
  accountEmail,
  draftOwner,
  verified,
}: {
  verified: boolean;
  role: 'owner' | 'manager' | 'editor';
  accountEmail: string;
  draftOwner?: string;
}) {
  const { pathname } = useLocation();
  const recordRoute =
    pathname.startsWith('/settings') || pathname === '/profile'
      ? '/settings'
      : pathname.startsWith('/estimates/')
        ? '/estimates'
        : pathname;
  const pollEnquiries = recordRoute === '/enquiries';
  const [records, setRecords] = useState<WorkspaceRecords>();
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const active = useRef(false);
  const [legacyEstimateDrafts] = useState(
    () => new Map<string, LegacyEstimateDraft>(),
  );
  const [estimateDrafts] = useState(() => new Map<string, EstimateDraft>());
  useAccountGuard(
    () =>
      saving ||
      legacyEstimateDrafts.size > 0 ||
      Array.from(estimateDrafts.values()).some((draft) => draft.unsent),
  );
  const retry = useRef<{ fingerprint: string; id: string } | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!verified) return;
    const controller = new AbortController();
    let pending = false;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      if (
        controller.signal.aborted ||
        pending ||
        active.current ||
        document.hidden
      )
        return;
      pending = true;
      void readWithRetry(
        () =>
          studioRequest<WorkspaceRecords>(
            'records',
            undefined,
            controller.signal,
          ),
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted) {
            setRecords((previous) =>
              !previous || previous.revision <= result.revision
                ? result
                : previous,
            );
            setLoadError('');
            if (pollEnquiries && !document.hidden)
              timer = window.setTimeout(refresh, 30_000);
          }
        })
        .catch((cause) => {
          if (controller.signal.aborted) return;
          if (cause instanceof StudioRequestError && cause.status === 401) {
            return;
          }
          setLoadError(
            'Could not load the workspace. Check the connection and try again.',
          );
        })
        .finally(() => {
          pending = false;
        });
    };
    queueMicrotask(refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [attempt, recordRoute, pollEnquiries, verified]);

  async function run(command: Command) {
    if (!verified || active.current || !records) return;
    active.current = true;
    setSaving(true);
    setError('');
    setConfirmation('');
    const fingerprint = JSON.stringify(command);
    let paymentKey: string | undefined;
    try {
      // Retain a payment replay key after a lost response, including after refresh.
      if (command.type === 'payment.record') {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(fingerprint),
        );
        paymentKey =
          'studio-payment-' +
          accountEmail +
          ':' +
          Array.from(new Uint8Array(digest), (x) =>
            x.toString(16).padStart(2, '0'),
          ).join('');
      }
      const id =
        (paymentKey && sessionStorage.getItem(paymentKey)) ||
        (retry.current?.fingerprint === fingerprint
          ? retry.current.id
          : crypto.randomUUID());
      retry.current = { fingerprint, id };
      if (paymentKey) sessionStorage.setItem(paymentKey, id);
      const result = await studioRequest<
        WorkspaceRecords & { result: CommandResult }
      >('commands', { requestId: id, revision: records.revision, command });
      setRecords((previous) =>
        !previous || previous.revision <= result.revision
          ? { revision: result.revision, data: result.data }
          : previous,
      );
      retry.current = undefined;
      if (paymentKey) sessionStorage.removeItem(paymentKey);
      if (command.type !== 'settings.save')
        setConfirmation(
          command.type === 'payment.record'
            ? 'Payment saved. Totals updated and receipt issued.'
            : command.type === 'expense.create'
              ? 'Expense saved. Totals updated.'
              : command.type === 'quote.save'
                ? 'Estimate saved.'
                : 'Changes saved.',
        );
      return result.result;
    } catch (cause) {
      if (cause instanceof StudioRequestError && cause.status === 401) {
        return;
      }
      if (cause instanceof StudioRequestError && cause.status === 409)
        setAttempt((n) => n + 1);
      if (command.type === 'settings.save') throw cause;
      setError(
        cause instanceof TypeError
          ? 'Save could not be confirmed. Your input is still here. Retry the same save when you are online.'
          : cause instanceof Error
            ? cause.message
            : 'Could not save the changes. Please retry.',
      );
    } finally {
      active.current = false;
      setSaving(false);
    }
  }

  if (loadError && !records)
    return (
      <Panel title="Workspace unavailable">
        <p role="alert">{loadError}</p>
        <Button
          className="btn"
          onClick={() => {
            setLoadError('');
            setAttempt((n) => n + 1);
          }}
        >
          Retry
        </Button>
      </Panel>
    );
  if (!records)
    return (
      <div className="studio-loading" role="status">
        <p className="font-semibold">Loading your workspace…</p>
        <p className="quiet text-sm">
          Getting clients, bookings and account totals.
        </p>
      </div>
    );
  return (
    <StudioContext.Provider
      value={{
        data: records.data,
        role,
        estimateDrafts,
        legacyEstimateDrafts,
        draftOwner,
        verified,
        run,
        saving,
        error,
        clearError: () => setError(''),
        refresh: () => setAttempt((n) => n + 1),
      }}
    >
      {loadError && (
        <Panel title="Workspace connection interrupted">
          <p role="status">{loadError}</p>
          <Button
            className="btn"
            onClick={() => {
              setLoadError('');
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </Panel>
      )}
      {saving && (
        <p role="status" className="sr-only">
          Saving changes…
        </p>
      )}
      {confirmation && (
        <div
          className="print-hidden studio-feedback studio-feedback-success"
          role="status"
        >
          <p>{confirmation}</p>
          <Button
            className="text-sm underline"
            onClick={() => setConfirmation('')}
          >
            Dismiss
          </Button>
        </div>
      )}
      {loadError && <p role="alert">{loadError}</p>}
      {error && (
        <p
          className="print-hidden studio-feedback studio-feedback-error"
          role="status"
        >
          {error}
        </p>
      )}
      <StudioRouteBoundary pathname={pathname}>
        <Routes>
          <Route
            index
            element={
              <Navigate
                to={role === 'editor' ? '/delivery' : '/dashboard'}
                replace
              />
            }
          />
          <Route path="/profile" element={<ApplicationSettings />} />
          <Route
            path="/settings/:category?"
            element={<ApplicationSettings />}
          />
          {role === 'editor' ? (
            <>
              <Route path="/delivery" element={<DeliveryPage />} />
              <Route path="/delivery/:id" element={<EditingDetail />} />
              <Route
                path="*"
                element={
                  <Panel title="Owner access required">
                    <p>Editors can work on their assigned deliveries.</p>
                    <Navigate to="/delivery" replace />
                  </Panel>
                }
              />
            </>
          ) : (
            <>
              {role === 'owner' && <Route path="/media" element={<Media />} />}
              {screens
                .filter(
                  ({ path }) =>
                    role === 'owner' ||
                    (path !== '/team' &&
                      !path.startsWith('/team-payments') &&
                      path !== '/activity-log'),
                )
                .map(({ path, Page }) => (
                  <Route key={path} path={path} element={<Page />} />
                ))}
              <Route path="*" element={<Missing label="Page not found" />} />
            </>
          )}
        </Routes>
      </StudioRouteBoundary>
    </StudioContext.Provider>
  );
}

function StudioEntry({
  revoked,
  onAccess,
  expired,
}: {
  expired: boolean;
  revoked: boolean;
  onAccess: (session: OwnerSession) => void;
}) {
  const [status, setStatus] = useState<'loading' | 'setup' | 'login' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    queueMicrotask(() => {
      if (signal.aborted) return;
      void readWithRetry(
        () =>
          studioRequest<{ setupRequired: boolean }>(
            'access/bootstrap-status',
            undefined,
            signal,
          ),
        signal,
      )
        .then((result) => {
          if (!signal.aborted)
            setStatus(result.setupRequired ? 'setup' : 'login');
        })
        .catch(() => {
          if (!signal.aborted) setStatus('error');
        });
    });
    return () => lifecycle.abort();
  }, [attempt]);

  if (status === 'setup') {
    return (
      <RequestAccessLink
        purpose="setup"
        onSetupRequested={() => setAttempt((n) => n + 1)}
      />
    );
  }
  if (status === 'login')
    return <SignIn onAccess={onAccess} expired={expired} revoked={revoked} />;
  return (
    <AccessPanel title="Studio access">
      {status === 'loading' ? (
        <p role="status">Checking Studio setup…</p>
      ) : (
        <div className="stack">
          <p role="alert">Could not check Studio setup.</p>
          <Button
            type="button"
            className="btn"
            onClick={() => {
              setStatus('loading');
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}
    </AccessPanel>
  );
}

function SessionProblem({
  status,
  retry,
}: {
  status: SessionStatus;
  retry: () => void;
}) {
  const message = {
    checking: 'Reconnecting and checking Studio access…',
    network: 'Could not reach Studio. Check your connection and try again.',
    unavailable: 'Studio is temporarily unavailable. Try again shortly.',
    forbidden:
      'This request was denied. Check that you are using the configured Studio address.',
    error: 'Studio could not verify your access. Try again.',
  }[status as 'checking' | 'network' | 'unavailable' | 'forbidden' | 'error'];
  return (
    <AccessPanel title="Studio access">
      <p role={status === 'checking' ? 'status' : 'alert'}>{message}</p>
      {status === 'network' && (
        <p>
          Studio is offline. Keep this window open to preserve unsaved edits.
        </p>
      )}
      {status !== 'checking' && (
        <Button className="btn" type="button" onClick={retry}>
          Try again
        </Button>
      )}
    </AccessPanel>
  );
}

function ProtectedStudio({
  verified,
  status,
  retry,
  children,
}: {
  verified: boolean;
  status: SessionStatus;
  retry: () => void;
  children: ReactNode;
}) {
  const region = useRef<HTMLDivElement>(null);
  const suspended = useRef<HTMLDialogElement[]>([]);
  useLayoutEffect(() => {
    if (!verified) {
      // Modal dialogs in the top layer escape their ancestor's inert state.
      suspended.current = Array.from(
        region.current?.querySelectorAll<HTMLDialogElement>('dialog[open]') ??
          [],
      );
      suspended.current.forEach((dialog) => dialog.close());
    } else {
      suspended.current.forEach((dialog) => {
        if (dialog.isConnected && !dialog.open) dialog.showModal();
      });
      suspended.current = [];
    }
  }, [verified]);
  return (
    <>
      {!verified && <SessionProblem status={status} retry={retry} />}
      <div ref={region} hidden={!verified} inert={!verified}>
        {children}
      </div>
    </>
  );
}

export default function App() {
  return (
    <ConfirmationProvider>
      <StudioApp />
    </ConfirmationProvider>
  );
}

function StudioApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const accessPath = location.pathname.replace(/\/$/, '');
  const standalone = [
    '/studio/setup',
    '/studio/forgot-password',
    '/studio/set-password',
    '/studio/reset-password',
    '/studio/invitations/accept',
  ].includes(accessPath);
  const { session, status, refresh, update } = useOwnerSession(!standalone);
  const verified = status === 'authenticated';
  const [error, setError] = useState('');
  const [revoked, setRevoked] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  async function signOut() {
    try {
      await studioRequest('logout', {});
      setError('');
      setConfirmSignOut(false);
      update(null);
      navigate('/studio/login', { replace: true });
    } catch {
      setError('Could not sign out. Try again.');
    }
  }

  const signOutAll = () => setConfirmSignOut(true);
  const signOutDialog = confirmSignOut && session && (
    <PasswordConfirmation
      title="Sign out all devices"
      revokeSessions
      onClose={() => setConfirmSignOut(false)}
      onConfirm={async (currentPassword) => {
        await studioRequest('sessions/revoke-all', { currentPassword });
        setRevoked(true);
        setConfirmSignOut(false);
        update(null);
        navigate('/studio/login', { replace: true });
      }}
    />
  );

  if (accessPath === '/studio/setup')
    return <Navigate replace to={'/studio/login' + location.search} />;
  if (accessPath === '/studio/forgot-password')
    return <RequestAccessLink key="reset" purpose="reset" />;
  if (accessPath === '/studio/set-password')
    return <SetAccessPassword key="setup" purpose="setup" onAccess={update} />;
  if (accessPath === '/studio/reset-password')
    return <SetAccessPassword key="reset" purpose="reset" onAccess={update} />;
  if (accessPath === '/studio/invitations/accept')
    return (
      <SetAccessPassword key="invite" purpose="invite" onAccess={update} />
    );

  const signedOut = status === 'signed-out' || status === 'expired';
  const login = /^\/studio\/login\/?$/i.test(location.pathname);
  const switching = new URLSearchParams(location.search).get('switch') === '1';
  if (!signedOut && !verified && (!session || login))
    return <SessionProblem status={status} retry={refresh} />;
  if (login && (signedOut || switching))
    return (
      <>
        {signedOut && <UpdateStudio signedOut />}
        <StudioEntry
          expired={status === 'expired'}
          revoked={revoked}
          onAccess={(account) => {
            setRevoked(false);
            setError('');
            update(account);
            navigate(returnPath(location.search), { replace: true });
          }}
        />
      </>
    );
  if (!session) {
    const next = new URLSearchParams({
      next: location.pathname + location.search + location.hash,
    });
    return <Navigate replace to={'/studio/login?' + next.toString()} />;
  }
  if (login) return <Navigate replace to={returnPath(location.search)} />;
  const protectedContent =
    session.role === 'portfolio-editor' ? (
      <Layout
        session={session}
        refreshSession={refresh}
        editor={false}
        owner={false}
        onSignOut={() => void signOut()}
        onSignOutAll={() => void signOutAll()}
      >
        {error && <p role="alert">{error}</p>}
        {signOutDialog}
        <StudioRouteBoundary pathname={location.pathname}>
          <Routes>
            <Route path="/media" element={<Media />} />
            <Route path="/profile" element={<ApplicationSettings />} />
            <Route
              path="/settings/:category?"
              element={<ApplicationSettings />}
            />
            <Route path="*" element={<Navigate to="/media" replace />} />
          </Routes>
        </StudioRouteBoundary>
      </Layout>
    ) : (
      <Layout
        session={session}
        refreshSession={refresh}
        editor={session.role === 'editor'}
        owner={session.role === 'owner'}
        onSignOut={() => void signOut()}
        onSignOutAll={() => void signOutAll()}
      >
        {error && <p role="alert">{error}</p>}
        {signOutDialog}
        <Workspace
          role={session.role}
          accountEmail={session.email}
          draftOwner={session.draftOwner}
          verified={verified}
        />
      </Layout>
    );
  return (
    <ProtectedStudio
      key={
        (session.draftOwner ?? session.email) +
        ':' +
        session.role +
        ':' +
        session.expiresAt
      }
      verified={verified}
      status={status}
      retry={refresh}
    >
      {protectedContent}
    </ProtectedStudio>
  );
}
// Jenil
