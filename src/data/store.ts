import { createContext, useContext } from 'react';
import type { EstimateDraft } from './estimateDraft';
import type {
  Client,
  DeliverableSelection,
  Delivery,
  Payment,
  QuoteVersion,
  Settings,
  Shoot,
  StudioData,
} from './model';

type ClientInput = Omit<Client, 'id'>;
type EventInput = Omit<Shoot, 'id' | 'clientId' | 'crew' | 'crewRequirements'>;
export type Command =
  | { type: 'client.create'; client: ClientInput }
  | {
      type: 'lead.create';
      client?: ClientInput;
      clientId?: string;
      source: string;
      request: string;
      city?: string;
      followup: string;
    }
  | { type: 'lead.followup'; id: string; followup: string; note: string }
  | {
      type: 'quote.save';
      baseVersion?: number;
      id?: string;
      clientId?: string;
      leadId?: string;
      client: ClientInput;
      version: QuoteVersion;
    }
  | {
      type: 'quote.accept';
      id: string;
      version: number;
      clientAccepted?: true;
      recordOnly?: true;
      advancePayments?: string[];
      advanceException?: string;
    }
  | { type: 'quote.issue'; id: string; version: number; separateBookingConfirmation?: true }
  | {
      type: 'booking.change';
      id: string;
      reason: string;
      change:
        | { kind: 'cancel' }
        | {
            kind: 'schedule';
            endDate?: string;
            eventId: string;
            date: string;
            start: string;
            end: string;
            venue: string;
          }
        | { kind: 'coverage'; eventId: string; coverage: string[] };
    }
  | { type: 'booking.complete' | 'bill.issue'; id: string }
  | { type: 'shoot.create'; clientId: string; event: EventInput }
  | {
      type: 'shoot.reschedule';
      id: string;
      schedule: Pick<Shoot, 'date' | 'start' | 'end' | 'endDate' | 'venue'>;
    }
  | { type: 'shoot.crew'; id: string; crew: string[] }
  | ({ type: 'delivery.update'; bookingId: string } & Omit<Delivery, 'name'>)
  | ({ type: 'payment.record' } & Omit<Payment, 'id' | 'receiptId'>)
  | {
      type: 'expense.create';
      jobId?: string;
      reference?: string;
      bookingId: string;
      vendor: string;
      category: string;
      total: number;
      date: string;
    }
  | { type: 'expense.pay'; id: string; amount: number; date: string }
  | { type: 'settings.save'; settings: Settings };

export type CommandResult = { id?: string; clientId?: string };
export type WorkspaceRecords = { total?:number; revision: number; data: StudioData };
export type LegacyEstimateDraft = {
  selectedClientId?:string;
  client: Client;
  version: QuoteVersion;
  pricing: Record<'price' | 'extras' | 'discount', string>;
  selections: DeliverableSelection[];
};
export const StudioContext = createContext<{
  total?:number;
  data: StudioData;
  legacyEstimateDrafts: Map<string, LegacyEstimateDraft>;
  estimateDrafts: Map<string, EstimateDraft>;
  draftOwner?: string;
  verified: boolean;
  role: 'owner' | 'manager' | 'editor';
  saving: boolean;
  error: string;
  clearError: () => void;
  refresh: () => void;
  run: (command: Command) => Promise<CommandResult | undefined>;
} | null>(null);

export function useStudioFeedback() {
  return useContext(StudioContext);
}
export function useStudio() {
  const s = useStudioFeedback();
  if (!s) throw new Error('Studio data is unavailable');
  return s;
}
