import { DropdownMenu } from './controls/Popup';
import { Link } from 'react-router-dom';
import { displayName, useAccount } from '../data/account';
import WorkspaceIcon from './WorkspaceIcon';

export function Avatar({
  small = false,
  name,
  photo,
}: {
  small?: boolean;
  name?: string;
  photo?: string;
}) {
  const { session } = useAccount();
  const image = photo ?? session.photo;
  if (image?.startsWith('data:image/webp;base64,'))
    return (
      <img
        src={image}
        alt=""
        className={`shrink-0 rounded-full object-cover ${small ? 'size-8' : 'size-11'}`}
      />
    );
  const parts = ((name ?? session.name)?.trim() || session.email)
    .split('@')[0]
    .split(/[\s._-]+/)
    .filter(Boolean);
  const initials = [parts[0], parts.length > 1 ? parts.at(-1) : '']
    .map((part) => Array.from(part || '')[0])
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-selected font-semibold text-selected-ink ${small ? 'size-8 text-xs' : 'size-11 text-sm'}`}
    >
      {initials || 'S'}
    </span>
  );
}

export function AccountIdentity() {
  const { session } = useAccount();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="text-sm font-semibold">{displayName(session)}</p>
        <p className="mt-0.5 text-xs text-muted">{session.email}</p>
        <p className="mt-1 text-xs capitalize text-accent">
          {session.role.replaceAll('-', ' ')}
        </p>
      </div>
    </div>
  );
}

export default function ProfileMenu({ onSignOut }: { onSignOut: () => void }) {
  const { session } = useAccount();
  const name = displayName(session);
  return (
    <div className="ml-auto min-w-0">
      <DropdownMenu
        className="account-trigger"
        aria-label={`Profile for ${name}`}
        trigger={
          <>
            <Avatar small />
            <span className="hidden min-w-0 max-w-40 truncate text-sm font-medium min-[360px]:block">
              {name}
            </span>
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              className="shrink-0 text-muted"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="m3 6 5 5 5-5" />
            </svg>
          </>
        }
      >
        {(close) => (
          <div className="account-popup w-64 max-w-full">
            <div className="mb-1 border-b border-line px-2 pb-3 pt-1">
              <AccountIdentity />
            </div>
            <Link
              data-initial-focus
              className="profile-action"
              to="/profile"
              onClick={close}
            >
              <WorkspaceIcon name="member" className="size-4" />
              View Profile
            </Link>
            <button
              type="button"
              className="profile-action text-danger"
              onClick={() => {
                close();
                onSignOut();
              }}
            >
              <WorkspaceIcon name="logout" className="size-4" />
              Logout
            </button>
          </div>
        )}
      </DropdownMenu>
    </div>
  );
}
