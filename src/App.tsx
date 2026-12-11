import { useEffect, useRef, useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Layout from './components/Layout';
import { Missing, Panel } from './components/ui';
import { studioRequest, StudioRequestError } from './data/api';
import {
  StudioContext,
  type Command,
  type CommandResult,
  type WorkspaceRecords,
} from './data/store';
import { useOwnerSession } from './data/useOwnerSession';
import SignIn from './pages/SignIn';
import { RequestAccessLink, SetAccessPassword } from './pages/PasswordAccess';
import { Clients, ClientProfile, Enquiries } from './pages/Directory';
import {
  Bookings,
  Estimates,
  EstimateEditor,
  EstimateDetails,
} from './pages/Estimates';
import BookingDetails, { DeliveryPage } from './pages/Booking';
import { Calendar, ShootDetails } from './pages/Calendar';
import { Expenses, Payments, ProfitLoss } from './pages/Finance';
import { Dashboard, StudioSettings } from './pages/Workspace';
import Documents from './pages/Documents';

const screens = [
  { path: '/dashboard', title: 'Studio Dashboard', Page: Dashboard },
  { path: '/clients', title: 'Clients', Page: Clients },
  { path: '/clients/:id', title: 'Client Profile', Page: ClientProfile },
  { path: '/enquiries', title: 'Enquiries & Follow-ups', Page: Enquiries },
  { path: '/bookings', title: 'Bookings & Documents', Page: Bookings },
  { path: '/bookings/:id', title: 'Booking Details', Page: BookingDetails },
  { path: '/estimates', title: 'Estimates', Page: Estimates },
  { path: '/estimates/new', title: 'New Estimate', Page: EstimateEditor },
  { path: '/estimates/:id', title: 'Estimate Details', Page: EstimateDetails },
  { path: '/estimates/:id/edit', title: 'Edit Estimate', Page: EstimateEditor },
  { path: '/calendar', title: 'Shoot Calendar', Page: Calendar },
  { path: '/calendar/:id', title: 'Shoot Details', Page: ShootDetails },
  { path: '/delivery', title: 'Editing & Delivery', Page: DeliveryPage },
  { path: '/payments', title: 'Payments & Outstanding', Page: Payments },
  { path: '/expenses', title: 'Expenses', Page: Expenses },
  { path: '/profit-loss', title: 'Profit & Loss', Page: ProfitLoss },
  {
    path: '/settings',
    title: 'Studio Settings & Team Access',
    Page: StudioSettings,
  },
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
  onExpired,
}: {
  role: 'owner' | 'editor';
  onExpired: () => void;
}) {
  const { pathname } = useLocation();
  const [records, setRecords] = useState<WorkspaceRecords>();
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const active = useRef(false);
  const retry = useRef<{ fingerprint: string; id: string } | undefined>(
    undefined,
  );
  const onExpiredRef = useRef(onExpired);

  useEffect(() => {
    onExpiredRef.current = onExpired;
  }, [onExpired]);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      if (active.current) return;
      void studioRequest<WorkspaceRecords>(
        'records',
        undefined,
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
          }
        })
        .catch((cause) => {
          if (controller.signal.aborted) return;
          if (cause instanceof StudioRequestError && cause.status === 401) {
            onExpiredRef.current();
            return;
          }
          setLoadError(
            'Could not load the workspace. Check the connection and try again.',
          );
        });
    };
    refresh();
    const interval =
      pathname === '/enquiries' ? window.setInterval(refresh, 3000) : undefined;
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [attempt, pathname]);

  async function run(command: Command) {
    if (active.current || !records) return;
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
        onExpiredRef.current();
        return;
      }
      if (cause instanceof StudioRequestError && cause.status === 409)
        setAttempt((n) => n + 1);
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
        <button
          className="btn"
          onClick={() => {
            setLoadError('');
            setAttempt((n) => n + 1);
          }}
        >
          Retry
        </button>
      </Panel>
    );
  if (!records)
    return (
      <div className="empty-state animate-pulse" role="status">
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
        run,
        saving,
        error,
        clearError: () => setError(''),
      }}
    >
      {confirmation && (
        <div
          className="print-hidden flex items-center justify-between gap-3 rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900"
          role="status"
        >
          <p>{confirmation}</p>
          <button
            className="text-sm underline"
            onClick={() => setConfirmation('')}
          >
            Dismiss
          </button>
        </div>
      )}
      {loadError && <p role="alert">{loadError}</p>}
      {error && (
        <p
          className="print-hidden rounded-sm border border-line bg-paper p-3 text-red-800"
          role="status"
        >
          {error}
        </p>
      )}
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
        {role === 'editor' ? (
          <>
            <Route path="/delivery" element={<DeliveryPage />} />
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
            {screens.map(({ path, Page }) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route path="*" element={<Missing label="Page not found" />} />
          </>
        )}
      </Routes>
    </StudioContext.Provider>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, update } = useOwnerSession(
    location.pathname + location.search,
  );
  const [error, setError] = useState('');

  async function signOut() {
    try {
      await studioRequest('logout', {});
      setError('');
      update(null);
      navigate('/studio/login', { replace: true });
    } catch {
      setError('Could not sign out. Try again.');
    }
  }

  const accessPath = location.pathname.replace(/\/$/, '');
  if (accessPath === '/studio/setup')
    return <RequestAccessLink key="setup" purpose="setup" />;
  if (accessPath === '/studio/forgot-password')
    return <RequestAccessLink key="reset" purpose="reset" />;
  if (accessPath === '/studio/set-password')
    return <SetAccessPassword key="setup" purpose="setup" onAccess={update} />;
  if (accessPath === '/studio/reset-password')
    return <SetAccessPassword key="reset" purpose="reset" onAccess={update} />;

  if (session === undefined)
    return <main className="p-8">Checking studio access…</main>;

  const login = /^\/studio\/login\/?$/i.test(location.pathname);
  if (!session) {
    if (login)
      return (
        <SignIn
          onAccess={(owner) => {
            update(owner);
            navigate(returnPath(location.search), { replace: true });
          }}
        />
      );
    const next = new URLSearchParams({
      next: location.pathname + location.search + location.hash,
    });
    return <Navigate replace to={'/studio/login?' + next.toString()} />;
  }
  if (login) return <Navigate replace to={returnPath(location.search)} />;

  return (
    <Layout editor={session.role === 'editor'} onSignOut={() => void signOut()}>
      {error && <p role="alert">{error}</p>}
      <Workspace role={session.role} onExpired={() => update(null)} />
    </Layout>
  );
}
