import type { DeliverableSelection } from './model';

export const deliverableOptions = [
  'Highlight Film',
  'Full Video',
  'Short Video',
  'Wedding Cinematic Film',
  'Raw Data',
  'Reels',
  'Edited Photos',
  'Photo Album',
] as const;
type StandardDeliverable = (typeof deliverableOptions)[number];

export function hasQuantity(kind: DeliverableSelection['kind']) {
  return kind !== 'Custom' && kind !== 'Edited Photos' && kind !== 'Raw Data';
}

export function newDeliverable(
  kind: StandardDeliverable,
  id: string,
): DeliverableSelection {
  return {
    id,
    kind,
    ...(hasQuantity(kind) && { quantity: '1' }),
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
  if (item.kind === 'Raw Data') return item.kind;
  if (item.kind === 'Custom')
    return item.name?.trim().replace(/^row data$/i, 'Raw Data') || '';
  if (item.kind === 'Edited Photos')
    return [item.photoCount?.trim(), item.kind].filter(Boolean).join(' ');
  const title = `${item.quantity?.trim() || '1'} ${item.kind}`;
  if (item.kind !== 'Photo Album')
    return [
      title,
      item.specificationsConfirmed && item.duration?.trim(),
      item.specificationsConfirmed && item.resolution,
      item.specificationsConfirmed && item.functionCoverage?.trim(),
    ]
      .filter(Boolean)
      .join(' · ');
  return [
    title,
    item.size?.trim(),
    item.pages?.trim() ? `${item.pages.trim()} pages` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function deliverableSummaries(items: DeliverableSelection[]): string[] {
  return items.map(deliverableSummary).filter(Boolean);
}

// Some older records only have summary lines. Recognize the former video
// format on import, leaving arbitrary descriptions and historical text alone.
export function legacyQuotationLine(line: string) {
  return line.replace(
    /^(\d+ (?:Highlight Film|Full Video|Short Video|Reels)) · (?:Based on event coverage|(?:(?:Approx\.|From|Up to) )?[\d.]+(?:\s*[-–]\s*[\d.]+)?(?:\s*(?:seconds?|minutes?|hours?|secs?|mins?|hrs?))?(?: each)?)$/i,
    '$1',
  );
}

// Only use on copies for new estimates and revisions. Old versions and
// issued documents retain the originally agreed duration.
export function quotationSelection(
  item: DeliverableSelection,
): DeliverableSelection {
  const selection = { ...item };
  if (!selection.specificationsConfirmed) delete selection.duration;
  return selection;
}

// Package IDs become estimate-owned IDs.
export function initialDeliverables(
  prior:
    | { deliverables: string[]; deliverableSelections?: DeliverableSelection[] }
    | undefined,
  packageItems: DeliverableSelection[] = [],
  newId: () => string = () => crypto.randomUUID(),
): DeliverableSelection[] {
  if (prior?.deliverableSelections)
    return prior.deliverableSelections.map(quotationSelection);
  if (prior)
    return prior.deliverables.map((name) => ({
      id: newId(),
      kind: 'Custom',
      name: legacyQuotationLine(name),
    }));
  return packageItems.map((item) => ({
    ...quotationSelection(item),
    id: newId(),
  }));
}
