import { useStudio } from './store';
import { dateLabel, type Shoot } from './model';
export type Slot = {
  eventId: string;
  name: string;
  start: string;
  end: string;
  venue: string;
  report: string;
  allDay?: true;
};
export type Assignment = {
  _id: string;
  revision: number;
  scope: {
    kind: 'booking' | 'shoot' | 'editing';
    projectId: string;
    eventId?: string;
  };
  crewSource?: {
    code: import('./crew').CrewRequirement['code'];
    position: number;
    version: number;
    estimateId: string;
  };
  role: string;
  project: string;
  memberId?: string;
  memberName?: string;
  intervals: Slot[];
  leadMinutes: number;
  responsibilities: string;
  notes?: string;
  status: string;
  accepted?: string[];
  editing?: {
    quantity: number;
    name: string;
    unit: string;
    due: string;
    batch?: string;
    accepted: number;
    submitted: number;
    preview?: string;
  };
  previousId?: string;
  nextId?: string;
};
export type History = {
  at: string;
  actor: string;
  message: string;
  status: string;
  before?: Slot[];
};
export type Schedule = {
  items: Assignment[];
  members: {
    _id: string;
    name: string;
    active: boolean;
    roles: string[];
    skills?: string[];
    unavailable: { from: string; to: string }[];
  }[];
};
export function useProjects() {
  const { data } = useStudio();
  const title = (s: Shoot) =>
    data.clients.find((c) => c.id === s.clientId)?.name || s.name;
  return [
    ...data.bookings
      .filter((b) => b.events.length)
      .map((b) => ({
        id: b.id,
        title:
          title(b.events[0]) +
          ' · ' +
          (data.documents.find((d) => d.id === b.orderId)?.number ||
            b.events[0].name),
        events: b.events,
        kind: 'booking' as const,
        active: b.status === 'Confirmed',
      })),
    ...data.shoots.map((s) => ({
      id: s.id,
      title: s.name + ' · ' + dateLabel(s.date),
      events: [s],
      kind: 'shoot' as const,
      active: true,
    })),
  ];
}
export function slotLabel(s: Slot) {
  if (s.allDay) {
    const first = s.start.slice(0, 10);
    const last = s.end.slice(0, 10);
    return first === last
      ? dateLabel(first)
      : dateLabel(first) + ' – ' + dateLabel(last);
  }
  return (
    dateLabel(s.start.slice(0, 10)) +
    ' · ' +
    s.start.slice(11) +
    ' – ' +
    (s.start.slice(0, 10) === s.end.slice(0, 10)
      ? ''
      : dateLabel(s.end.slice(0, 10)) + ' · ') +
    s.end.slice(11)
  );
}
export function reportTime(s: Slot) {
  return (
    (s.start.slice(0, 10) === s.report.slice(0, 10)
      ? ''
      : dateLabel(s.report.slice(0, 10)) + ' · ') + s.report.slice(11)
  );
}
export const isClosed = (a: Assignment) =>
  ['Cancelled', 'Completed', 'Replaced'].includes(a.status);
export const current = (a: Assignment) =>
  !['Cancelled', 'Replaced'].includes(a.status);
export const covers = (a: Assignment, id: string) =>
  a.intervals.some((i) => i.eventId === id);
export function crewText(items: Assignment[], event: Shoot) {
  const assigned = items.filter((a) => current(a) && covers(a, event.id));
  return (
    [
      ...event.crew,
      ...assigned.map(
        (a) =>
          (a.memberName || 'Unassigned') +
          ' · ' +
          a.role +
          (a.status === 'Vacant' ? '' : ' (' + a.status + ')'),
      ),
    ].join(', ') || 'Staffing not planned'
  );
}
