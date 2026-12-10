import type { DeliverableSelection } from './model';

export const deliverableOptions = [
  'Highlight Film',
  'Full Video',
  'Short Video',
  'Reels',
  'Edited Photos',
  'Photo Album',
] as const;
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
