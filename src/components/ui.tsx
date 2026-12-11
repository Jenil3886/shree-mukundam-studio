import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useStudioFeedback } from '../data/store';
import { Link } from 'react-router-dom';

export function Heading({
  title,
  eyebrow,
  actions,
}: {
  title: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading flex flex-wrap items-center justify-between gap-4">
      {
        <div>
          {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
          <h1>{title}</h1>
        </div>
      }
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}
export function Action({
  to,
  children,
  primary = false,
}: {
  to: string;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <Link className={primary ? 'btn primary' : 'btn'} to={to}>
      {children}
    </Link>
  );
}
export function Panel({
  className = '',
  title,
  children,
  action,
}: {
  title?: string;
  className?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className={'panel stack ' + className}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: ReactElement<{
    id?: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
  }>;
  error?: string;
}) {
  const generated = useId();
  const id = children.props.id ?? generated;
  return (
    <div className="grid gap-1 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      {cloneElement(
        children,
        error
          ? { id, 'aria-invalid': true, 'aria-describedby': id + '-error' }
          : { id },
      )}
      {error && (
        <p id={id + '-error'} className="text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function Metric({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="panel">
      <p className="eyebrow">{title}</p>
      <p className="font-sans text-2xl font-semibold tabular-nums">{value}</p>
      {detail && <p className="quiet text-xs">{detail}</p>}
    </div>
  );
}
export function Rows({
  head,
  rows,
  filtered = false,
  emptyLabel = 'No records yet.',
}: {
  head: string[];
  rows: ReactNode[][];
  filtered?: boolean;
  emptyLabel?: string;
}) {
  const numeric = (label: string) =>
    /amount|balance|outstanding|paid|payable|total|agreed|received|remaining|profit|cost|^due$/i.test(
      label,
    );

  return rows.length ? (
    <div className="record-list overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="hidden bg-low text-xs md:table-header-group">
          <tr>
            {head.map((h) => (
              <th
                key={h}
                className={'px-3 py-3 ' + (numeric(h) ? 'md:text-right' : '')}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="grid gap-3 md:table-row-group">
          {rows.map((row, i) => (
            <tr
              key={i}
              className="grid gap-1 rounded-sm border border-line p-3 md:table-row md:border-x-0 md:border-t-0"
            >
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={
                    'md:px-3 md:py-3 ' +
                    (numeric(head[j]) ? 'tabular-nums md:text-right' : '')
                  }
                >
                  {j > 0 && (
                    <span className="mr-2 text-xs text-muted md:hidden">
                      {head[j]}
                    </span>
                  )}
                  {head[j] === 'Status' && typeof cell === 'string' ? (
                    <Chip>{cell}</Chip>
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty-state" role="status">
      <p className="font-semibold">
        {filtered ? 'No matching records' : emptyLabel}
      </p>
      <p className="quiet text-sm">
        {filtered
          ? 'Try a different search or clear the filters.'
          : 'New records will appear here when added.'}
      </p>
    </div>
  );
}
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const studio = useStudioFeedback();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="studio-dialog max-h-[90vh] w-[min(94vw,620px)] overflow-auto rounded-sm border border-line bg-paper p-5 text-espresso backdrop:bg-espresso/40"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2>{title}</h2>
        <button
          type="button"
          className="btn"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </div>
      {studio?.error && (
        <p className="mb-3 text-red-800" role="alert">
          {studio.error}
        </p>
      )}
      <fieldset disabled={studio?.saving} className="contents">
        {children}
      </fieldset>
    </dialog>
  );
}
export function Chip({ children }: { children: ReactNode }) {
  const label = typeof children === 'string' ? children : '';
  const tone = /^(paid|delivered|completed|accepted|approved|confirmed)$/i.test(
    label,
  )
    ? 'status-positive'
    : /cancel|overdue|refund/i.test(label)
      ? 'status-alert'
      : 'status-pending';
  return <span className={'status-chip ' + tone}>{children}</span>;
}
export function Missing({ label }: { label: string }) {
  return (
    <Panel title={label}>
      <Action to="/dashboard">Back to dashboard</Action>
    </Panel>
  );
}
export function csv(name: string, rows: (string | number)[][]) {
  const escaped = rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value);
          const safe =
            typeof value === 'string' && /^[=+\-@\t\r]/.test(text)
              ? "'" + text
              : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + escaped], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
