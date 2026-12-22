import { createContext, useContext, type ReactNode } from 'react';
import type { WorkspaceIconName } from '../components/WorkspaceIcon';

export type Confirmation = {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  icon?: WorkspaceIconName;
  danger?: boolean;
  busyLabel?: string;
  details?: { label: string; value: ReactNode }[];
  requirements?: { messages: string[]; links: { to: string; label: string }[] };
  blocked?: boolean;
  onConfirm?: () => void | Promise<void>;
};

export const ConfirmationContext = createContext<
  ((options: Confirmation) => void) | null
>(null);

export function useConfirmation() {
  const open = useContext(ConfirmationContext);
  if (!open) throw new Error('Studio confirmation provider required.');
  return open;
}

export const discardConfirmation = {
  title: 'Discard unsaved changes?',
  description: 'Your edits in this view will be lost.',
  confirmLabel: 'Discard changes',
  cancelLabel: 'Keep editing',
  danger: true,
} satisfies Confirmation;

export const replacePaymentConfirmation = {
  title: 'Replace payment schedule?',
  description:
    'The selected schedule will replace the current milestones in this draft.',
  confirmLabel: 'Replace schedule',
  icon: 'payment',
} satisfies Confirmation;
