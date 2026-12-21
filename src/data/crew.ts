import type { Assignment } from './work';
import type { Shoot } from './model';
export const crewRoles = {
  candidPhotographer: 'Candid Photographer',
  traditionalPhotographer: 'Traditional Photographer',
  cinematographer: 'Cinematographer',
  traditionalVideographer: 'Traditional Videographer',
  droneOperator: 'Drone Operator',
  photographyAssistant: 'Photography Assistant',
} as const;

export type CrewRequirement = {
  code: keyof typeof crewRoles | 'custom';
  label: string;
  quantity: number;
};

export const roleLabel = (value: string) => value.trim().replace(/\s+/gu, ' ');
export const roleKey = (value: string) =>
  roleLabel(value).normalize('NFKC').toLowerCase();
export const maxPositions = 250;
export const maxQuantity = 99;
export function crewTotal(events: { crewRequirements?: CrewRequirement[] }[]) {
  return events.reduce(
    (count, event) =>
      count +
      (event.crewRequirements ?? []).reduce(
        (sum, row) => sum + row.quantity,
        0,
      ),
    0,
  );
}

export function crewTextRows(rows: CrewRequirement[] = []) {
  return rows.map(
    (row) =>
      (roleLabel(row.label) || 'Custom crew role') + ' × ' + row.quantity,
  );
}

const presetKeys = new Set(Object.values(crewRoles).map(roleKey));
export function customError(rows: CrewRequirement[], row: CrewRequirement) {
  const name = roleLabel(row.label);
  if (!name || name.length > 64 || /[\r\n\u2028\u2029]/.test(row.label))
    return 'Enter a role name of 1 to 64 characters.';
  if (
    presetKeys.has(roleKey(name)) ||
    rows.some(
      (other) => other !== row && roleKey(other.label) === roleKey(name),
    )
  )
    return 'This role already exists. Adjust its quantity instead.';
  return '';
}

export const serviceForRole: Partial<Record<CrewRequirement['code'], string>> =
  {
    candidPhotographer: 'Photography',
    traditionalPhotographer: 'Photography',
    cinematographer: 'Video',
    traditionalVideographer: 'Video',
    droneOperator: 'Drone',
  };

export function missingCoverage(coverage: string[], rows: CrewRequirement[]) {
  const staffed = new Set<string>();
  for (const row of rows) {
    const service = serviceForRole[row.code];
    if (service) staffed.add(service);
  }
  return coverage.filter(
    (kind) =>
      ['Photography', 'Video', 'Drone'].includes(kind) && !staffed.has(kind),
  );
}

// Only generated positions and their successors count toward the accepted estimate.
// Manual extras and whole-booking assignments remain in the live roster.
export function staffing(events: Shoot[], items: Assignment[]) {
  const active = items.filter(
    (a) =>
      a.crewSource &&
      a.scope.kind === 'booking' &&
      !['Replaced', 'Cancelled'].includes(a.status),
  );
  const rows = events.map((event) => {
    const current = active.filter((a) => a.scope.eventId === event.id);
    const required = crewTotal([event]);
    const assigned = current.filter((a) => a.memberId).length;
    const vacant = current.filter((a) => a.status === 'Vacant').length;
    return { event, required, assigned, vacant };
  });
  return {
    rows,
    required: crewTotal(events),
    assigned: rows.reduce((n, r) => n + r.assigned, 0),
    vacant: rows.reduce((n, r) => n + r.vacant, 0),
  };
}
