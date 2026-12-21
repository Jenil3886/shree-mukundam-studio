import { EstimateDefaults } from './EstimateDefaults';
import { Equipment } from './BookingOperations';
import {
  QuotationConfiguration,
  useQuotationsEnabled,
} from './QuotationManagement';
import { EstimateCatalog } from './EstimateCatalog';
import { useStructuredEnabled } from './StructuredEstimates';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

function Tool({
  title,
  children,
  direct = false,
}: {
  title: string;
  children: ReactNode;
  direct?: boolean;
}) {
  const [opened, setOpened] = useState(direct);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!direct || !ref.current) return;
    ref.current.open = true;
    const frame = requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [direct]);
  return (
    <details
      ref={ref}
      className="min-w-0 border-t border-line pt-3"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="cursor-pointer py-2 font-semibold">{title}</summary>
      {opened && children}
    </details>
  );
}
export default function SettingsTools({ category }: { category: string }) {
  const { search, state } = useLocation();
  const direct =
    new URLSearchParams(search).get('tool') === 'estimate-defaults';
  const returnTo =
    typeof state?.returnTo === 'string' &&
    state.returnTo.startsWith('/estimates/')
      ? state.returnTo
      : undefined;
  const quotations = useQuotationsEnabled();
  const structured = useStructuredEnabled();
  return (
    <>
      {category === 'documents' && (
        <Tool title="Estimate Defaults" direct={direct}>
          {returnTo && (
            <Link
              to={returnTo}
              className="mb-3 inline-flex min-h-9 items-center text-sm font-semibold text-accent underline"
            >
              Return to estimate
            </Link>
          )}
          <EstimateDefaults direct={direct} />
        </Tool>
      )}
      {category === 'quotations' &&
        (structured ? (
          <EstimateCatalog initial="proposal" />
        ) : (
          <p>Structured estimates are disabled in this workspace.</p>
        ))}
      {['documents', 'quotations'].includes(category) && quotations && (
        <Tool title="Quotation Policies">
          <QuotationConfiguration />
        </Tool>
      )}
      {category === 'packages' && structured && (
        <Tool title="Estimation Catalogue">
          <EstimateCatalog />
        </Tool>
      )}
      {category === 'packages' && quotations && (
        <Tool title="Equipment">
          <Equipment />
        </Tool>
      )}
    </>
  );
}
