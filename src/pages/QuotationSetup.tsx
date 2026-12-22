import { useCallback, useState } from 'react';
import { Button } from '../components/controls/Fields';
import { discardConfirmation, useConfirmation } from '../data/confirmation';
import { EstimateCatalog } from './EstimateCatalog';
import { EstimateDefaults } from './EstimateDefaults';
import { QuotationConfiguration } from './QuotationManagement';

export type SetupSection = 'policies' | 'defaults' | 'catalogue';

export function QuotationSetup({
  section,
  onSection,
  onApproved,
  onDirtyChange,
  onBusyChange,
  catalogue = true,
}: {
  section: SetupSection;
  onSection: (section: SetupSection) => void;
  onApproved?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  catalogue?: boolean;
}) {
  const confirm = useConfirmation();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const changeDirty = useCallback(
    (value: boolean) => {
      setDirty(value);
      onDirtyChange?.(value);
    },
    [onDirtyChange],
  );
  const changeBusy = useCallback(
    (value: boolean) => {
      setBusy(value);
      onBusyChange?.(value);
    },
    [onBusyChange],
  );
  function open(next: SetupSection) {
    if (next === section) return;
    const switchSection = () => {
      changeDirty(false);
      onSection(next);
    };
    if (dirty) confirm({ ...discardConfirmation, onConfirm: switchSection });
    else switchSection();
  }
  const sections = [
    ['policies', 'Business & tax'],
    ['defaults', 'Terms, payments & rates'],
    ...(catalogue ? [['catalogue', 'Service catalogue']] : []),
  ] as [SetupSection, string][];
  return (
    <div className="stack">
      <nav className="structured-actions" aria-label="Quotation setup">
        {sections.map(([key, label]) => (
          <Button
            key={key}
            type="button"
            className={'btn' + (key === section ? ' primary' : '')}
            aria-current={key === section ? 'page' : undefined}
            disabled={busy}
            onClick={() => open(key)}
          >
            {label}
          </Button>
        ))}
      </nav>
      {section === 'policies' && (
        <QuotationConfiguration
          onApproved={onApproved}
          onDirtyChange={changeDirty}
          onBusyChange={changeBusy}
        />
      )}
      {section === 'defaults' && (
        <EstimateDefaults
          onApproved={onApproved}
          onDirtyChange={changeDirty}
          onBusyChange={changeBusy}
        />
      )}
      {section === 'catalogue' && <EstimateCatalog initial="deliverable" />}
    </div>
  );
}
