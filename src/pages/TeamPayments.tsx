import { lazy, Suspense, type ComponentProps } from 'react';
import { useStudio } from '../data/store';

const Ledger = lazy(() => import('./TeamLedger'));
const Paper = lazy(async () => ({
  default: (await import('./TeamLedger')).TeamDocument,
}));

export default function TeamPayments(props: ComponentProps<typeof Ledger>) {
  const { role } = useStudio();
  return role === 'owner' ? (
    <Suspense fallback={<p role="status">Loading team payments…</p>}>
      <Ledger {...props} />
    </Suspense>
  ) : null;
}
export function TeamDocument() {
  const { role } = useStudio();
  return role === 'owner' ? (
    <Suspense fallback={<p role="status">Loading document…</p>}>
      <Paper />
    </Suspense>
  ) : null;
}
