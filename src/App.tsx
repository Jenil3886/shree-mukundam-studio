import { businessDay } from './data/directory';
import { reportBrowserError } from './data/browserErrors';
import { emptySettings } from './data/model';
import { Enquiries, Bookings, Estimates } from './pages/Directory';
import { salesPath } from './data/sales';
import { Clients } from './pages/Clients';
import {
  hasSessionStorageScope,
  legacyDraftNotice,
  paymentReplayKey,
  sessionScope,
} from './data/privateSession';
import MyShoots from './pages/MyShoots';
import ConfirmationProvider from './components/ConfirmationProvider';
import { useAccount, useAccountGuard } from './data/account';
import { UpdateStudio } from './pwa';
import PasswordConfirmation from './components/PasswordConfirmation';
import { Button } from './components/controls/Fields';
import {
  Component,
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

const estimates = () => import('./pages/Estimates');
const editing = () => import('./pages/Editing');
const calendar = () => import('./pages/Calendar');
const teamPayments = () => import('./pages/TeamPayments');
const finance = () => import('./pages/Finance');
const workspace = () => import('./pages/Workspace');
const assignments = () => import('./pages/Assignments');
const members = () => import('./pages/TeamMembers');

// Only the requested page's module is loaded. Keep code, never account data.
// A resolved import can render immediately without another Suspense retry.
function routePage<P extends object = object>(
  load: () => Promise<{ default: React.ComponentType<NoInfer<P>> }>,
) {
  let loaded: React.ComponentType<P> | undefined;
  let pending: Promise<void> | undefined;
  function prepare() {
    return (pending ??= load()
      .then((module) => {
        loaded = module.default;
      })
      .catch((error) => {
        pending = undefined;
        throw error;
      }));
  }
  function Page(props: P) {
    const [page, show] = useState(() => loaded);
    const [failure, fail] = useState<Error>();
    useEffect(() => {
      if (page) return;
      let live = true;
      void prepare().then(
        () => {
          if (live) show(() => loaded);
        },
        (error) => {
          if (live) fail(error);
        },
      );
      return () => {
        live = false;
      };
    }, [page]);
    if (failure) throw failure;
    const Screen = page;
    return Screen ? <Screen {...props} /> : <RouteLoading />;
  }
  return Object.assign(Page, { prepare });
}

const ClientProfile = routePage<{ verified: boolean }>(
  () => import('./pages/ClientProfile'),
);
const DocumentRegister = routePage(() => import('./pages/DocumentRegister'));
const EstimateEditor = routePage(async () => ({
  default: (await estimates()).EstimateEditor,
}));
const EstimateDetails = routePage(async () => ({
  default: (await estimates()).EstimateDetails,
}));
const DeliveryPage = routePage(editing);
const EditingDetail = routePage(async () => ({
  default: (await editing()).EditingDetail,
}));
const Calendar = routePage(async () => ({
  default: (await calendar()).Calendar,
}));
const ShootDetails = routePage(async () => ({
  default: (await calendar()).ShootDetails,
}));
const TeamPayments = routePage(teamPayments);
const TeamDocument = routePage(async () => ({
  default: (await teamPayments()).TeamDocument,
}));
const Expenses = routePage(async () => ({
  default: (await finance()).Expenses,
}));
const Payments = routePage(async () => ({
  default: (await finance()).Payments,
}));
const ProfitLoss = routePage(async () => ({
  default: (await finance()).ProfitLoss,
}));
const Dashboard = routePage(async () => ({
  default: (await workspace()).Dashboard,
}));
const ApplicationSettings = routePage(
  () => import('./pages/ApplicationSettings'),
);

const Assignments = routePage(assignments);
const AssignmentDetails = routePage(async () => ({
  default: (await assignments()).AssignmentDetails,
}));
const TeamMembers = routePage(members);
const MemberProfile = routePage(async () => ({
  default: (await members()).MemberProfile,
}));
const StructuredEstimates = routePage(async () => ({
  default: (await import('./pages/StructuredEstimates')).StructuredEstimates,
}));
const SamplePackages = routePage(() => import('./pages/SamplePackages'));
const BookingDetails = routePage(() => import('./pages/Booking'));
const Media = routePage(() => import('./pages/Media'));
const Documents = routePage(() => import('./pages/Documents'));
const ActivityLog = routePage(() => import('./pages/ActivityLog'));
const TeamAccess = routePage(() => import('./pages/TeamAccess'));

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

  componentDidCatch() {
    reportBrowserError('render');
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
  { path: '/enquiries', title: 'Enquiries & Follow-ups', Page: Enquiries },
  { path: '/bookings', title: 'Bookings & Documents', Page: Bookings },
  { path: '/bookings/:id', title: 'Booking Details', Page: BookingDetails },
  { path: '/estimates', title: 'Estimates', Page: Estimates },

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

// Independent screens own their authorized reads. No shared workspace is needed.
const independentContext = {
  source: 'independent',
  scope: 'independent',
  revision: 0,
  total: 0,
  data: {
    clients: [],
    bookings: [],
    leads: [],
    quotes: [],
    shoots: [],
    payments: [],
    expenses: [],
    documents: [],
    settings: emptySettings,
  } satisfies WorkspaceRecords['data'],
};
function operationsPath(path: string, search: string) {
  const [, name, id] = path.split('/');
  switch (name?.toLowerCase()) {
    case 'dashboard':
      return 'operations/dashboard';
    case 'calendar': {
      const date = new URLSearchParams(search).get('date') || businessDay();
      return (
        'operations/calendar?' +
        new URLSearchParams(id ? { id } : { month: date.slice(0, 7) })
      );
    }
    case 'delivery':
    case 'assignments': {
      const module = name.toLowerCase();
      const params = new URLSearchParams(search),
        query = new URLSearchParams();
      const key = params.get(module === 'delivery' ? 'clientId' : 'projectId');
      if (key) query.set('id', key);
      const booking = params.get('bookingId');
      if (module === 'delivery' && booking) query.set('booking', booking);
      return 'operations/' + module + (query.size ? '?' + query : '');
    }
    case 'expenses': {
      const params = new URLSearchParams(search),
        q = new URLSearchParams({ view: 'expenses' });
      for (const k of ['q', 'tab', 'from', 'to', 'page']) {
        const value = params.get(k);
        if (value) q.set(k, value);
      }
      return 'billing?' + q;
    }
    case 'settings':
      return ['details', 'documents', 'packages'].includes(id)
        ? 'operations/inventory'
        : '';
    default:
      return '';
  }
}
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
  const { pathname, search } = useLocation();
  const route = pathname.replace(/\/$/, '');
  const source =
    role === 'editor' || (role !== 'owner' && route.startsWith('/settings'))
      ? 'independent'
      : operationsPath(route, search) ||
        salesPath(route, search) ||
        'independent';
  const scope =
    source.startsWith('sales/estimate?') || source.startsWith('sales/bookings/')
      ? source
      : pathname;
  const packagesRoute =
    role !== 'editor' && /^\/estimates\/packages\/?$/i.test(pathname);
  const clientsRoute =
    role !== 'editor' && /^\/clients(?:\/[^/]+)?\/?$/i.test(pathname);
  const recordRoute =
    pathname.startsWith('/settings') || pathname === '/profile'
      ? '/settings'
      : pathname.startsWith('/estimates/')
        ? '/estimates'
        : pathname;
  const pollEnquiries = recordRoute === '/enquiries';
  const [loaded, setRecords] = useState<
    WorkspaceRecords & { scope: string; source: string }
  >();
  const records =
    source === 'independent'
      ? independentContext
      : loaded?.scope === scope
        ? loaded
        : undefined;
  const currentSource = useRef(source);
  useLayoutEffect(() => {
    currentSource.current = source;
  }, [source]);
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
  const { session: accountSession } = useAccount();
  const verifiedSession = useRef(false);
  useLayoutEffect(() => {
    verifiedSession.current = verified;
    return () => {
      verifiedSession.current = false;
    };
  }, [verified]);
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
    if (!verified || clientsRoute || packagesRoute || source === 'independent')
      return;
    const controller = new AbortController();
    let pending = false;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      if (controller.signal.aborted || pending || document.hidden) return;
      pending = true;
      void readWithRetry(
        () =>
          studioRequest<WorkspaceRecords>(source, undefined, controller.signal),
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted && currentSource.current === source) {
            if (!result?.data || !Number.isInteger(result.revision))
              throw new Error('Invalid workspace response');
            setRecords((previous) =>
              previous?.source !== source ||
              previous.revision <= result.revision
                ? { ...result, scope, source }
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
          if (
            cause instanceof StudioRequestError &&
            [403, 404].includes(cause.status)
          )
            setRecords(undefined);
          setLoadError(
            'Could not load the workspace. Check the connection and try again.',
          );
        })
        .finally(() => {
          pending = false;
        });
    };
    // Start the active module's code alongside its context. No data prefetch.
    const page = screens.find((item) => item.path === route)?.Page;
    if (page && 'prepare' in page && typeof page.prepare === 'function')
      void page.prepare().catch(() => {
        /* Handled on mount by StudioRouteBoundary. */
      });
    queueMicrotask(refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [
    attempt,
    route,
    recordRoute,
    pollEnquiries,
    verified,
    clientsRoute,
    packagesRoute,
    source,
    scope,
  ]);

  async function run(command: Command) {
    if (
      source === 'independent' ||
      !verified ||
      active.current ||
      !records ||
      records.source !== source
    )
      return;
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
        const oldKey =
          'studio-payment-' +
          accountEmail +
          ':' +
          Array.from(new Uint8Array(digest), (x) =>
            x.toString(16).padStart(2, '0'),
          ).join('');
        paymentKey = await paymentReplayKey(oldKey);
        if (!verifiedSession.current) return;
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
      >('commands?response=receipt', {
        requestId: id,
        revision: records.revision,
        command,
      });
      if (
        currentSource.current === source &&
        command.type !== 'quote.save' &&
        command.type !== 'quote.issue' &&
        command.type !== 'bill.issue' &&
        !(command.type === 'quote.accept' && !command.recordOnly)
      )
        setAttempt((n) => n + 1);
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

  // Clients and package routes already own their scoped reads. Keep draft maps mounted.
  if (clientsRoute || packagesRoute)
    return (
      <StudioRouteBoundary pathname={pathname}>
        <Routes>
          <Route path="/estimates/packages" element={<SamplePackages />} />
          <Route path="/clients" element={<Clients verified={verified} />} />
          <Route
            path="/clients/:id"
            element={<ClientProfile key={pathname} verified={verified} />}
          />
        </Routes>
      </StudioRouteBoundary>
    );
  if (source !== 'independent' && loadError && !records)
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
  if (!records) return <RouteLoading />;
  return (
    <StudioContext.Provider
      value={{
        total: records.total,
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
      {source !== 'independent' && loadError && (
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
              <Route path="/my-shoots" element={<MyShoots />} />
              {accountSession.memberId ? (
                <>
                  <Route path="/delivery" element={<DeliveryPage />} />
                  <Route path="/delivery/:id" element={<EditingDetail />} />
                </>
              ) : (
                <Route
                  path="/delivery/*"
                  element={
                    <Panel>
                      <h1>Editing &amp; Delivery</h1>
                      <p>
                        No assignments yet. Ask the Studio owner to link your
                        team profile.
                      </p>
                    </Panel>
                  }
                />
              )}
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
                    (!path.startsWith('/team-payments') &&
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
  const { session, status, refresh, update } = useOwnerSession(
    !standalone || hasSessionStorageScope(),
  );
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
  if (status === 'checking' && !session && !login)
    return (
      <div role="status" className="studio-loading">
        Reconnecting and checking Studio access…
      </div>
    );
  if (!signedOut && !verified && (!session || login))
    return <SessionProblem status={status} retry={refresh} />;
  if (login && (signedOut || switching))
    return (
      <>
        {legacyDraftNotice() && <p role="status">{legacyDraftNotice()}</p>}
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
      key={sessionScope(session)}
      verified={verified}
      status={status}
      retry={refresh}
    >
      {legacyDraftNotice() && <p role="status">{legacyDraftNotice()}</p>}
      <ConfirmationProvider>{protectedContent}</ConfirmationProvider>
    </ProtectedStudio>
  );
}
// Jenil
