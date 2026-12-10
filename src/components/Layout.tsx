import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { portfolioUrl } from '../pages/SignIn';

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
  { label: 'Administration', links: [['Settings', '/settings']] },
];

function Navigation({
  editor,
  onNavigate,
}: {
  editor: boolean;
  onNavigate?: () => void;
}) {
  const sections = editor
    ? [{ label: 'Shoot work', links: [['Editing & Delivery', '/delivery']] }]
    : groups;
  return (
    <nav aria-label="Studio navigation" className="grid gap-5">
      {sections.map(({ label, links }) => (
        <div key={label}>
          <h2 className="eyebrow mb-1 px-3">{label}</h2>
          <ul>
            {links.map(([title, to]) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    'block rounded-sm border-l-2 px-3 py-2 text-sm ' +
                    (isActive
                      ? 'border-gold bg-ivory font-semibold text-espresso'
                      : 'border-transparent hover:bg-ivory')
                  }
                  onClick={onNavigate}
                >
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
    <Link to={editor ? '/delivery' : '/dashboard'} className="block">
      <span className="block font-display text-xl font-semibold">
        Shree Mukundam
      </span>
      <span className="eyebrow">Private Studio</span>
    </Link>
  );
}

export default function Layout({
  editor,
  onSignOut,
  children,
}: {
  editor: boolean;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  useEffect(() => {
    drawer.current?.close();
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
      <aside className="print-hidden sticky top-0 hidden h-screen overflow-y-auto border-r border-line bg-paper px-4 py-6 lg:block">
        <div className="mb-7 px-3">
          <StudioBrand editor={editor} />
        </div>
        <Navigation editor={editor} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="print-hidden flex items-center justify-between gap-3 border-b border-line px-5 py-3 lg:justify-end">
          <div className="lg:hidden">
            <StudioBrand editor={editor} />
          </div>
          <div className="actions">
            <button
              className="btn lg:hidden"
              aria-haspopup="dialog"
              aria-controls="studio-menu"
              onClick={() => drawer.current?.showModal()}
            >
              Menu
            </button>
            <button className="btn hidden lg:inline-flex" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </header>
        <dialog
          ref={drawer}
          id="studio-menu"
          aria-labelledby="studio-menu-title"
          className="print-hidden fixed inset-y-0 left-0 right-auto m-0 h-full max-h-none w-72 max-w-[90vw] border-r border-line bg-paper p-5 text-inherit backdrop:bg-black/40"
        >
          <div className="mb-6 flex items-center justify-between gap-2">
            <h2
              id="studio-menu-title"
              className="font-display text-xl font-semibold"
            >
              Studio menu
            </h2>
            <button className="btn" onClick={() => drawer.current?.close()}>
              Close
            </button>
          </div>
          <Navigation
            editor={editor}
            onNavigate={() => drawer.current?.close()}
          />
          <button className="btn mt-6" onClick={onSignOut}>
            Sign out
          </button>
        </dialog>
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-5 py-8 xl:px-10">
          {children}
        </main>
        <footer className="print-hidden border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-4 text-xs text-muted xl:px-10">
            <span>Shree Mukundam Capture · Private Studio</span>
            <a className="underline" href={portfolioUrl}>
              Public Portfolio
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
