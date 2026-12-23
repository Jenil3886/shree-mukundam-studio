import { EstimateNavigation } from '../components/EstimateNavigation';
import { quotationStateLabels } from '../data/structuredEstimate';
import { ClientPicker, useSalesList } from '../data/sales';
import { SearchBox } from '../components/FilterBar';
import { Tabs } from '../components/controls/Fields';
import { Button, Input, Textarea } from '../components/controls/Fields';
import { DatePicker, Option, Select } from '../components/controls';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Action,
  Chip,
  Dialog,
  DialogActions,
  Field,
  Heading,
  Panel,
  Rows,
} from '../components/ui';
import { useStudio } from '../data/store';
import { dateLabel, today, studioBrand, money } from '../data/model';

export function Enquiries() {
  const { data, run, refresh } = useStudio();
  const navigate = useNavigate();
  const { query, setQuery, filter, setFilter, pager, update } =
    useSalesList('All Enquiries');
  const [params] = useSearchParams();
  const target = params.get('lead');
  const [linkedClient, setLinkedClient] = useState('');
  const [dialog, setDialog] = useState(false);
  const [followupId, setFollowupId] = useState<string>();
  const followup = data.leads.find((lead) => lead.id === followupId);
  const leads = data.leads;
  return (
    <>
      <Heading
        title="Enquiries & Follow-ups"
        eyebrow="Lead Tracking"
        actions={
          <>
            <Button className="btn" onClick={refresh}>
              Refresh enquiries
            </Button>
            <Button
              className="btn primary"
              onClick={() => {
                setLinkedClient('');
                setDialog(true);
              }}
            >
              + Log Manual Enquiry
            </Button>
          </>
        }
      />
      <Panel>
        <div className="enquiry-tools">
          <SearchBox
            label="Search enquiries"
            placeholder="Client, phone, or shoot"
            value={query}
            onChange={setQuery}
          />
          <Tabs
            values={[
              'All Enquiries',
              'Website',
              'WhatsApp',
              'Phone',
              'Walk-in',
            ]}
            value={target ? '' : filter}
            onChange={setFilter}
            label="Enquiry source"
          />
        </div>
        <div className="my-2 flex flex-wrap gap-2">
          <Select
            aria-label="Enquiry status"
            value={params.get('status') ?? ''}
            onValueChange={(status) => update({ status })}
          >
            <Option value="">All statuses</Option>
            {['New', 'Follow-up Due', 'Quoted', 'Converted'].map((x) => (
              <Option key={x} value={x}>
                {x}
              </Option>
            ))}
          </Select>
          <Field label="Follow-up date">
            <Input
              type="date"
              value={params.get('followup') ?? ''}
              onChange={(e) => update({ followup: e.target.value })}
            />
          </Field>
        </div>
        <Rows
          head={[
            'Client & Source',
            'Requested Shoot',
            'Next Follow-up',
            'Status',
            'Action',
          ]}
          filtered={
            params.has('status') ||
            params.has('followup') ||
            !!target ||
            !!query.trim() ||
            filter !== 'All Enquiries'
          }
          emptyLabel="No enquiries yet."
          rows={leads.map((lead) => {
            const c = data.clients.find((c) => c.id === lead.clientId);
            const q = data.quotes.find((q) => q.id === lead.estimateId);
            return [
              <Link to={'/clients/' + lead.clientId}>
                {c?.name}
                <small className="quiet block">
                  {lead.source} · {c?.phone}
                </small>
              </Link>,
              lead.request,
              <div className="grid gap-1">
                <span
                  className={
                    !q?.bookingId && lead.followup && lead.followup < today()
                      ? 'enquiry-followup-overdue'
                      : undefined
                  }
                >
                  {dateLabel(lead.followup)}
                </span>
                {lead.followupNote && (
                  <small className="quiet">{lead.followupNote}</small>
                )}
                {!q?.bookingId && (
                  <Button
                    type="button"
                    className="justify-self-start text-xs text-accent underline"
                    onClick={() => setFollowupId(lead.id)}
                  >
                    Update Follow-up
                  </Button>
                )}
              </div>,
              <Chip>
                {q?.bookingId
                  ? 'Converted'
                  : q
                    ? 'Quoted'
                    : lead.followup && lead.followup <= today()
                      ? 'Follow-up Due'
                      : 'New'}
              </Chip>,
              <div className="actions">
                <Action
                  to={
                    q?.bookingId
                      ? '/bookings/' + q.bookingId
                      : q
                        ? '/estimates/' + q.id
                        : '/estimates/new?client=' +
                          lead.clientId +
                          '&lead=' +
                          lead.id
                  }
                >
                  {q?.bookingId
                    ? 'Open Booking'
                    : q
                      ? 'View Estimate'
                      : 'Create Estimate'}
                </Action>
                {q?.bookingId && (
                  <Action to={'/estimates/' + q.id}>View Estimate</Action>
                )}
              </div>,
            ];
          })}
        />
        {pager}
      </Panel>
      {followup && (
        <Dialog
          title="Update Follow-up"
          onClose={() => setFollowupId(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const result = await run({
                type: 'lead.followup',
                id: followup.id,
                followup: String(values.get('date')),
                note: String(values.get('note')),
              });
              if (!result) return;
              setFollowupId(undefined);
            }}
          >
            <Field label="Next follow-up date">
              <DatePicker
                name="date"

                defaultValue={followup.followup}
                required
              />
            </Field>
            <Field label="Follow-up note">
              <Textarea name="note" defaultValue={followup.followupNote} />
            </Field>
            <DialogActions>
              <Button className="btn primary">Save Follow-up</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {dialog && (
        <Dialog
          size="default"
          title="Log Manual Enquiry"
          onClose={() => setDialog(false)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(
                e.currentTarget,
                (e.nativeEvent as SubmitEvent).submitter,
              );
              const clientId = String(f.get('clientId') || '') || undefined;
              const result = await run({
                type: 'lead.create',
                clientId,
                client: clientId
                  ? undefined
                  : {
                      name: String(f.get('name')),
                      phone: String(f.get('phone')),
                      couple: '',
                      address: String(f.get('city')),
                    },
                source: String(f.get('source')),
                request: String(f.get('request')),
                city: String(f.get('city') ?? ''),
                followup: String(f.get('date')),
              });
              if (!result) return;
              setDialog(false);
              if (f.get('convert'))
                navigate(
                  '/estimates/new?client=' +
                    result.clientId +
                    '&lead=' +
                    result.id,
                );
            }}
          >
            <Field label="Existing client">
              <ClientPicker
                name="clientId"
                label="Existing client"
                value={linkedClient}
                empty="Create new client"
                onChange={(item) => setLinkedClient(item?.id || '')}
              />
            </Field>
            {!linkedClient && (
              <Field label="Client name">
                <Input name="name" required />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              {!linkedClient && (
                <>
                  <Field label="Mobile number">
                    <Input type="tel" name="phone" required />
                  </Field>
                  <Field label="City">
                    <Input name="city" />
                  </Field>
                </>
              )}
              <Field label="Enquiry source">
                <Select name="source">
                  <Option>WhatsApp</Option>
                  <Option>Phone</Option>
                  <Option>Walk-in</Option>
                </Select>
              </Field>
              <Field label="Next follow-up date">
                <DatePicker name="date" required />
              </Field>
            </div>
            <Field label="Requested shoot">
              <Textarea name="request" required />
            </Field>
            <DialogActions>
              <Button className="btn" type="submit">
                Save Enquiry
              </Button>
              <Button className="btn primary" name="convert" value="yes">
                Save &amp; Create Estimate
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function Bookings() {
  const { data } = useStudio();
  const { query, setQuery, pager } = useSalesList('');
  const bookings = data.bookingRows ?? [];
  return (
    <>
      <Heading
        title="Bookings"
        eyebrow={studioBrand.name + ' · Bookings'}
        actions={
          <Action to="/estimates/new" primary>
            New Estimate
          </Action>
        }
      />
      <Panel>
        <SearchBox
          label="Search records"
          placeholder="Client, event or document number"
          value={query}
          onChange={setQuery}
        />
        {(bookings.length > 0 || query) && (
          <Rows
            head={[
              'Client & Document',
              'Next Event Date',
              'Status',
              'Amount / Balance Due',
            ]}
            filtered={!!query.trim()}
            emptyLabel="No bookings yet."
            rows={bookings.map((b) => [
              <Link
                className="font-semibold hover:underline"
                to={'/bookings/' + b.id}
              >
                {b.name}
                <small className="quiet block">{b.number}</small>
              </Link>,
              dateLabel(b.date ?? ''),
              <Chip>{b.status}</Chip>,
              money(b.duePaise / 100) + ' due',
            ])}
          />
        )}
        {pager}
        {!bookings.length && !query && (
          <div className="py-6 text-center">
            <h2>No bookings yet</h2>
            <p className="quiet mb-4">
              Prepare an estimate for an upcoming shoot.
            </p>
            <Action to="/estimates">Open Estimates</Action>
          </div>
        )}
      </Panel>
    </>
  );
}

export function Estimates() {
  const { data, role } = useStudio();
  const { query, setQuery, filter, setFilter, pager } =
    useSalesList('All Estimates');
  const rows = (data.estimateRows ?? []).map((x) => [
    <Link
      className="font-semibold hover:underline"
      to={'/estimates/' + (x.structured ? 'structured/' : '') + x.id}
    >
      {x.number}
    </Link>,
    x.name,
    dateLabel(x.date),
    money(x.totalPaise / 100),
    x.bookingId ? (
      <Link className="text-accent" to={'/bookings/' + x.bookingId}>
        Open booking
      </Link>
    ) : (
      <Chip>
        {x.structured ? (quotationStateLabels[x.status] ?? 'Draft') : x.status}
      </Chip>
    ),
  ]);
  return (
    <>
      <Heading
        title="Estimates"
        actions={
          <div className="flex flex-wrap gap-2">
            <Action to="/estimates/new" primary>
              New Estimate
            </Action>
            {data.structuredEnabled && (
              <Action to="/estimates/structured/new">
                New Client Proposal
              </Action>
            )}
          </div>
        }
      />
      {(role === 'owner' || role === 'manager') && <EstimateNavigation />}
      <Panel>
        <SearchBox
          label="Search estimates"
          placeholder="Client or estimate number"
          value={query}
          onChange={setQuery}
        />
        <Tabs
          values={['All Estimates', 'Drafts', 'Accepted']}
          value={filter}
          onChange={setFilter}
          label="Estimate status"
        />
        <Rows
          head={['Estimate', 'Client', 'Date', 'Amount', 'Status']}
          filtered={!!query.trim() || filter !== 'All Estimates'}
          emptyLabel="No estimates yet."
          rows={rows}
        />
        {pager}
      </Panel>
    </>
  );
}
