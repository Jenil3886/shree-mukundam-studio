import { Button, Drawer } from './controls/Fields';
import type { OwnerSession } from '../data/api';
import { studioBrand } from '../data/model';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import ProfileMenu from './ProfileMenu';
import { portfolioUrl } from '../pages/SignIn';

const navPaths: Record<string, string> = {
  '/dashboard': 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  '/enquiries': 'M4 4h16v12H8l-4 4z M8 8h8 M8 12h5',
  '/clients':
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  '/estimates': 'M5 3h10l4 4v14H5z M9 11h6 M9 15h6 M9 7h2',
  '/bookings': 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16 M8 15l2 2 5-3',
  '/calendar': 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16',
  '/delivery': 'M3 7h18v14H3z M3 7l3-4h12l3 4 M9 12l3 3 4-4',
  '/payments': 'M3 6h18v14H3z M3 10h18 M7 15h4',
  '/expenses': 'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 7h6 M9 11h6 M9 15h3',
  '/profit-loss': 'M4 3v18h17 M8 16l4-5 4 2 5-7',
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
      ['Editing & Delivery', '/delivery'],
    ],
  },
  {
    label: 'Accounts',
    links: [
      ['Payments', '/payments'],
      ['Expenses', '/expenses'],
      ['Profit & Loss', '/profit-loss'],
    ],
  },
  {
    label: 'Administration',
    links: [
      ['Team & Access', '/team'],
      ['Settings', '/settings'],
    ],
  },
];

function Navigation({
  editor,
  owner,
  onNavigate,
}: {
  editor: boolean;
  owner: boolean;
  onNavigate?: () => void;
}) {
  const availableGroups = owner
    ? groups
    : groups.filter((group) => group.label !== 'Administration');
  const sections = editor
    ? [{ label: 'Shoot work', links: [['Editing & Delivery', '/delivery']] }]
    : availableGroups;
  return (
    <nav aria-label="Studio navigation" className="grid gap-4">
      {sections.map(({ label, links }) => (
        <div key={label}>
          <h2 className="eyebrow mb-2 px-3">{label}</h2>
          <ul className="space-y-0.5">
            {links.map(([title, to]) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ' +
                    (isActive
                      ? 'bg-selected font-semibold text-selected-ink shadow-sm'
                      : 'text-muted hover:bg-workspace hover:text-ink')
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

function StudioBrand({ editor }: { editor: boolean }) {
  return (
    <Link
      to={editor ? '/delivery' : '/dashboard'}
      className="inline-block"
      aria-label={studioBrand.name + ' Private Studio'}
    >
      <img
        className="studio-logo-dark h-11 w-auto max-w-[122px] object-contain object-left lg:h-14 lg:max-w-[156px]"
        src="/brand/shree-capture-dark.png"
        alt=""
      />
      <img
        className="studio-logo-light h-11 w-auto max-w-[122px] object-contain object-left lg:h-14 lg:max-w-[156px]"
        src="/brand/shree-capture-light.png"
        alt=""
      />
      <span className="block text-[10px] tracking-widest text-muted">
        PRIVATE STUDIO
      </span>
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

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="print-hidden sticky top-0 hidden h-screen overflow-y-auto border-r border-line bg-surface px-4 py-6 lg:block">
        <div className="mb-5 px-3">
          <StudioBrand editor={editor} />
        </div>
        <Navigation editor={editor} owner={owner} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="workspace-topbar print-hidden flex items-center justify-between gap-3 border-b border-line px-5 py-2">
          <div className="lg:hidden">
            <StudioBrand editor={editor} />
          </div>
          <p className="hidden text-sm text-muted lg:block">
            Private workspace <span className="mx-2 text-line">/</span>
            <span className="font-medium text-ink">
              {groups
                .flatMap((group) => group.links)
                .find(([, path]) => location.pathname.startsWith(path))?.[0] ??
                'Studio'}
            </span>
          </p>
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
        </header>
        <Drawer
          closeRef={drawer}
          id="studio-menu"
          title="Studio menu"
          onClose={() => drawer.current?.close()}
        >
          <div className="mb-4">
            <Button className="btn" onClick={() => drawer.current?.close()}>
              Close
            </Button>
          </div>
          <Navigation
            editor={editor}
            owner={owner}
            onNavigate={() => drawer.current?.close()}
          />
        </Drawer>
        <main className="workspace-main mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-5 md:px-5 xl:px-6">
          {children}
        </main>
        <footer className="print-hidden border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-3 text-xs text-muted xl:px-10">
            <span>{studioBrand.name} · Private Studio</span>
            <a className="underline" href={portfolioUrl}>
              Public Portfolio
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
