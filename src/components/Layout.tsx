import StudioWordmark from './StudioWordmark';
import { Button, Drawer } from './controls/Fields';
import type { OwnerSession } from '../data/api';
import { studioBrand } from '../data/model';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import ProfileMenu from './ProfileMenu';
import { portfolioUrl } from '../pages/SignIn';

const navPaths: Record<string, string> = {
  '/media': 'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 5 M15 8h.01',
  '/dashboard': 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  '/enquiries': 'M4 4h16v12H8l-4 4z M8 8h8 M8 12h5',
  '/clients':
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  '/estimates': 'M5 3h10l4 4v14H5z M9 11h6 M9 15h6 M9 7h2',
  '/bookings': 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16 M8 15l2 2 5-3',
  '/assignments': 'M5 5h14v16H5z M9 3h6v4H9z M8 13l3 3 5-6',
  '/calendar': 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16',
  '/delivery': 'M3 7h18v14H3z M3 7l3-4h12l3 4 M9 12l3 3 4-4',
  '/payments': 'M3 6h18v14H3z M3 10h18 M7 15h4',
  '/team-payments': 'M3 6h18v14H3z M3 11h18 M8 6V3h8v3 M10 15h4',
  '/expenses': 'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 7h6 M9 11h6 M9 15h3',
  '/profit-loss': 'M4 3v18h17 M8 16l4-5 4 2 5-7',
  '/team-members':
    'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M2 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2 M17 5a3 3 0 0 1 0 6 M18 14q4 1 4 6',
  '/activity-log': 'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l4 2',
  '/team':
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M18 8h4 M20 6v4 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  '/settings':
    'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
};
function NavIcon({ path }: { path: string }) {
  return (
    <svg
      className="h-[18px] w-[18px] shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={navPaths[path]} />
    </svg>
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
  editor,
  owner,
  portfolioEditor,
  onNavigate,
}: {
  editor: boolean;
  owner: boolean;
  portfolioEditor: boolean;
  onNavigate?: () => void;
}) {
  const availableGroups = owner
    ? groups
    : groups.filter(
        (group) =>
          group.label !== 'Administration' && group.label !== 'Website',
      );
  const sections = editor
    ? [{ label: 'Shoot work', links: [['Editing & Delivery', '/delivery']] }]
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
  editor,
  owner,
  onSignOut,
  onSignOutAll,
  children,
}: {
  editor: boolean;
  owner: boolean;
  session: OwnerSession;
  onSignOut: () => void;
  onSignOutAll: () => void;
  children: ReactNode;
}) {
  const portfolioEditor = session.role === 'portfolio-editor';
  const home = portfolioEditor ? '/media' : editor ? '/delivery' : '/dashboard';
  const drawer = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  useEffect(() => {
    drawer.current?.close();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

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
    <div className="studio-shell">
      <a href="#studio-main" className="sr-only focus:not-sr-only">
        Skip to workspace
      </a>
      <aside className="studio-sidebar print-hidden">
        <StudioBrand home={home} />
        <Navigation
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
          <div className="studio-breadcrumb">
            <Link to={home}>Workspace</Link>
            <span aria-hidden="true">/</span>
            <span>{section?.label ?? 'Records'}</span>
            {section && section.links.length > 1 && (
              <>
                <span aria-hidden="true">/</span>
                <span>
                  {
                    section.links.find(
                      ([, path]) =>
                        location.pathname === path ||
                        location.pathname.startsWith(path + '/'),
                    )?.[0]
                  }
                </span>
              </>
            )}
          </div>
          <div className="studio-header-actions">
            <a className="btn studio-site-link" href={portfolioUrl}>
              View website <span aria-hidden="true">↗</span>
            </a>
            <ProfileMenu
              session={session}
              onSignOut={onSignOut}
              onSignOutAll={onSignOutAll}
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
        <Drawer
          closeRef={drawer}
          id="studio-menu"
          title="Studio menu"
          onClose={() => drawer.current?.close()}
        >
          <StudioBrand home={home} />
          <Navigation
            editor={editor}
            owner={owner}
            portfolioEditor={portfolioEditor}
            onNavigate={() => drawer.current?.close()}
          />
          <Button className="btn mt-4" onClick={() => drawer.current?.close()}>
            Close menu
          </Button>
          <a className="btn mt-4" href={portfolioUrl}>
            View public website ↗
          </a>
        </Drawer>
        <main id="studio-main" className="workspace-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
