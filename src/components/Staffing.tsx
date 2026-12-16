import { Link } from 'react-router-dom';
import { crewTextRows, staffing } from '../data/crew';
import type { Booking } from '../data/model';
import type { Assignment } from '../data/work';
import { Panel } from './ui';

export function Staffing({
  booking,
  items,
  error,
}: {
  booking: Booking;
  items?: Assignment[];
  error?: string;
}) {
  const summary = staffing(booking.events, items ?? []);
  if (!summary.required) return null;
  function status({
    required,
    assigned,
    vacant,
  }: (typeof summary.rows)[number] | typeof summary) {
    if (!required) return 'No requirements';
    if (!items) return 'Required ' + required;
    const closed = required - assigned - vacant;
    const text =
      booking.status === 'Cancelled'
        ? 'Booking cancelled'
        : assigned === required
          ? 'Fully assigned'
          : assigned
            ? 'Partially assigned'
            : 'Unstaffed';
    return (
      <span className="tabular-nums">
        {text} · {required} required · {assigned} assigned · {vacant} vacant
        {closed > 0 ? ' · ' + closed + ' cancelled' : ''}
      </span>
    );
  }
  return (
    <Panel
      title="Crew requirements"
      action={
        <span className="text-xs text-muted">Accepted V{booking.version}</span>
      }
    >
      <p className="font-semibold text-accent">{status(summary)}</p>
      {!items && <p role="status">{error || 'Checking assignments…'}</p>}
      {summary.rows.map((row) => (
        <div
          className="border-t border-line pt-3 [overflow-wrap:anywhere]"
          key={row.event.id}
        >
          <div className="flex flex-wrap items-center justify-between gap-1">
            <strong>{row.event.name}</strong>
            <span className="text-sm text-muted">{status(row)}</span>
          </div>
          <p className="mt-1 text-sm">
            {crewTextRows(row.event.crewRequirements).join(' · ')}
          </p>
          {!!items && row.vacant > 0 && (
            <Link
              className="mt-1 inline-block text-sm text-accent underline"
              to={
                '/assignments?projectId=' +
                booking.id +
                '&eventId=' +
                row.event.id +
                '&view=Unassigned'
              }
            >
              View vacancies
            </Link>
          )}
        </div>
      ))}
      <p className="text-xs text-muted">
        Counts include planned and confirmed crew for estimate positions.
        Additional manual assignments appear separately in the roster.
      </p>
    </Panel>
  );
}
