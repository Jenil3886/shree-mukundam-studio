import { studioRequest } from './api';
import { apiUrl, postJson, requestJson, sessionCheckEvent } from './request';
import type { Event, Photo, Scope } from './structuredEstimate';

export type SampleScope = Omit<Scope, 'events' | 'package'> & {
  events: Omit<Event, 'date' | 'endDate' | 'start' | 'end' | 'venue'>[];
};
export type PackageData = {
  name: string;
  categoryId: string;
  description: string;
  clientNotes?: string;
  confirmedDeliveryIds?: string[];
  inheritTax?: boolean;
  customPayment?: boolean;
  duration: string;
  coverageDays: number;
  exclusions: string;
  order: number;
  visibility: 'public' | 'link' | 'private';
  showPrice: boolean;
  whatsapp: string;
  cover?: Photo;
  scope: SampleScope;
};
export type PackageCategory = {
  id: string;
  name: string;
  order: number;
  link: string;
};
export type PackageRow = {
  id: string;
  name: string;
  version: number;
  revision: number;
  categoryId: string;
  current?: number;
  totalPaise?: number;
  onWebsite: boolean;
};
export type PackageLibrary = {
  categories: PackageCategory[];
  suggestedCategories: string[];
  whatsapp: string;
  pdf: boolean;
  conversionEnabled: boolean;
  packages: PackageRow[];
  matchingIds?: string[];
  more: boolean;
};
export type PackageDetails = {
  id: string;
  revision: number;
  version: number;
  latest: number;
  websiteVersion?: number;
  current?: number;
  archived: boolean;
  data: PackageData;
  totalPaise: number;
  clientDescription: string;
  usesStudioTax: boolean;
  costPaise?: number | null;
  estimatedProfitPaise?: number | null;
  quotationReview?: string[];
  excludedServices?: { id: string; name: string; status: string }[];
  editableDeliverables?: PackageData['scope']['deliverables'];
  inheritedTimelines?: string[];
  heldDeliverableIds?: string[];
  confirmedServiceIds?: string[];
  sensitiveDeliverableIds?: string[];
  pendingDeliveryIds?: string[];
  publication: {
    blockers: {
      message: string;
      target: 'package' | 'defaults' | 'policies' | 'runtime';
      kind?:
        | 'contact'
        | 'tax'
        | 'package-tax'
        | 'service'
        | 'timeline'
        | 'timelines'
        | 'crew'
        | 'coverage'
        | 'price-line';
      label?: string;
      outputId?: string;
      eventId?: string;
      section?: 'details' | 'deliverables' | 'pricing';
    }[];
    publicCatalogueEnabled: boolean;
  };
  history: {
    version: number;
    savedAt: string;
    publishedAt?: string;
    withdrawn?: boolean;
    link?: string;
  }[];
};
const root = '/workspace/packages';
export const sampleRequest = <T>(path = '', signal?: AbortSignal) =>
  studioRequest<T>('packages' + path, undefined, signal);
export const sampleWrite = <T>(path: string, body: object) =>
  requestJson<T>(root + path, postJson(body), {
    checkSession: true,
    timeout: 85_000,
  });
export const samplePdf = (id: string, version: number) =>
  apiUrl(root + '/' + id + '/' + version + '/pdf');
export const categoryPdf = (id: string) =>
  apiUrl('/packages/category/' + id + '/pdf');

export async function previewPackageDraft(
  body: { id?: string; data: PackageData },
  signal: AbortSignal,
) {
  const response = await fetch(apiUrl(root + '/preview'), {
    ...postJson(body),
    credentials: 'include',
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  });
  if (response.status === 401)
    window.dispatchEvent(new Event(sessionCheckEvent));
  if (
    !response.ok ||
    !response.headers.get('Content-Type')?.startsWith('application/pdf')
  ) {
    const error = await response.json().catch(() => undefined);
    throw new Error(
      error?.message || 'Could not generate a quotation preview. Try again.',
    );
  }
  return response.blob();
}
