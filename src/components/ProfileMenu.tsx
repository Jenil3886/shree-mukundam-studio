import { Button, Radio } from './controls/Fields';
import { DropdownMenu } from './controls/Popup';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { OwnerSession } from '../data/api';
import {
  appearanceKey,
  appearances,
  currentAppearance,
  setAppearance,
} from '../data/appearance';

export default function ProfileMenu({
  session,
  onSignOut,
  onSignOutAll,
}: {
  session: OwnerSession;
  onSignOut: () => void;
  onSignOutAll: () => void;
}) {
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
    return () => {
      window.removeEventListener('storage', sync);
    };
  }, []);

  return (
    <div className="ml-auto min-w-0">
      <DropdownMenu
        aria-label={`Profile for ${session.name || session.email}`}
        trigger={
          <>
            <span
              className="grid h-6 w-6 shrink-0 place-items-center rounded bg-selected font-semibold text-selected-ink sm:hidden"
              aria-hidden="true"
            >
              {(session.name || session.email).charAt(0).toUpperCase()}
            </span>
            <span className="hidden min-w-0 text-left sm:block">
              <span className="block max-w-32 truncate lg:max-w-56">
                {session.name || session.email}
              </span>
              <span className="block text-xs capitalize text-muted">
                {session.role.replaceAll('-', ' ')}
              </span>
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              ▾
            </span>
          </>
        }
      >
        {(close) => (
          <div className="w-60 max-w-full p-2">
            <div className="mb-3 border-b border-line pb-3">
              <p className="break-all text-sm font-medium">
                {session.name || session.email}
              </p>
              {session.name && (
                <p className="break-all text-xs text-muted">{session.email}</p>
              )}
              <p className="text-xs capitalize text-muted">
                {session.role.replaceAll('-', ' ')}
              </p>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Appearance</legend>
              <div className="grid grid-cols-3 gap-1">
                {appearances.map((option) => (
                  <label
                    key={option}
                    className="appearance-option relative cursor-pointer"
                  >
                    <Radio
                      className="sr-only"
                      name="appearance"
                      value={option}
                      checked={appearance === option}
                      onChange={() => {
                        setAppearance(option);
                        updateAppearance(option);
                      }}
                    />
                    <span className="block rounded-md border border-line px-2 py-2 text-center text-sm capitalize">
                      {option}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-3 grid gap-1 border-t border-line pt-2 text-sm">
              <Link
                className="profile-action"
                to="/studio/login?switch=1"
                onClick={close}
              >
                Switch account
              </Link>
              <Button
                className="profile-action"
                onClick={() => {
                  close();
                  onSignOut();
                }}
              >
                Sign out
              </Button>
              <Button
                className="profile-action"
                onClick={() => {
                  close();
                  onSignOutAll();
                }}
              >
                Sign out all devices
              </Button>
            </div>
          </div>
        )}
      </DropdownMenu>
    </div>
  );
}
