import { hasTabDrafts } from '../data/privateSession';
import type { SavedIdentity } from '../data/account';
import {
  AccountContext,
  useLeaveAccount,
  type SettingsNotice,
  type LeaveHandler,
} from '../data/account';
import { appearanceKey, currentAppearance } from '../data/appearance';
import { UpdateStudio } from '../pwa';
import StudioWordmark from './StudioWordmark';
import { Button, Drawer } from './controls/Fields';
import type { OwnerSession } from '../data/api';
import { studioBrand } from '../data/model';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Link,
  NavLink,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import ProfileMenu from './ProfileMenu';
import { portfolioUrl } from '../pages/SignIn';
import WorkspaceIcon, { type WorkspaceIconName } from './WorkspaceIcon';

const navIcons: Record<string, WorkspaceIconName> = {
  '/media': 'photos',
  '/dashboard': 'dashboard',
  '/enquiries': 'enquiry',
  '/clients': 'clients',
  '/estimates': 'estimate',
  '/bookings': 'booking',
  '/assignments': 'assignment',
  '/calendar': 'calendar',
  '/delivery': 'video',
  '/payments': 'creditCard',
  '/documents': 'estimate',
  '/team-payments': 'wallet',
  '/expenses': 'receipt',
  '/profit-loss': 'chart',
  '/team-members': 'team',
  '/activity-log': 'history',
  '/team': 'shield',
  '/settings': 'settings',
};
function NavIcon({ path }: { path: string }) {
  return (
    <WorkspaceIcon
      name={navIcons[path]}
      className="h-[18px] w-[18px] shrink-0"
    />
  );
}

const groups = [
  { label: 'Overview', links: [['Dashboard', '/dashboard']] },
  { label: 'Website', links: [['Website photos', '/media']] },
  {
    label: 'Clients & bookings',
    links: [
      ['Enquiries', '/enquiries'],
      ['Clients', '/clients'],
      ['Estimates', '/estimates'],
      ['Bookings', '/bookings'],
    ],
  },
  {
    label: 'Shoot work',
    links: [
      ['Calendar', '/calendar'],
      ['Work Assignments', '/assignments'],
      ['Editing & Delivery', '/delivery'],
      ['Team Members', '/team-members'],
    ],
  },
  {
    label: 'Accounts',
    links: [
      ['Payments', '/payments'],
      ['Document register', '/documents'],
      ['Team Payments', '/team-payments'],
      ['Expenses', '/expenses'],
      ['Profit & Loss', '/profit-loss'],
    ],
  },
  {
    label: 'Administration',
    links: [
      ['Team & Access', '/team'],
      ['Activity Log', '/activity-log'],
      ['Settings', '/settings'],
    ],
  },
];

function Navigation({
  linked,
  editor,
  owner,
  portfolioEditor,
  onNavigate,
}: {
  linked: boolean;
  editor: boolean;
  owner: boolean;
  portfolioEditor: boolean;
  onNavigate?: () => void;
}) {
  const availableGroups = owner
    ? groups
    : groups
        .filter((group) => group.label !== 'Website')
        .map((group) =>
          group.label === 'Administration'
            ? {
                ...group,
                links: group.links.filter(([, to]) => to === '/team'),
              }
            : group,
        );
  const sections = editor
    ? [
        {
          label: 'Shoot work',
          links: [
            ...(linked ? [['My shoots', '/my-shoots']] : []),
            ['Editing & Delivery', '/delivery'],
          ],
        },
      ]
    : portfolioEditor
      ? groups.filter((group) => group.label === 'Website')
      : availableGroups;
  return (
    <nav aria-label="Studio navigation" className="grid gap-4">
      {sections.map(({ label, links }) => (
        <div key={label}>
          {label !== 'Overview' && (
            <h2 className="eyebrow mb-2 px-3">{label}</h2>
          )}
          <ul className="space-y-0.5">
            {links
              .filter(([, to]) => owner || to !== '/team-payments')
              .map(([title, to]) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      'studio-nav-link' + (isActive ? ' is-active' : '')
                    }
                    onClick={onNavigate}
                  >
                    <NavIcon path={to} />
                    {title}
                  </NavLink>
                </li>
              ))}
          </ul>
        </div>
      ))}
      {!owner && (
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            'studio-nav-link' + (isActive ? ' is-active' : '')
          }
        >
          <NavIcon path="/settings" />
          Settings
        </NavLink>
      )}
    </nav>
  );
}

function StudioBrand({ home }: { home: string }) {
  return (
    <Link
      to={home}
      className="studio-brand"
      aria-label={studioBrand.name + ' Studio'}
    >
      <StudioWordmark />
    </Link>
  );
}

export default function Layout({
  session,
  refreshSession,
  editor,
  owner,
  onSignOut,
  onSignOutAll,
  children,
}: {
  editor: boolean;
  owner: boolean;
  session: OwnerSession;
  refreshSession: () => void;
  onSignOut: () => void;
  onSignOutAll: () => void;
  children: ReactNode;
}) {
  // Share the confirmed identity until the next session read supplies the server thumbnail.
  const [confirmed, setConfirmed] = useState<{
    source: OwnerSession;
    identity: SavedIdentity;
  }>();
  const settingsLeaveRef = useRef<LeaveHandler | null>(null);
  const [notice, notify] = useState<SettingsNotice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(
      () => notify(null),
      notice.kind === 'error' ? 7000 : 4000,
    );
    return () => window.clearTimeout(timer);
  }, [notice]);
  const [pending] = useState(() => new Set<() => boolean>());
  const leaveAccount = useLeaveAccount(pending);
  const resumingLink = useRef(false);
  const [appearance, updateAppearance] = useState(currentAppearance);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== appearanceKey && event.key !== null) return;
      const next =
        event.newValue === 'dark' || event.newValue === 'system'
          ? event.newValue
          : 'light';
      document.documentElement.dataset.appearance = next;
      updateAppearance(next);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const portfolioEditor = session.role === 'portfolio-editor';
  const home = portfolioEditor ? '/media' : editor ? '/delivery' : '/dashboard';
  const shortcuts =
    editor || portfolioEditor
      ? [['Home', home]]
      : [
          ['Home', home],
          ['Calendar', '/calendar'],
          ['Estimates', '/estimates'],
          ['Clients', '/clients'],
        ];
  const drawer = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const navigation = useNavigationType();
  const scrollPositions = useRef(new Map<string, number>());
  const lastPath = useRef('');
  useEffect(() => {
    const changed = lastPath.current !== location.pathname;
    lastPath.current = location.pathname;
    if (changed) drawer.current?.close();
    const entries = scrollPositions.current;
    const restore =
      navigation === 'POP' ? entries.get(location.key) : undefined;
    const remember = () => {
      entries.set(location.key, window.scrollY);
    };
    if (entries.size > 80) entries.delete(entries.keys().next().value!);
    let watcher: ResizeObserver | undefined;
    if (restore !== undefined || changed) {
      const top = restore ?? 0;
      const scroll = () => {
        window.scrollTo({ top, left: 0, behavior: 'instant' });
        if (window.scrollY >= top) watcher?.disconnect();
      };
      if (top > 0) {
        watcher = new ResizeObserver(scroll);
        watcher.observe(document.body);
      }
      scroll();
    }
    remember();
    window.addEventListener('scroll', remember);
    const stop = () => watcher?.disconnect();
    window.addEventListener('wheel', stop);
    window.addEventListener('touchstart', stop);
    return () => {
      stop();
      window.removeEventListener('scroll', remember);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    };
  }, [location.key, location.pathname, navigation]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  const section = groups.find((group) =>
    group.links.some(
      ([, path]) =>
        (owner || path !== '/team-payments') &&
        (location.pathname === path ||
          location.pathname.startsWith(path + '/')),
    ),
  );

  return (
    <AccountContext.Provider
      value={{
        session:
          confirmed?.source === session
            ? { ...session, ...confirmed.identity }
            : session,
        profileSaved(identity) {
          setConfirmed({ source: session, identity });
          refreshSession();
        },
        pending,
        settingsLeaveRef,
        notify,
        appearance,
        updateAppearance,
        signOutAll: onSignOutAll,
      }}
    >
      <div
        className="studio-shell"
        onClickCapture={(event) => {
          const link =
            event.target instanceof Element
              ? event.target.closest<HTMLAnchorElement>(
                  'a[href$="/profile"], a[href$="/settings"], a[href*="/settings/"], a[href$="?switch=1"]',
                )
              : null;
          if (
            !link ||
            resumingLink.current ||
            link.hasAttribute('data-estimate-setup') ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            (!Array.from(pending).some((check) => check()) &&
              !(link.matches('[href*="?switch=1"]') && hasTabDrafts()))
          )
            return;
          event.preventDefault();
          event.stopPropagation();
          leaveAccount(() => {
            resumingLink.current = true;
            try {
              link.click();
            } finally {
              resumingLink.current = false;
            }
          });
        }}
      >
        {notice && (
          <div
            className={
              'print-hidden studio-feedback settings-notice studio-feedback-' +
              notice.kind
            }
            role={notice.kind === 'error' ? 'alert' : 'status'}
          >
            <WorkspaceIcon
              name={
                notice.kind === 'error'
                  ? 'failure'
                  : notice.kind === 'preview'
                    ? 'camera'
                    : 'success'
              }
              className="size-5 shrink-0"
            />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              {notice.text}
            </span>
            <button
              type="button"
              aria-label="Dismiss notification"
              className="grid size-9 place-items-center"
              onClick={() => notify(null)}
            >
              <WorkspaceIcon name="close" className="size-4" />
            </button>
          </div>
        )}
        <a href="#studio-main" className="sr-only focus:not-sr-only">
          Skip to workspace
        </a>
        <aside className="studio-sidebar print-hidden">
          <StudioBrand home={home} />
          <Navigation
            linked={!!session.memberId}
            editor={editor}
            owner={owner}
            portfolioEditor={portfolioEditor}
          />
        </aside>
        <div className="studio-stage">
          <header className="workspace-topbar print-hidden">
            <div className="studio-mobile-brand">
              <StudioBrand home={home} />
            </div>
            <nav className="studio-breadcrumb" aria-label="Breadcrumb">
              <Link to={home}>Workspace</Link>
              <span aria-hidden="true">/</span>
              {section &&
                section.label !== 'Overview' &&
                section.links.length > 1 && (
                  <>
                    <span>{section.label}</span>
                    <span aria-hidden="true">/</span>
                  </>
                )}
              <span aria-current="page">
                {location.pathname.startsWith('/estimates/packages')
                  ? 'Photography Packages'
                  : location.pathname === '/profile'
                    ? 'My Profile'
                    : (section?.links.find(
                        ([, path]) =>
                          location.pathname === path ||
                          location.pathname.startsWith(path + '/'),
                      )?.[0] ?? 'Settings')}
              </span>
            </nav>
            <div className="studio-header-actions">
              <a className="btn studio-site-link" href={portfolioUrl}>
                View website <span aria-hidden="true">↗</span>
              </a>
              <ProfileMenu
                onSignOut={() => {
                  leaveAccount(() => {
                    if (settingsLeaveRef.current)
                      settingsLeaveRef.current(onSignOut);
                    else onSignOut();
                  });
                }}
              />
              <Button
                className="btn lg:hidden"
                aria-haspopup="dialog"
                aria-controls="studio-menu"
                onClick={() => drawer.current?.showModal()}
              >
                Menu
              </Button>
            </div>
          </header>
          <UpdateStudio />
          <nav
            aria-label="Quick navigation"
            className="studio-tabs print-hidden"
          >
            {shortcuts.map(([label, path]) => (
              <NavLink key={path} to={path}>
                <NavIcon path={path} />
                {label}
              </NavLink>
            ))}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-controls="studio-menu"
              onClick={() => drawer.current?.showModal()}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                fill="currentColor"
                aria-hidden="true"
              >
                <circle cx="3" cy="9" r="1.5" />
                <circle cx="9" cy="9" r="1.5" />
                <circle cx="15" cy="9" r="1.5" />
              </svg>
              More
            </button>
          </nav>
          <Drawer
            closeRef={drawer}
            id="studio-menu"
            title="Studio menu"
            onClose={() => drawer.current?.close()}
          >
            <StudioBrand home={home} />
            <Navigation
              linked={!!session.memberId}
              editor={editor}
              owner={owner}
              portfolioEditor={portfolioEditor}
              onNavigate={() => drawer.current?.close()}
            />
            <a className="btn mt-4" href={portfolioUrl}>
              View public website ↗
            </a>
          </Drawer>
          <main id="studio-main" className="workspace-main" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </AccountContext.Provider>
  );
}
