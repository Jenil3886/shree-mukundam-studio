import type { DeliverableSelection } from './model';

export const deliverableOptions = [
  'Highlight Film',
  'Full Video',
  'Short Video',
  'Reels',
  'Edited Photos',
  'Photo Album',
] as const;
type StandardDeliverable = (typeof deliverableOptions)[number];

const guidance: Partial<
  Record<StandardDeliverable, { label: string; minimum: string }>
> = {
  'Highlight Film': {
    label: 'Duration (e.g. 3–5 minutes)',
    minimum: '3 minutes',
  },
  Reels: {
    label: 'Duration per reel (e.g. 30–60 seconds)',
    minimum: '30 seconds',
  },
};

export function durationLabel(kind: StandardDeliverable) {
  return guidance[kind]?.label ?? 'Duration (include units)';
}

export function hasQuantity(kind: DeliverableSelection['kind']) {
  return kind !== 'Custom' && kind !== 'Edited Photos';
}

export function newDeliverable(
  kind: StandardDeliverable,
  id: string,
): DeliverableSelection {
  const duration = guidance[kind]?.minimum;
  return {
    id,
    kind,
    ...(hasQuantity(kind) && { quantity: '1' }),
    ...(duration && { duration }),
  };
}

export function normalizeDeliverableQuantities(
  items: DeliverableSelection[],
): DeliverableSelection[] {
  return items.map((item) =>
    hasQuantity(item.kind) && !item.quantity?.trim()
      ? { ...item, quantity: '1' }
      : item,
  );
}

export function deliverableSummary(item: DeliverableSelection): string {
  if (item.kind === 'Custom') return item.name?.trim() || '';
  if (item.kind === 'Edited Photos')
    return [item.photoCount?.trim(), item.kind].filter(Boolean).join(' ');
  const title = `${item.quantity?.trim() || '1'} ${item.kind}`;
  return [
    title,
    item.kind === 'Photo Album'
      ? item.size?.trim()
      : item.duration?.trim()
        ? `${item.duration.trim()}${item.kind === 'Reels' ? ' each' : ''}`
        : '',
    item.kind === 'Photo Album' && item.pages?.trim()
      ? `${item.pages.trim()} pages`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
export function deliverableSummaries(items: DeliverableSelection[]): string[] {
  return items.map(deliverableSummary).filter(Boolean);
}

// Legacy wording stays verbatim; package IDs become estimate-owned IDs.
export function initialDeliverables(
  prior:
    | { deliverables: string[]; deliverableSelections?: DeliverableSelection[] }
    | undefined,
  packageItems: DeliverableSelection[] = [],
  newId: () => string = () => crypto.randomUUID(),
): DeliverableSelection[] {
  if (prior?.deliverableSelections)
    return structuredClone(prior.deliverableSelections);
  if (prior)
    return prior.deliverables.map((name) => ({
      id: newId(),
      kind: 'Custom',
      name,
    }));
  return packageItems.map((item) => ({ ...item, id: newId() }));
}
