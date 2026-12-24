import type { DefaultPaymentTerm } from './model';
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
export type Unit = string;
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
export type Photo = { alt: string; jpeg: string };
export type Proposal = {
  sections: { heading: string; text: string; enabled: boolean }[];
  photos: Photo[];
  portfolio: boolean;
  optionalServices: boolean;
  contacts: boolean;
  instagram?: string;
  youtube?: string;
  maps?: string;
};
export const presets = [
  'Studio default',
  'Wedding',
  'Pre-Wedding',
  'Engagement',
  'Portrait',
  'Custom',
] as const;
export const emptyProposal = (): Proposal => ({
  sections: [],
  photos: [],
  portfolio: false,
  optionalServices: true,
  contacts: true,
});
export type OutputFields = {
  category?: string;
  description?: string;
  editingStyle?: string;
  aspectRatio?: string;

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
  OutputFields & {
    timelineOverride?: boolean;
    deliveryOverride?: boolean;
    coverageMode?: 'all' | 'combined' | 'selected';
    eventIds?: string[];
    eventId?: string;
    master?: Ref;
  };
export type Line = Named & {
  description?: string;
  duration?: string;
  details?: string;
  onRequest?: boolean;
  photo?: Photo;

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
  showDeliveryTimelines?: boolean;
  deliveryNotes?: string;
  proposal?: Proposal;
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
  availability?: 'available' | 'coming-soon' | 'disabled';
  name: string;
  category: string;
  description: string;
  archived: boolean;
};
type Catalogs = {
  proposal: {
    approvedStandard?: boolean;
    paymentTerms?: DefaultPaymentTerm[];
    proposal: Proposal;
    preset: (typeof presets)[number];
  };
  service: {
    clientDescription?: string;
    includeByDefault?: boolean;
    hideRateUnit?: boolean;
    displayOrder?: number;
    onRequest?: boolean;
    duration?: string;
    details?: string;
    photo?: Photo;
    unit: Unit;
    unitPaise: number;
    variants: (Named & {
      duration?: string;
      onRequest?: boolean;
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
export type CatalogEntry = Ref & {
  value: Catalog;
  capabilityApproved?: boolean;
  timelineApproved?: boolean;
  privacyApproved?: boolean;
};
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
  sourcePackage?: { id: string; version: number };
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
) => {
  if (body && new Blob([JSON.stringify(body)]).size > 512 * 1024)
    return Promise.reject<T>(
      new Error(
        'This record exceeds 512 KB. Remove some photographs or use smaller images before saving.',
      ),
    );
  return studioRequest<T>('structured-estimates/' + path, body, signal);
};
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
export function defaultMilestones(
  terms: DefaultPaymentTerm[] = [],
): Milestone[] {
  return terms.map(({ name, value, paymentTrigger }) => ({
    id: uid(),
    name,
    mode: 'percentage',
    value,
    due: { anchor: paymentTrigger },
  }));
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
  for (const d of copy.deliverables)
    if (d.eventIds) d.eventIds = d.eventIds.map((id) => mapping.get(id) ?? id);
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

type Service = Extract<Catalog, { kind: 'service' }>;
export function serviceLine(
  service: Service,
  variant?: Service['variants'][number],
) {
  const source = variant ?? service;
  return {
    name: variant ? service.name + ' · ' + variant.name : service.name,
    variantId: variant?.id,
    unit: source.unit,
    unitPaise: source.unitPaise,
    onRequest: source.onRequest,
    description: service.clientDescription,
    details: variant?.specifications || service.details,
    duration: variant?.duration || service.duration,
    photo: service.photo,
  };
}
export const starters = [
  ...[
    'Cinematic wedding teaser',
    'All-function cinematic highlight',
    'Full-function edited video',
    'Instagram reel',
    'Same-day cinematic highlight',
  ].map((name) => ({ name, category: 'Film', unit: 'film' })),
  ...[
    'Professionally edited photographs',
    'Couple and family photo editing',
    'All-function photo colour correction',
  ].map((name) => ({ name, category: 'Photography', unit: 'photo' })),
  ...['Online photo gallery', 'AI face-search photo gallery'].map((name) => ({
    name,
    category: 'Gallery',
    unit: 'gallery',
  })),
  { name: 'Customised USB box', category: 'Physical media', unit: 'box' },
  { name: 'Wedding album', category: 'Album', unit: 'album' },
  {
    name: 'Raw photo and video delivery',
    category: 'Raw media',
    unit: 'collection',
  },
];
export function suggestedFields(
  category?: string,
): (typeof specKeys)[number][] {
  switch (category) {
    case 'Film':
      return ['duration', 'resolution'];
    case 'Album':
      return ['dimensions', 'pages', 'copies'];
    case 'Physical media':
      return ['dimensions', 'copies'];
    case 'Gallery':
    case 'Raw media':
    case 'Photography':
      return [];
    default:
      return [...specKeys];
  }
}

export const galleryService = 'AI Face Recognition Photo Gallery';
export const isGalleryService = (name: string) =>
  /(?:face|facial)[\s-]*recognition|biometric/i.test(name);
export function availableService(entry: CatalogEntry) {
  return (
    !entry.value.archived &&
    (!entry.value.availability || entry.value.availability === 'available') &&
    (!isGalleryService(entry.value.name) || entry.privacyApproved)
  );
}
export function catalogueDeadline(entry?: CatalogEntry) {
  if (entry?.value.kind !== 'deliverable') return undefined;
  const deadline = entry.value.defaults.deadline;
  return entry.timelineApproved ? deadline : undefined;
}

export const quotationStateLabels: Record<string, string> = {
  pending: 'Issuance pending',
  issued: 'Issued',
  accepted: 'Accepted',
  'revision-requested': 'Revision requested',
  expired: 'Expired',
  declined: 'Declined',
  superseded: 'Superseded',
  revoked: 'Revoked',
  unavailable: 'Archived PDF unavailable',
  'issuance-pending': 'Issue requested',
  'pdf-ready': 'Authoritative PDF ready',
  'access-revoked': 'Client access revoked',
  'link-created': 'Link generated or rotated',
  sent: 'Marked sent',
  viewed: 'Viewed by client',
};
