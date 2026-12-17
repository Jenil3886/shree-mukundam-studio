import { studioRequest } from './api';
import { today, uid, type Client, type Shoot } from './model';

export const units = [
  'event',
  'day',
  'hour',
  'item',
  'page',
  'copy',
  'package',
] as const;
export const specKeys = [
  'duration',
  'resolution',
  'dimensions',
  'pages',
  'copies',
] as const;
export const topics = [
  'Booking and payment',
  'Cancellation and refunds',
  'Rescheduling',
  'Additional coverage',
  'Travel and accommodation',
  'Delivery commitments',
  'Client dependencies',
  'Revisions',
  'Raw-data handoff',
  'Data retention',
  'Copyright and publication consent',
  'Drone and venue permissions',
  'Client approvals',
  'Optional services and exclusions',
  'Custom',
] as const;
export const costKinds = [
  'Photographers',
  'Videographers',
  'Assistants',
  'Equipment and rentals',
  'Editing',
  'Albums and printing',
  'Travel and accommodation',
  'Other direct expenses',
] as const;
export type Ref = { id: string; revision: number };
type Named = { id: string; name: string };
export type Unit = (typeof units)[number];
export type Due = {
  anchor:
    | 'fixed'
    | 'event-start'
    | 'event-end'
    | 'delivery'
    | 'selections'
    | 'approval'
    | 'dependency'
    | 'acceptance'
    | 'booking';
  date?: string;
  sourceId?: string;
  days?: number;
};
export type Requirement = Named & {
  kind: 'equipment' | 'service';
  source: 'studio' | 'rental' | 'vendor' | 'client' | 'undecided';
  quantity: number;
  variant: string;
  specifications: string;
  master?: Ref;
};
export type Event = Omit<Shoot, 'crew' | 'clientId' | 'crewRequirements'> & {
  crewRequirements: NonNullable<Shoot['crewRequirements']>;
  requirements: Requirement[];
};
export type Specifications = {
  duration?: string;
  resolution?: string;
  dimensions?: string;
  pages?: number;
  copies?: number;
};
export type OutputFields = {
  unit: string;
  quantity: number;
  specifications: Specifications;
  deliveryMethod: string;
  dependencies: string;
  notes: string;
  deadline?: Due;
  galleryAccessDays?: number;
  retentionDays?: number;
};
export type Delivery = Named &
  OutputFields & { eventId?: string; master?: Ref };
export type Line = Named & {
  state: 'included' | 'extra' | 'optional';
  quantity: number;
  unit: Unit;
  unitPaise: number;
  eventId?: string;
  requirementId?: string;
  master?: Ref;
  variantId?: string;
  overrideReason?: string;
};
export type Milestone = Named & {
  mode: 'fixed' | 'percentage' | 'remaining';
  value: number;
  due: Due;
};
export type Clause = {
  id: string;
  topic: (typeof topics)[number];
  text: string;
};
export type Adjustment = { mode: 'fixed' | 'percentage'; value: number };
export type Scope = {
  events: Event[];
  deliverables: Delivery[];
  basePaise: number;
  lines: Line[];
  discount: Adjustment;
  tax: { treatment: 'inactive' | 'pending'; note: string };
  milestones: Milestone[];
  clauses: Clause[];
  package?: Ref;
  termsTemplate?: Ref;
  paymentTemplate?: Ref;
};
export type Estimate = Scope & { title: string; change: string };
export type CatalogMeta = {
  name: string;
  category: string;
  description: string;
  archived: boolean;
};
type Catalogs = {
  service: {
    unit: Unit;
    unitPaise: number;
    variants: (Named & {
      unit: Unit;
      unitPaise: number;
      specifications: string;
    })[];
  };
  equipment: { variants: (Named & { specifications: string })[] };
  deliverable: { fields: (typeof specKeys)[number][]; defaults: OutputFields };
  payment: { milestones: Milestone[] };
  terms: { clauses: Clause[] };
  package: { scope: Scope };
};
export type Kind = keyof Catalogs;
export type Catalog = {
  [K in Kind]: CatalogMeta & { kind: K } & Catalogs[K];
}[Kind];
export type CatalogEntry = Ref & { value: Catalog };
export type Cost = Named & {
  category: (typeof costKinds)[number];
  amountPaise: number | null;
};
export type Totals = {
  priced: { id: string; quotedPaise: number; payablePaise: number }[];
  amounts: { id: string; amountPaise: number }[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
};
export type Version = {
  quoteId: string;
  version: number;
  number?: string;
  savedAt: string;
  client: Client;
  estimate: Estimate;
  totals: Totals;
};
export type VersionRow = {
  version: number;
  savedAt: string;
  totalPaise: number;
};
export type Result = { id: string; version: number };
export const structuredRequest = <T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
) => studioRequest<T>('structured-estimates/' + path, body, signal);
export const emptyEvent = (): Event => ({
  id: uid(),
  name: '',
  date: today(),
  start: '',
  end: '',
  venue: '',
  coverage: ['Photography'],
  crewRequirements: [],
  requirements: [],
});
export const emptyScope = (): Scope => ({
  events: [],
  deliverables: [],
  basePaise: 0,
  lines: [],
  discount: { mode: 'fixed', value: 0 },
  tax: { treatment: 'inactive', note: '' },
  milestones: [],
  clauses: [],
});
export const emptyOutput = (): OutputFields => ({
  unit: 'item',
  quantity: 1,
  specifications: {},
  deliveryMethod: '',
  dependencies: '',
  notes: '',
});
export function proposedPayments(): Milestone[] {
  return [
    {
      id: uid(),
      name: 'Booking advance',
      mode: 'percentage',
      value: 5000,
      due: { anchor: 'booking' },
    },
    {
      id: uid(),
      name: 'First event day',
      mode: 'percentage',
      value: 3000,
      due: { anchor: 'event-start' },
    },
    {
      id: uid(),
      name: 'Final delivery',
      mode: 'percentage',
      value: 2000,
      due: { anchor: 'delivery' },
    },
  ];
}
export function copyScope(scope: Scope) {
  const mapping = new Map<string, string>();
  const copy = structuredClone(scope);
  for (const item of [
    ...copy.events.flatMap((e) => [e, ...e.requirements]),
    ...copy.deliverables,
    ...copy.lines,
    ...copy.milestones,
    ...copy.clauses,
  ]) {
    const next = uid();
    mapping.set(item.id, next);
    item.id = next;
  }
  for (const item of [...copy.deliverables, ...copy.lines]) {
    if (item.eventId) item.eventId = mapping.get(item.eventId);
  }
  for (const line of copy.lines) {
    if (line.requirementId)
      line.requirementId = mapping.get(line.requirementId);
  }
  for (const due of [
    ...copy.milestones.map((m) => m.due),
    ...copy.deliverables.map((d) => d.deadline),
  ]) {
    if (due?.sourceId) due.sourceId = mapping.get(due.sourceId);
  }
  return copy;
}
