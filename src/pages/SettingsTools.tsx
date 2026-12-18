import { Equipment } from './BookingOperations';
import {
  QuotationConfiguration,
  useQuotationsEnabled,
} from './QuotationManagement';
import { EstimateCatalog } from './EstimateCatalog';
import { useStructuredEnabled } from './StructuredEstimates';
import { useState, type ReactNode } from 'react';

function Tool({ title, children }: { title: string; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <details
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
  const quotations = useQuotationsEnabled();
  const structured = useStructuredEnabled();
  return (
    <>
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
