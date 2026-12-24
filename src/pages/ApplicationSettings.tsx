import { clearPrivateSession } from '../data/privateSession';
import { studioRequest, announceSessionChange } from '../data/api';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { lazy, useState, useSyncExternalStore } from 'react';
import { version } from '../../package.json';
import { Avatar } from '../components/ProfileMenu';
import { useAccount, useLeaveAccount, displayName } from '../data/account';
import { Radio } from '../components/controls/Fields';
import { appearances, setAppearance } from '../data/appearance';
import { Dialog } from '../components/ui';
import WorkspaceIcon, {
  type WorkspaceIconName,
} from '../components/WorkspaceIcon';
import { installStudio, useInstallation, useStandalone } from '../pwa';
import PersonalProfile from './PersonalProfile';
import './settings.css';

const BusinessSettings = lazy(() => import('./BusinessSettings'));
const Advanced = lazy(() => import('./SettingsTools'));
const Backups = lazy(() => import('./Backups'));
const SystemHealth = lazy(() => import('./SystemHealth'));
function browserHelp() {
  const agent = navigator.userAgent;
  if (/Edg[A]?\//.test(agent))
    return 'In Edge, check the Apps menu for an installation option.';
  if (/Chrome\//.test(agent))
    return 'In Chrome, check the browser menu for Install app or Add to Home screen.';
  if (/Safari\//.test(agent) && /Macintosh/.test(agent))
    return 'In Safari, choose File → Add to Dock if available.';
  if (/Android/.test(agent))
    return 'Check your browser menu for Add to Home screen.';
  return 'Installation is unavailable here. Open Studio in Chrome or Edge to check availability.';
}

export function ApplicationPanel() {
  const mode = useInstallation();
  const [instructions, setInstructions] = useState(false);
  return (
    <div id="application" className="stack">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src="/studio/app/any-192.png"
            width="48"
            height="48"
            alt=""
            className="size-12 shrink-0 rounded-xl"
          />
          <div>
            <h3 className="font-semibold">Shree Capture Studio</h3>
            <p className="mt-0.5 text-sm text-muted">Version {version}</p>
          </div>
        </div>
        <div role="status" className="text-sm sm:max-w-[45%]">
          {mode === 'installed' ? (
            <span className="inline-flex items-center gap-2 font-medium text-accent">
              <WorkspaceIcon name="success" className="size-5" />
              App Installed
            </span>
          ) : mode === 'available' || mode === 'ios' ? (
            <button
              type="button"
              className="btn primary w-full sm:w-auto"
              aria-haspopup={mode === 'ios' ? 'dialog' : undefined}
              onClick={() =>
                mode === 'ios' ? setInstructions(true) : void installStudio()
              }
            >
              <WorkspaceIcon name="download" className="size-4" /> Install App
            </button>
          ) : mode === 'prompting' ? (
            'Waiting for your choice…'
          ) : mode === 'accepted' ? (
            'Installation requested. Check your device for Studio.'
          ) : (
            <p className="text-muted">
              {mode === 'dismissed' && 'Installation dismissed. '}
              {mode === 'failed' && 'Could not open the installer. '}
              {browserHelp()}
            </p>
          )}
        </div>
      </div>
      {mode === 'ios' && instructions && (
        <Dialog
          title="Add Studio to your Home Screen"
          onClose={() => setInstructions(false)}
        >
          <ol className="list-decimal space-y-3 pl-5 text-sm">
            <li>
              Open this page in <strong>Safari</strong>.
            </li>
            <li>
              Tap <strong>Share</strong>, then choose{' '}
              <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Turn on <strong>Open as Web App</strong> if shown, then tap{' '}
              <strong>Add</strong>.
            </li>
          </ol>
          <button
            type="button"
            className="btn primary"
            onClick={() => setInstructions(false)}
          >
            Done
          </button>
        </Dialog>
      )}
    </div>
  );
}

function ChangePassword() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <details className="security-section">
      <summary className="cursor-pointer font-semibold">
        Change password
      </summary>
      <form
        className="stack mt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError('');
          try {
            await studioRequest('password/change', Object.fromEntries(data));
            clearPrivateSession();
            announceSessionChange();
            window.location.replace('/studio/login');
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Could not change password.',
            );
            setBusy(false);
          }
        }}
      >
        <label>
          Current password
          <input
            className="input"
            type="password"
            name="currentPassword"
            required
            autoComplete="current-password"
          />
        </label>
        <label>
          New password (15 characters minimum)
          <input
            className="input"
            type="password"
            name="password"
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirm password
          <input
            className="input"
            type="password"
            name="confirmation"
            required
            autoComplete="new-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>
          Change password and sign out
        </button>
      </form>
    </details>
  );
}
function Security() {
  const { session, signOutAll, pending } = useAccount();
  const leaveAccount = useLeaveAccount(pending);
  const standalone = useStandalone();
  // Use only the browser's low-entropy hints. No UA parsing or inferred hardware.
  const hints = (
    navigator as Navigator & {
      userAgentData?: { platform?: string; brands?: { brand: string }[] };
    }
  ).userAgentData;
  const browser = hints?.brands?.find(({ brand }) =>
    ['Google Chrome', 'Microsoft Edge', 'Opera', 'Brave'].includes(brand),
  )?.brand;
  const platform = hints?.platform;
  const expires = new Date(session.expiresAt);
  return (
    <>
      <section className="security-section">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3>
            <WorkspaceIcon name="session" />
            Current Session
          </h3>
          <span className="inline-flex items-center gap-1.5 text-sm text-success">
            <WorkspaceIcon name="success" className="size-4" />
            Session verified
          </span>
        </header>
        <dl className="security-details">
          <div>
            <dt>Current device</dt>
            <dd>
              {platform && platform !== 'Unknown' ? platform : 'This device'}
            </dd>
          </div>
          <div>
            <dt>{standalone ? 'Application' : 'Browser'}</dt>
            <dd>
              {standalone ? 'Studio · Installed app' : browser || 'Web browser'}
            </dd>
          </div>
          {Number.isFinite(expires.getTime()) && (
            <div>
              <dt>Session expires</dt>
              <dd>
                <time dateTime={session.expiresAt}>
                  {expires.toLocaleString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZoneName: 'short',
                  })}
                </time>
              </dd>
            </div>
          )}
        </dl>
      </section>
      <ChangePassword />
      <section className="security-section security-revoke">
        <div>
          <h3>
            <WorkspaceIcon name="logout" />
            Sign Out All Devices
          </h3>
          <p className="mt-1.5 text-sm text-muted">
            End all your Studio sessions, including this one. You’ll need to
            sign in again on each device.
          </p>
        </div>
        <button
          className="btn security-danger"
          type="button"
          onClick={() => {
            leaveAccount(signOutAll);
          }}
        >
          Sign out all devices
        </button>
      </section>
    </>
  );
}

function Appearance() {
  const { appearance, updateAppearance } = useAccount();
  return (
    <div className="settings-preferences grid gap-4">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Interface theme</legend>
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {appearances.map((option) => (
            <label
              key={option}
              className="appearance-option min-w-0 cursor-pointer"
            >
              <Radio
                name="appearance"
                className="sr-only"
                value={option}
                checked={appearance === option}
                onChange={() => {
                  setAppearance(option);
                  updateAppearance(option);
                }}
              />
              <span className="theme-choice">
                <span
                  className={'theme-art theme-' + option}
                  aria-hidden="true"
                >
                  <i />
                  <b />
                  <b />
                  <b />
                </span>
                <span className="mt-2 flex items-center justify-center gap-1 text-xs capitalize sm:text-sm">
                  {option}
                  {option === appearance && (
                    <WorkspaceIcon
                      name="success"
                      className="size-3.5 text-accent"
                    />
                  )}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="border-t border-line pt-4 text-sm text-muted">
        Your appearance preference is saved automatically on this device.
      </p>
    </div>
  );
}
type Item = [string, string, WorkspaceIconName, string];
const profile: Item = [
  'profile',
  'My Profile',
  'member',
  'Manage your identity and contact details in Studio.',
];
const personal: Item[] = [
  [
    'appearance',
    'Appearance',
    'appearance',
    'Choose how Shree Capture Studio looks on your device.',
  ],
  [
    'security',
    'Security',
    'shield',
    'Review your session and manage access to your account.',
  ],
];
const business: Item[] = [
  [
    'details',
    'Studio Details',
    'studio',
    'Contact information for your studio.',
  ],
  [
    'documents',
    'Documents',
    'receipt',
    'Set numbering and default terms for future documents.',
  ],
  [
    'quotations',
    'Quotation Settings',
    'receipt',
    'Manage reusable proposal content, services, payment templates and terms.',
  ],
  [
    'packages',
    'Service Packages',
    'package',
    'Reuse pricing and deliverables in new estimates.',
  ],
  ['system-health', 'System Health', 'session', ''],
  ['backups', 'Backup & Recovery', 'history', ''],
  [
    'team',
    'Team & Access',
    'clients',
    'Manage the people who work with your studio.',
  ],
];
const install: Item = [
  'install',
  'Application',
  'phone',
  'Manage your studio directly from your home screen.',
];
const media = matchMedia('(min-width: 768px)');
function subscribe(fn: () => void) {
  media.addEventListener('change', fn);
  return () => media.removeEventListener('change', fn);
}
const href = (id: string) =>
  id === 'profile' ? '/profile' : '/settings/' + id;
export default function ApplicationSettings() {
  const desktop = useSyncExternalStore(subscribe, () => media.matches);
  const { session } = useAccount();
  const owner = session.role === 'owner';
  const { category } = useParams();
  const { pathname, key } = useLocation();
  const id =
    pathname === '/profile'
      ? 'profile'
      : (category ?? (desktop ? 'profile' : ''));
  const groups: [string, Item[]][] = [
    ['Personal', desktop ? [profile, ...personal] : personal],
  ];
  if (owner) groups.push(['Studio', business]);
  groups.push(['Device', [install]]);
  const active = [
    profile,
    ...personal,
    ...(owner ? business : []),
    install,
  ].find((item) => item[0] === id);
  if (id && !active) return <Navigate replace to="/settings" />;
  const back = desktop ? null : (
    <Link
      className="inline-flex min-h-11 items-center gap-2 text-sm"
      to={
        active
          ? '/settings'
          : session.role === 'portfolio-editor'
            ? '/media'
            : session.role === 'editor'
              ? '/delivery'
              : '/dashboard'
      }
    >
      <WorkspaceIcon name="arrow" className="size-4 rotate-180" />
      {active ? 'Settings' : 'Workspace'}
    </Link>
  );
  return (
    <div className="settings-root">
      {back}
      <header
        className={desktop ? 'settings-title page-heading' : 'settings-title'}
      >
        <h1
          className={desktop ? 'studio-icon-heading' : 'text-2xl font-semibold'}
        >
          {desktop && <WorkspaceIcon name="settings" className="size-5" />}
          {!desktop && active ? active[1] : 'Settings'}
        </h1>
        {desktop && (
          <p className="mt-1 text-sm text-muted">
            {owner
              ? 'Manage your account, studio and application preferences.'
              : 'Manage your account and application preferences.'}
          </p>
        )}
      </header>
      <div className="settings-layout">
        {(desktop || !active) && (
          <nav aria-label="Settings categories" className="settings-navigation">
            {!desktop && (
              <Link className="settings-row bg-surface" to="/profile">
                <Avatar />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">
                    {displayName(session)}
                  </strong>
                  <span className="block text-xs capitalize text-muted">
                    {session.role.replaceAll('-', ' ')}
                  </span>
                </span>
                <WorkspaceIcon name="arrow" />
              </Link>
            )}
            {groups.map(([label, items]) => (
              <div key={label}>
                <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                  {label}
                </h2>
                <div className="settings-links">
                  {items.map(([key, text, icon]) => (
                    <Link
                      key={key}
                      className="settings-row"
                      aria-current={id === key ? 'page' : undefined}
                      to={href(key)}
                    >
                      <WorkspaceIcon name={icon} />
                      {text}
                      {!desktop && (
                        <WorkspaceIcon
                          name="arrow"
                          className="ml-auto size-4"
                        />
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            {!desktop && (
              <p className="text-center text-xs text-muted">
                Shree Capture Studio · v{version}
              </p>
            )}
          </nav>
        )}
        {active && (
          <section key={id} aria-label={active[1]} className="settings-content">
            {(desktop || active[3]) && (
              <div className="settings-intro">
                {desktop && (
                  <h2 className="text-lg font-semibold">{active[1]}</h2>
                )}
                {active[3] && <p className="text-sm text-muted">{active[3]}</p>}
              </div>
            )}
            {id === 'profile' && <PersonalProfile key={session.email + key} />}
            {id === 'appearance' && <Appearance />}
            {id === 'security' && <Security />}
            {id === 'install' && <ApplicationPanel />}
            {owner && id === 'system-health' && <SystemHealth />}
            {owner && id === 'backups' && <Backups />}
            {owner && ['details', 'documents', 'packages'].includes(id) && (
              <BusinessSettings title={active[1]} category={id} />
            )}
            {owner && id === 'team' && (
              <div className="grid gap-1">
                {[
                  ['Team Members', '/team-members'],
                  ['Team & Access', '/team'],
                ].map(([text, to]) => (
                  <Link
                    key={to}
                    className="settings-row hover:bg-surface-muted"
                    to={to}
                  >
                    {text}
                    <WorkspaceIcon name="arrow" className="ml-auto size-4" />
                  </Link>
                ))}
              </div>
            )}
            {owner && ['documents', 'packages', 'quotations'].includes(id) && (
              <Advanced category={id} />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
