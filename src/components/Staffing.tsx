import { Link } from 'react-router-dom';
import { crewTextRows, staffing } from '../data/crew';
import {
  compareSchedules,
  scheduleDateLabel,
  scheduleTimeLabel,
  type Booking,
} from '../data/model';
import WorkspaceIcon from './WorkspaceIcon';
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
      <div className="grid gap-2.5">
        {[...summary.rows]
          .sort((a, b) => compareSchedules(a.event, b.event))
          .map((row) => {
            const { event } = row;
            const date = scheduleDateLabel(event);
            const time = scheduleTimeLabel(event);
            const venue = event.venue?.trim();
            const requirements = crewTextRows(event.crewRequirements).join(
              ' · ',
            );
            return (
              <article
                className="grid min-w-0 gap-x-4 gap-y-2 rounded-md border border-line bg-workspace px-3 py-2.5 [overflow-wrap:anywhere] sm:grid-cols-[minmax(0,1fr)_auto] sm:px-4"
                aria-label={event.name}
                key={event.id}
              >
                <div className="min-w-0">
                  <h3 className="font-semibold leading-snug">{event.name}</h3>
                  <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {date && (
                      <li className="flex min-w-0 items-start gap-1.5">
                        <WorkspaceIcon
                          name="calendarCheck"
                          className="mt-0.5 size-4 shrink-0 text-accent"
                        />
                        <span>{date}</span>
                      </li>
                    )}
                    {time && (
                      <li className="flex min-w-0 items-start gap-1.5">
                        <WorkspaceIcon
                          name="clock"
                          className="mt-0.5 size-4 shrink-0 text-accent"
                        />
                        <span>{time}</span>
                      </li>
                    )}
                    {venue && !/^(tbc|tbd)$/i.test(venue) && (
                      <li className="flex min-w-0 items-start gap-1.5">
                        <WorkspaceIcon
                          name="pin"
                          className="mt-0.5 size-4 shrink-0 text-accent"
                        />
                        <span>{venue}</span>
                      </li>
                    )}
                  </ul>
                  {requirements && (
                    <p className="mt-2 text-sm">{requirements}</p>
                  )}
                </div>
                <div className="min-w-0 sm:max-w-[19rem] sm:text-right">
                  <p className="text-sm text-muted">{status(row)}</p>
                  {!!items && row.vacant > 0 && (
                    <Link
                      className="mt-1 inline-flex min-h-8 items-center text-sm text-accent underline underline-offset-4"
                      to={{
                        pathname: '/assignments',
                        search: new URLSearchParams({
                          projectId: booking.id,
                          eventId: event.id,
                          view: 'Unassigned',
                        }).toString(),
                      }}
                    >
                      View vacancies
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
      </div>
      <p className="text-xs text-muted">
        Counts include planned and confirmed crew for estimate positions.
        Additional manual assignments appear separately in the roster.
      </p>
    </Panel>
  );
}
