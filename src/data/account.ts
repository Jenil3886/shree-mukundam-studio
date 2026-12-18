import type { Appearance } from './appearance';
import { createContext, useContext, useLayoutEffect } from 'react';
import type { OwnerSession } from './api';

export type SavedIdentity = Pick<OwnerSession, 'name' | 'profile' | 'photo'>;
export type SettingsNotice = {
  text: string;
  kind: 'success' | 'error' | 'preview';
};
export type LeaveHandler = (leave: () => void) => void;

export const AccountContext = createContext<{
  session: OwnerSession;
  profileSaved: (identity: SavedIdentity) => void;
  appearance: Appearance;
  updateAppearance: (choice: Appearance) => void;
  signOutAll: () => void;
  settingsLeaveRef: { current: LeaveHandler | null };
  notify: (value: SettingsNotice | null) => void;
  pending: Set<() => boolean>;
} | null>(null);

export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error('Studio account required');
  return account;
}

export function useAccountGuard(check: () => boolean) {
  const { pending } = useAccount();
  useLayoutEffect(() => {
    pending.add(check);
    return () => {
      pending.delete(check);
    };
  }, [pending, check]);
}

export function canLeaveAccount(pending: Set<() => boolean>) {
  return (
    !Array.from(pending).some((check) => check()) ||
    window.confirm(
      'Some changes are still unsaved. Leave and risk losing these changes?',
    )
  );
}

export function displayName(session: OwnerSession) {
  const name = session.name?.trim();
  if (name && !name.includes('@')) return name;
  return 'My account';
}
