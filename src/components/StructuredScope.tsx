import {
  availableService,
  catalogueDeadline,
} from '../data/structuredEstimate';
import {
  replacePaymentConfirmation,
  useConfirmation,
  type Confirmation,
} from '../data/confirmation';
import type { DefaultPaymentTerm } from '../data/model';
import { Combobox, Option } from './controls';
import { ProposalFields } from './ProposalFields';
import { useMemo, useState } from 'react';
import { Button, Input, Textarea } from './controls/Fields';
import { EventCrew } from './EventCrew';
import { Field } from './ui';
import { money, uid } from '../data/model';
import {
  emptyEvent,
  emptyOutput,
  emptyProposal,
  serviceLine,
  defaultMilestones,
  specKeys,
  starters,
  suggestedFields,
  topics,
  units,
  type CatalogEntry,
  type Clause,
  type Delivery,
  type Due,
  type Event,
  type Kind,
  type Line,
  type Milestone,
  type Ref,
  type Requirement,
  type Scope,
  type Totals,
} from '../data/structuredEstimate';

export function Text({
  label,
  value,
  change,
  required,
  multiline = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  required?: boolean;
  multiline?: boolean;
}) {
  return (
    <Field label={label}>
      {multiline ? (
        <Textarea
          value={value}
          required={required}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <Input
          value={value}
          required={required}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </Field>
  );
}
export function Choice<T extends string>({
  label,
  value,
  change,
  choices,
}: {
  label: string;
  value: T;
  change: (value: T) => void;
  choices: readonly T[] | readonly (readonly [T, string])[];
}) {
  return (
    <Field label={label}>
      <select
        className="input"
        value={value}
        onChange={(e) => change(e.target.value as T)}
      >
        {choices.map((item) => {
          const [key, text] = typeof item === 'string' ? [item, item] : item;
          return (
            <option key={key} value={key}>
              {text}
            </option>
          );
        })}
      </select>
    </Field>
  );
}
export function Num({
  label,
  value,
  change,
  scale = 1,
  min = 0,
  max,
  optional = false,
}: {
  label: string;
  value: number | undefined;
  change: (value: number | undefined) => void;
  scale?: number;
  min?: number;
  max?: number;
  optional?: boolean;
}) {
  const [draft, setDraft] = useState<{ text: string; value?: number }>();
  const text =
    draft && draft.value === value
      ? draft.text
      : value === undefined
        ? ''
        : String(value / scale);
  return (
    <Field label={label}>
      <Input
        type="number"
        min={min}
        max={max}
        step={1 / scale}
        value={text}
        required={!optional}
        onChange={(event) => {
          const { value: input, validity, valueAsNumber } = event.currentTarget;
          if (!validity.valid) {
            setDraft({ text: input, value });
            return;
          }
          const amount =
            input === '' ? undefined : Math.round(valueAsNumber * scale);
          setDraft({ text: input, value: amount });
          change(amount);
        }}
      />
    </Field>
  );
}
export function Paise({
  label,
  value,
  change,
  optional = false,
}: {
  label: string;
  value: number;
  change: (value: number) => void;
  optional?: boolean;
}) {
  return (
    <Num
      label={label + ' (₹)'}
      value={optional && value === 0 ? undefined : value}
      optional={optional}
      change={(n) => change(n ?? 0)}
      scale={100}
      max={100_000_000}
    />
  );
}
export function DateField({
  label,
  value,
  change,
  time = false,
  required = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  time?: boolean;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <Input
        type={time ? 'time' : 'date'}
        required={required}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </Field>
  );
}
export function SmallButton({
  children,
  action,
}: {
  children: string;
  action: () => void;
}) {
  return (
    <Button type="button" className="btn" onClick={action}>
      {children}
    </Button>
  );
}
export function MoneyText({ paise }: { paise: number }) {
  return <>{money(paise / 100)}</>;
}
export function Section({
  title,
  children,
  expanded = false,
}: {
  title: string;
  children: React.ReactNode;
  expanded?: boolean;
}) {
  return (
    <details className="structured-section" open={expanded || undefined}>
      <summary>{title}</summary>
      <div className="stack">{children}</div>
    </details>
  );
}

export function changeRow<T extends { id: string }>(
  items: T[],
  id: string,
  patch: Partial<T>,
) {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}
export function dropRow<T extends { id: string }>(items: T[], id: string) {
  return items.filter((item) => item.id !== id);
}
export const reference = ({ id, revision }: CatalogEntry): Ref => ({
  id,
  revision,
});
export function CatalogPicker({
  label,
  catalog,
  kind,
  choose,
}: {
  label: string;
  catalog: CatalogEntry[];
  kind: Kind;
  choose: (item: CatalogEntry) => void;
}) {
  const options = useMemo(
    () =>
      catalog.filter(
        (item) => item.value.kind === kind && availableService(item),
      ),
    [catalog, kind],
  );
  if (!options.length) return null;
  return (
    <Field label={label}>
      <Combobox
        value=""
        onValueChange={(id) => {
          const entry = options.find((x) => x.id === id);
          if (entry) choose(entry);
        }}
      >
        <Option value="">Choose…</Option>
        {options.map((e) => (
          <Option key={e.id} value={e.id}>
            {e.value.name}
            {e.capabilityApproved ? ' · Approved' : ''}
          </Option>
        ))}
      </Combobox>
    </Field>
  );
}

const dueLabels: Record<Due['anchor'], string> = {
  fixed: 'Fixed date',
  'event-start': 'Event starts',
  'event-end': 'Event ends',
  delivery: 'Delivery',
  selections: 'Client selections received',
  approval: 'Client approval',
  dependency: 'Named dependency fulfilled',
  acceptance: 'Quotation acceptance',
  booking: 'Booking confirmation',
};
export function dueText(
  due: Due | undefined,
  events: Event[],
  outputs: Delivery[],
) {
  if (!due) return 'Deadline to be agreed';
  if (due.anchor === 'fixed') return due.date || 'Date to be agreed';
  const scope = [...events, ...outputs].find(
    (item) => item.id === due.sourceId,
  )?.name;
  const defaultScope =
    due.anchor === 'event-start'
      ? 'First scheduled event'
      : due.anchor === 'event-end'
        ? 'Last scheduled event'
        : '';
  const offset = due.days
    ? Math.abs(due.days) + ' days ' + (due.days < 0 ? 'before' : 'after')
    : '';
  return [offset, dueLabels[due.anchor], scope || defaultScope]
    .filter(Boolean)
    .join(' · ');
}
function DueFields({
  due,
  change,
  events,
  outputs,
  deliverable = false,
  friendly = false,
}: {
  due?: Due;
  change: (due?: Due) => void;
  events: Event[];
  outputs: Delivery[];
  deliverable?: boolean;
  friendly?: boolean;
}) {
  const anchor = due?.anchor ?? '';
  const anchors = (Object.keys(dueLabels) as Due['anchor'][]).filter(
    (key) => !deliverable || key !== 'delivery',
  );
  const sources = anchor === 'delivery' ? outputs : events;
  return (
    <div className="structured-grid">
      <Choice
        label={friendly ? 'Delivery timing' : 'Deadline trigger'}
        value={anchor}
        choices={[
          ...(deliverable ? [['', 'To be agreed'] as const] : []),
          ...anchors.map((key) => [key, dueLabels[key]] as const),
        ]}
        change={(key) => change(key ? { anchor: key } : undefined)}
      />
      {anchor === 'fixed' && (
        <DateField
          label="Due date"
          value={due?.date ?? ''}
          required
          change={(date) => change({ anchor, date })}
        />
      )}
      {due && anchor !== 'fixed' && (
        <>
          {['event-start', 'event-end', 'delivery'].includes(anchor) && (
            <Choice
              label={friendly ? 'Which event?' : 'Trigger scope'}
              value={due.sourceId ?? ''}
              choices={[
                [
                  '',
                  anchor === 'event-start'
                    ? 'First scheduled event'
                    : anchor === 'event-end'
                      ? 'Last scheduled event'
                      : 'Final booking delivery',
                ],
                ...sources.map(
                  (item) => [item.id, item.name || 'Unnamed event'] as const,
                ),
              ]}
              change={(key) => change({ ...due, sourceId: key || undefined })}
            />
          )}
          <Num
            label={
              friendly ? 'Days after (negative for before)' : 'Offset days'
            }
            value={due.days}
            min={-365}
            max={365}
            optional
            change={(days) => change({ ...due, days })}
          />
        </>
      )}
    </div>
  );
}

function Requirements({
  items,
  change,
  catalog,
}: {
  items: Requirement[];
  change: (value: Requirement[]) => void;
  catalog: CatalogEntry[];
}) {
  function add(kind: Requirement['kind'], item?: CatalogEntry) {
    change([
      ...items,
      {
        id: uid(),
        name: item?.value.name ?? '',
        kind,
        quantity: 1,
        variant: '',
        specifications: '',
        source: 'undecided',
        master: item && reference(item),
      },
    ]);
  }
  return (
    <Section title="Equipment and event services">
      {items.map((item, index) => {
        const set = (patch: Partial<Requirement>) =>
          change(changeRow(items, item.id, patch));
        const master = catalog.find(
          (entry) =>
            entry.id === item.master?.id &&
            entry.revision === item.master?.revision,
        )?.value;
        const variants = master && 'variants' in master ? master.variants : [];
        return (
          <fieldset className="structured-row" key={item.id}>
            <legend>
              {item.kind === 'equipment' ? 'Equipment' : 'Service'} {index + 1}
            </legend>
            <div className="structured-grid">
              <Text
                label="Requirement name"
                value={item.name}
                required
                change={(name) => set({ name })}
              />
              {variants.length > 0 && (
                <Choice
                  label="Catalogue variant"
                  value={
                    variants.find((v) => v.name === item.variant)?.id ?? ''
                  }
                  choices={[
                    ['', 'Custom or unspecified'],
                    ...variants.map((v) => [v.id, v.name] as const),
                  ]}
                  change={(key) => {
                    const v = variants.find((entry) => entry.id === key);
                    set({
                      variant: v?.name ?? '',
                      ...(v && { specifications: v.specifications }),
                    });
                  }}
                />
              )}
              <Text
                label="Variant"
                value={item.variant}
                change={(variant) => set({ variant })}
              />
              <Num
                label="Requirement quantity"
                value={item.quantity}
                min={1}
                max={10000}
                change={(n) => set({ quantity: n ?? 0 })}
              />
              <Choice
                label="Fulfilment source"
                value={item.source}
                choices={['undecided', 'studio', 'rental', 'vendor', 'client']}
                change={(source) => set({ source })}
              />
              <Text
                label="Equipment or service specifications"
                value={item.specifications}
                change={(specifications) => set({ specifications })}
              />
            </div>
            <SmallButton action={() => change(dropRow(items, item.id))}>
              Remove requirement
            </SmallButton>
          </fieldset>
        );
      })}
      <div className="structured-grid">
        <CatalogPicker
          label="Add catalogue equipment"
          catalog={catalog}
          kind="equipment"
          choose={(item) => add('equipment', item)}
        />
        <CatalogPicker
          label="Add catalogue service"
          catalog={catalog}
          kind="service"
          choose={(item) => add('service', item)}
        />
      </div>
      <div className="structured-actions">
        <SmallButton action={() => add('equipment')}>
          Add custom equipment
        </SmallButton>
        <SmallButton action={() => add('service')}>
          Add custom event service
        </SmallButton>
      </div>
    </Section>
  );
}

export function EventsFields({
  scope,
  set,
  catalog,
  sample = false,
  summarize = false,
  initialEvent,
  openFirst = false,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  sample?: boolean;
  summarize?: boolean;
  initialEvent?: string;
  openFirst?: boolean;
}) {
  const items = scope.events;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      sample || summarize
        ? items
            .filter(
              (item, index) =>
                !(openFirst && index === 0) &&
                item.id !== initialEvent &&
                item.name.trim() &&
                (sample || item.date) &&
                item.coverage.length,
            )
            .map((item) => [item.id, true])
        : [],
    ),
  );
  return (
    <Section
      title={sample ? 'Events and photography team' : 'Events and coverage'}
      expanded
    >
      {items.map((item, index) => {
        const edit = (patch: Partial<Event>) =>
          set({ events: changeRow(items, item.id, patch) });
        const canCollapse = !!(
          item.name.trim() &&
          (sample || item.date) &&
          item.coverage.length
        );
        const duplicate = () => {
          const copy = {
            ...emptyEvent(),
            name: item.name,
            venue: item.venue,
            coverage: [...item.coverage],
            crewRequirements: structuredClone(item.crewRequirements),
            requirements: item.requirements.map((row) => ({
              ...row,
              id: uid(),
            })),
          };
          set({
            events: [
              ...items.slice(0, index + 1),
              copy,
              ...items.slice(index + 1),
            ],
          });
          if (canCollapse)
            setCollapsed((current) => ({ ...current, [item.id]: true }));
        };
        if (canCollapse && collapsed[item.id])
          return (
            <div
              className="structured-row flex flex-wrap items-center justify-between gap-2"
              key={item.id}
            >
              <div>
                <strong>{item.name}</strong>
                <p className="text-muted">
                  {item.date && item.date + ' · '}
                  {item.coverage.join(', ')} ·{' '}
                  {item.crewRequirements.reduce(
                    (total, row) => total + row.quantity,
                    0,
                  )}{' '}
                  crew slots
                </p>
              </div>
              <div className="structured-actions">
                <SmallButton
                  action={() =>
                    setCollapsed((current) => ({
                      ...current,
                      [item.id]: false,
                    }))
                  }
                >
                  Edit event
                </SmallButton>
                <SmallButton action={duplicate}>Duplicate event</SmallButton>
              </div>
            </div>
          );
        return (
          <fieldset className="structured-row" key={item.id}>
            <legend>Event {index + 1}</legend>
            <div className="structured-actions">
              <SmallButton action={duplicate}>Duplicate event</SmallButton>
              {canCollapse && (
                <SmallButton
                  action={() =>
                    setCollapsed((current) => ({ ...current, [item.id]: true }))
                  }
                >
                  Collapse event
                </SmallButton>
              )}
            </div>
            <div className="structured-grid">
              <Text
                label="Event name"
                value={item.name}
                required
                change={(name) => edit({ name })}
              />
              {!sample && (
                <>
                  <DateField
                    label="Event date"
                    value={item.date}
                    required
                    change={(date) => edit({ date })}
                  />
                  <DateField
                    label="End date"
                    value={item.endDate ?? ''}
                    change={(endDate) =>
                      edit({ endDate: endDate || undefined })
                    }
                  />
                  <Text
                    label="Venue"
                    value={item.venue}
                    change={(venue) => edit({ venue })}
                  />
                  <DateField
                    label="Start time"
                    value={item.start}
                    time
                    change={(start) => edit({ start })}
                  />
                  <DateField
                    label="End time"
                    value={item.end}
                    time
                    change={(end) => edit({ end })}
                  />
                </>
              )}
            </div>
            <div
              className="structured-actions"
              aria-label="Coverage"
              role="group"
            >
              {(sample
                ? ['Photography', 'Video']
                : ['Photography', 'Video', 'Drone']
              ).map((coverage) => (
                <label key={coverage}>
                  <input
                    type="checkbox"
                    checked={item.coverage.includes(coverage)}
                    onChange={(e) =>
                      edit({
                        coverage: e.target.checked
                          ? [...item.coverage, coverage]
                          : item.coverage.filter((entry) => entry !== coverage),
                      })
                    }
                  />{' '}
                  {coverage}
                </label>
              ))}
            </div>
            {sample ? (
              <EventCrew
                index={index}
                event={{ ...item, clientId: '', crew: [] }}
                submitted={false}
                compact
                packageCoverage
                onChange={(crewRequirements) => edit({ crewRequirements })}
              />
            ) : (
              <Section title="Crew requirements">
                <EventCrew
                  index={index}
                  event={{ ...item, clientId: '', crew: [] }}
                  submitted={false}
                  onChange={(crewRequirements) => edit({ crewRequirements })}
                />
              </Section>
            )}
            {sample ? (
              <Section
                title="Additional coverage and equipment"
                expanded={item.id === initialEvent}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={item.coverage.includes('Drone')}
                    onChange={(event) =>
                      edit({
                        coverage: event.target.checked
                          ? [...item.coverage, 'Drone']
                          : item.coverage.filter((value) => value !== 'Drone'),
                      })
                    }
                  />{' '}
                  Drone
                </label>
                <Requirements
                  items={item.requirements}
                  catalog={catalog}
                  change={(requirements) => edit({ requirements })}
                />
              </Section>
            ) : (
              <Requirements
                items={item.requirements}
                catalog={catalog}
                change={(requirements) => edit({ requirements })}
              />
            )}
            <SmallButton
              action={() =>
                set({
                  events: dropRow(items, item.id),
                  deliverables: scope.deliverables.map((entry) => ({
                    ...entry,
                    ...(entry.eventIds && {
                      eventIds: entry.eventIds.filter((id) => id !== item.id),
                    }),
                    ...(entry.eventId === item.id && { eventId: undefined }),
                    ...(entry.deadline?.sourceId === item.id && {
                      deadline: { ...entry.deadline, sourceId: undefined },
                    }),
                  })),
                  lines: scope.lines.map((entry) => ({
                    ...entry,
                    ...(entry.eventId === item.id && { eventId: undefined }),
                    ...(item.requirements.some(
                      (r) => r.id === entry.requirementId,
                    ) && { requirementId: undefined }),
                  })),
                  milestones: scope.milestones.map((entry) =>
                    entry.due.sourceId === item.id
                      ? { ...entry, due: { ...entry.due, sourceId: undefined } }
                      : entry,
                  ),
                })
              }
            >
              Remove event
            </SmallButton>
          </fieldset>
        );
      })}
      <SmallButton
        action={() =>
          set({
            events: [
              ...items,
              sample
                ? {
                    ...emptyEvent(),
                    name: 'Day ' + String(items.length + 1).padStart(2, '0'),
                    date: '',
                  }
                : emptyEvent(),
            ],
          })
        }
      >
        Add event
      </SmallButton>
    </Section>
  );
}

function EventChoice({
  value,
  change,
  events,
}: {
  value?: string;
  change: (id?: string) => void;
  events: Event[];
}) {
  return (
    <Choice
      label="Event scope"
      value={value ?? ''}
      choices={[
        ['', 'Complete booking'],
        ...events.map((e) => [e.id, e.name || 'Unnamed event'] as const),
      ]}
      change={(id) => change(id || undefined)}
    />
  );
}

export function StarterPicker({
  choose,
}: {
  choose: (s: (typeof starters)[number]) => void;
}) {
  return (
    <Field label="Start from a deliverable type">
      <Combobox
        value=""
        onValueChange={(v) => {
          const match = starters.find((s) => s.name === v);
          if (match) choose(match);
        }}
      >
        <Option value="">Choose…</Option>
        {starters.map((s) => (
          <Option key={s.name} value={s.name}>
            {s.name}
          </Option>
        ))}
      </Combobox>
    </Field>
  );
}
export function OutputFieldsEditor({
  item,
  edit,
  fields,
  compact = false,
}: {
  item: Delivery | ReturnType<typeof emptyOutput>;
  edit: (patch: Partial<Delivery>) => void;
  fields: readonly (typeof specKeys)[number][];
  compact?: boolean;
}) {
  const deliverySettings = (
    <>
      <Num
        label="Studio retention days after delivery"
        value={item.retentionDays}
        min={1}
        max={3650}
        optional
        change={(retentionDays) => edit({ retentionDays })}
      />
      <Text
        label="Client dependencies"
        value={item.dependencies}
        change={(dependencies) => edit({ dependencies })}
      />
      <Text
        label="Private deliverable notes"
        value={item.notes}
        change={(notes) => edit({ notes })}
      />
    </>
  );
  return (
    <>
      <div className="structured-grid">
        <Num
          label="Deliverable quantity"
          value={item.quantity}
          min={1}
          max={10000}
          change={(n) => edit({ quantity: n ?? 0 })}
        />
        <Text
          label="Deliverable unit"
          value={item.unit}
          required
          change={(unit) => edit({ unit })}
        />
        <Text
          label="Delivery method"
          value={item.deliveryMethod}
          change={(deliveryMethod) => edit({ deliveryMethod })}
        />
        <Text
          label="Client-facing description"
          multiline
          value={item.description ?? ''}
          change={(description) => edit({ description })}
        />
        {(item.category === 'Photography' ||
          fields.includes('resolution') ||
          fields.includes('duration') ||
          item.editingStyle) && (
          <Text
            label="Editing style"
            value={item.editingStyle ?? ''}
            change={(editingStyle) => edit({ editingStyle })}
          />
        )}
        {(fields.includes('duration') || item.aspectRatio) && (
          <Text
            label="Aspect ratio"
            value={item.aspectRatio ?? ''}
            change={(aspectRatio) => edit({ aspectRatio })}
          />
        )}
        {fields.map((key) =>
          key === 'pages' || key === 'copies' ? (
            <Num
              key={key}
              label={key === 'pages' ? 'Album pages' : 'Number of copies'}
              value={item.specifications[key]}
              min={1}
              max={10000}
              optional
              change={(value) =>
                edit({
                  specifications: { ...item.specifications, [key]: value },
                })
              }
            />
          ) : key === 'resolution' ? (
            <Field key={key} label="Resolution">
              <input
                className="input"
                list="video-resolutions"
                placeholder="Not applicable"
                value={item.specifications.resolution ?? ''}
                onChange={(e) =>
                  edit({
                    specifications: {
                      ...item.specifications,
                      resolution: e.target.value || undefined,
                    },
                  })
                }
              />
            </Field>
          ) : (
            <Text
              key={key}
              label={key[0].toUpperCase() + key.slice(1)}
              value={item.specifications[key] ?? ''}
              change={(value) =>
                edit({
                  specifications: {
                    ...item.specifications,
                    [key]: value || undefined,
                  },
                })
              }
            />
          ),
        )}
        {(item.galleryAccessDays !== undefined ||
          !['Album', 'Physical media', 'Raw media', 'Film'].includes(
            item.category ?? '',
          )) && (
          <Num
            label="Gallery access days after delivery"
            value={item.galleryAccessDays}
            min={1}
            max={3650}
            optional
            change={(galleryAccessDays) => edit({ galleryAccessDays })}
          />
        )}
      </div>
      {compact ? (
        <Section title="Delivery details and private notes">
          {deliverySettings}
        </Section>
      ) : (
        deliverySettings
      )}
    </>
  );
}
function inferredDeliverableCategory(item: Delivery) {
  const example = [item.category, item.name, item.unit]
    .filter(Boolean)
    .join(' ');
  if (/\braw\b|handoff/i.test(example)) return 'Raw media';
  if (/galler(?:y|ies)/i.test(example)) return 'Gallery';
  if (/album|photobook/i.test(example)) return 'Album';
  if (/film|video|reel|cinematic/i.test(example)) return 'Film';
  if (/usb|physical media/i.test(example)) return 'Physical media';
  if (/photo|portrait/i.test(example)) return 'Photography';
  return item.category;
}

export function QuotationDelivery({
  scope,
  set,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
}) {
  const media = scope.deliverables.filter(
    (item) =>
      /video|film|reel|photograph|photos?|highlight|teaser/i.test(
        [item.name, item.unit, item.category].join(' '),
      ) && !/raw|gallery|album|print|social|instagram post/i.test(item.name),
  );
  const defaultNote =
    media.length &&
    media.every((item) => item.deliveryMethod === 'Client-provided hard drive')
      ? 'All final photographs and videos included in the selected package will be delivered on a hard drive provided by the client. The client is responsible for providing a compatible hard drive with sufficient storage capacity.'
      : '';
  return (
    <div className="stack">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={!!scope.showDeliveryTimelines}
          onChange={(event) =>
            set({ showDeliveryTimelines: event.target.checked })
          }
        />{' '}
        Show delivery timelines in quotation
      </label>
      {scope.showDeliveryTimelines && (
        <p className="text-sm text-muted">
          Confirm these delivery commitments before sharing.
        </p>
      )}
      <Field label="Delivery notes for clients (optional)">
        <Textarea
          className="quotation-delivery-notes"
          value={scope.deliveryNotes ?? defaultNote}
          maxLength={4000}
          onChange={(event) => set({ deliveryNotes: event.target.value })}
        />
      </Field>
    </div>
  );
}

export function DeliverableFields({
  scope,
  set,
  catalog,
  compact = false,
  heldIds,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  compact?: boolean;
  heldIds?: string[];
}) {
  const [originalRows] = useState(
    () => new Set(scope.deliverables.map(({ id }) => id)),
  );
  function add(entry?: CatalogEntry) {
    const master =
      entry?.value.kind === 'deliverable' ? entry.value : undefined;
    set({
      deliverables: [
        ...scope.deliverables,
        {
          ...(master?.defaults ?? emptyOutput()),
          deadline: catalogueDeadline(entry),
          category: master?.category,
          description: master?.defaults.description,
          id: uid(),
          name: master?.name ?? '',
          master: entry && reference(entry),
        },
      ],
    });
  }
  return (
    <Section
      title={compact ? 'Deliverables' : 'Structured deliverables'}
      expanded={compact}
    >
      <QuotationDelivery scope={scope} set={set} />
      <datalist id="video-resolutions">
        <option value="4K UHD" />
        <option value="Full HD" />
      </datalist>
      {scope.deliverables.map((item, index) => {
        const edit = (patch: Partial<Delivery>) =>
          set({ deliverables: changeRow(scope.deliverables, item.id, patch) });
        const master = catalog.find(
          (record) =>
            record.id === item.master?.id &&
            record.revision === item.master?.revision,
        )?.value;
        const category =
          compact && master?.kind !== 'deliverable'
            ? inferredDeliverableCategory(item)
            : item.category;
        const suggested = suggestedFields(category);
        const fields = (
          <fieldset className="structured-row" key={item.id}>
            <legend>Deliverable {index + 1}</legend>
            <div className="structured-grid">
              <Text
                label="Deliverable name"
                value={item.name}
                required
                change={(name) => edit({ name })}
              />
              <Text
                label="Deliverable category"
                value={item.category ?? ''}
                change={(category) => edit({ category })}
              />
              <Choice
                label="Function coverage"
                value={item.coverageMode ?? (item.eventId ? 'selected' : '')}
                choices={
                  [
                    ['', 'Not specified'],
                    ['all', 'All booked functions'],
                    ['selected', 'Selected functions'],
                    ['combined', 'Combined coverage'],
                  ] as const
                }
                change={(mode) =>
                  edit({
                    coverageMode: mode || undefined,
                    eventId: undefined,
                    eventIds: undefined,
                  })
                }
              />
              {(item.coverageMode === 'selected' || item.eventId) && (
                <fieldset>
                  <legend>Functions</legend>
                  {scope.events.map((e) => {
                    const ids =
                      item.eventIds ?? (item.eventId ? [item.eventId] : []);
                    return (
                      <label className="block py-1" key={e.id}>
                        <input
                          type="checkbox"
                          checked={ids.includes(e.id)}
                          onChange={(ev) =>
                            edit({
                              eventId: undefined,
                              coverageMode: 'selected',
                              eventIds: ev.target.checked
                                ? [...ids, e.id]
                                : ids.filter((id) => id !== e.id),
                            })
                          }
                        />{' '}
                        {e.name} · {e.date}
                      </label>
                    );
                  })}
                </fieldset>
              )}
            </div>
            <OutputFieldsEditor
              item={category === item.category ? item : { ...item, category }}
              edit={edit}
              compact={compact}
              fields={
                master?.kind === 'deliverable'
                  ? master.fields
                  : compact
                    ? suggested
                    : suggested.concat(
                        specKeys.filter(
                          (key) =>
                            item.specifications[key] !== undefined &&
                            !suggested.includes(key),
                        ),
                      )
              }
            />
            <Section title="Advanced settings · Delivery timeline">
              <DueFields
                due={item.deadline}
                events={scope.events}
                outputs={[]}
                deliverable
                friendly={compact}
                change={(deadline) =>
                  edit({ deadline, timelineOverride: true })
                }
              />
            </Section>
            <SmallButton
              action={() =>
                set({
                  deliverables: dropRow(scope.deliverables, item.id),
                  milestones: scope.milestones.map((entry) =>
                    entry.due.sourceId === item.id
                      ? { ...entry, due: { ...entry.due, sourceId: undefined } }
                      : entry,
                  ),
                })
              }
            >
              Remove deliverable
            </SmallButton>
          </fieldset>
        );
        return compact ? (
          <details
            className="package-deliverable"
            key={item.id}
            open={!originalRows.has(item.id) || undefined}
          >
            <summary>
              {item.name || 'New deliverable'}
              {item.name && ' · ' + item.quantity + ' ' + item.unit}
              {scope.showDeliveryTimelines && (
                <span className="structured-output-timing">
                  {dueText(item.deadline, scope.events, [])}
                </span>
              )}
              {heldIds?.includes(item.id) && (
                <span className="status-chip status-alert ml-2">
                  Review required
                </span>
              )}
            </summary>
            {fields}
          </details>
        ) : (
          fields
        );
      })}
      <CatalogPicker
        label="Add deliverable definition"
        catalog={catalog}
        kind="deliverable"
        choose={add}
      />
      <StarterPicker
        choose={(starter) =>
          set({
            deliverables: [
              ...scope.deliverables,
              { ...emptyOutput(), ...starter, id: uid() },
            ],
          })
        }
      />
      <SmallButton action={() => add()}>Add custom deliverable</SmallButton>
    </Section>
  );
}

const priceStates = [
  ['included', 'Included in package'],
  ['extra', 'Selected extra'],
  ['optional', 'Optional upgrade'],
] as const;
export function PriceFields({
  scope,
  set,
  catalog,
  owner,
  sample = false,
  inheritTax = false,
  expanded = false,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  owner: boolean;
  sample?: boolean;
  inheritTax?: boolean;
  expanded?: boolean;
}) {
  function add(entry?: CatalogEntry) {
    const service = entry?.value.kind === 'service' ? entry.value : undefined;
    set({
      lines: [
        ...scope.lines,
        {
          id: uid(),
          name: service?.name ?? '',
          state: service ? 'optional' : 'extra',
          quantity: 1,
          unit: service?.unit ?? 'item',
          unitPaise: service?.unitPaise ?? 0,
          ...(service && serviceLine(service)),
          master: entry && reference(entry),
        },
      ],
    });
  }
  const requirements = scope.events.flatMap((event) =>
    event.requirements.map((r) => [r.id, event.name + ' · ' + r.name] as const),
  );
  return (
    <Section
      title={sample ? 'Price adjustments' : 'Pricing and add-ons'}
      expanded={!sample || expanded}
    >
      {!sample && (
        <Paise
          label="Base package"
          value={scope.basePaise}
          change={(basePaise) => set({ basePaise })}
        />
      )}
      {scope.lines.map((line, index) => {
        const edit = (patch: Partial<Line>) =>
          set({ lines: changeRow(scope.lines, line.id, patch) });
        const master = catalog.find(
          (entry) =>
            entry.id === line.master?.id &&
            entry.revision === line.master?.revision,
        )?.value;
        const service = master?.kind === 'service' ? master : undefined;
        return (
          <fieldset className="structured-row" key={line.id}>
            <legend>Price line {index + 1}</legend>
            <details open={line.state !== 'optional'}>
              <summary>
                {line.name || 'New service'} ·{' '}
                {line.state === 'optional'
                  ? 'Optional · excluded from total'
                  : line.state}
              </summary>
              <div className="structured-grid">
                <Text
                  label="Price line name"
                  value={line.name}
                  required
                  change={(name) => edit({ name })}
                />
                <Choice
                  label="Charge treatment"
                  value={line.state}
                  choices={line.onRequest ? [priceStates[2]] : priceStates}
                  change={(state) => edit({ state })}
                />
                <Num
                  label="Billable quantity"
                  value={line.quantity}
                  min={1}
                  max={10000}
                  change={(quantity) => edit({ quantity: quantity ?? 0 })}
                />
                {!!service?.variants.length && (
                  <Choice
                    label="Service variant"
                    value={line.variantId ?? ''}
                    choices={[
                      ['', 'Base service'],
                      ...service.variants.map(
                        (entry) => [entry.id, entry.name] as const,
                      ),
                    ]}
                    change={(key) => {
                      const selected = service.variants.find(
                        (entry) => entry.id === key,
                      );
                      edit({
                        ...serviceLine(service, selected),
                        state:
                          selected?.onRequest ||
                          (!selected && service.onRequest)
                            ? 'optional'
                            : line.state,
                        overrideReason: undefined,
                      });
                    }}
                  />
                )}
                {line.onRequest ? (
                  <p>Price on request</p>
                ) : !line.master || owner ? (
                  <>
                    <Choice
                      label="Billing unit"
                      value={line.unit}
                      choices={[...new Set([...units, line.unit])]}
                      change={(unit) => edit({ unit })}
                    />
                    <Paise
                      label="Unit price"
                      value={line.unitPaise}
                      change={(unitPaise) => edit({ unitPaise })}
                    />
                  </>
                ) : (
                  <p>
                    {money(line.unitPaise / 100)} / {line.unit}
                  </p>
                )}
                {!!line.master && owner && !line.onRequest && (
                  <Text
                    label="Override reason"
                    value={line.overrideReason ?? ''}
                    change={(overrideReason) =>
                      edit({ overrideReason: overrideReason || undefined })
                    }
                  />
                )}
                <Text
                  label="Client-facing service description"
                  value={line.description ?? ''}
                  change={(description) => edit({ description })}
                />
                <Text
                  label="Specifications"
                  value={line.details ?? ''}
                  change={(details) => edit({ details })}
                />
                <Text
                  label="Service duration"
                  value={line.duration ?? ''}
                  change={(duration) => edit({ duration })}
                />
                <EventChoice
                  value={line.eventId}
                  change={(eventId) => edit({ eventId })}
                  events={scope.events}
                />
                {requirements.length > 0 && (
                  <Choice
                    label="Linked requirement"
                    value={line.requirementId ?? ''}
                    choices={[['', 'None'], ...requirements]}
                    change={(id) => edit({ requirementId: id || undefined })}
                  />
                )}
              </div>
              <SmallButton
                action={() => set({ lines: dropRow(scope.lines, line.id) })}
              >
                Remove price line
              </SmallButton>
            </details>
          </fieldset>
        );
      })}
      <CatalogPicker
        label="Add catalogue price line"
        catalog={catalog}
        kind="service"
        choose={add}
      />
      <SmallButton action={() => add()}>Add custom price line</SmallButton>
      <div className="structured-grid">
        <Choice
          label="Discount basis"
          value={scope.discount.mode}
          choices={['fixed', 'percentage']}
          change={(mode) => set({ discount: { mode, value: 0 } })}
        />
        {!sample &&
          (scope.discount.mode === 'fixed' ? (
            <Paise
              label="Fixed discount"
              value={scope.discount.value}
              change={(value) => set({ discount: { mode: 'fixed', value } })}
            />
          ) : (
            <Num
              label="Discount (%)"
              value={scope.discount.value}
              scale={100}
              max={100}
              change={(value) =>
                set({ discount: { mode: 'percentage', value: value ?? 0 } })
              }
            />
          ))}
        {!inheritTax && (
          <Choice
            label="Tax treatment"
            value={scope.tax.treatment}
            choices={[
              ['inactive', 'Inactive'],
              ['pending', 'Pending approval'],
            ]}
            change={(treatment) => set({ tax: { ...scope.tax, treatment } })}
          />
        )}
        {!inheritTax && (sample || scope.tax.treatment === 'pending') && (
          <Text
            label={
              scope.tax.treatment === 'pending'
                ? 'Tax review note'
                : 'Tax wording (optional)'
            }
            value={scope.tax.note}
            change={(note) => set({ tax: { ...scope.tax, note } })}
          />
        )}
      </div>
    </Section>
  );
}
export function MilestoneFields({
  items,
  change,
  events = [],
  outputs = [],
}: {
  items: Milestone[];
  change: (items: Milestone[]) => void;
  events?: Event[];
  outputs?: Delivery[];
}) {
  return (
    <>
      {items.map((item, index) => {
        const set = (patch: Partial<Milestone>) =>
          change(changeRow(items, item.id, patch));
        return (
          <fieldset className="structured-row" key={item.id}>
            <legend>Milestone {index + 1}</legend>
            <div className="structured-grid">
              <Text
                label="Milestone name"
                value={item.name}
                required
                change={(name) => set({ name })}
              />
              <Choice
                label="Calculation basis"
                value={item.mode}
                choices={[
                  ['fixed', 'Fixed amount'],
                  ['percentage', 'Percentage of final payable total'],
                  ['remaining', 'Remaining balance'],
                ]}
                change={(mode) => set({ mode, value: 0 })}
              />
              {item.mode === 'fixed' && (
                <Paise
                  label="Milestone amount"
                  value={item.value}
                  change={(value) => set({ value })}
                />
              )}
              {item.mode === 'percentage' && (
                <Num
                  label="Milestone (%)"
                  value={item.value}
                  scale={100}
                  max={100}
                  change={(value) => set({ value: value ?? 0 })}
                />
              )}
            </div>
            <DueFields
              due={item.due}
              events={events}
              outputs={outputs}
              change={(due) => due && set({ due })}
            />
            <SmallButton action={() => change(dropRow(items, item.id))}>
              Remove milestone
            </SmallButton>
          </fieldset>
        );
      })}
      <SmallButton
        action={() =>
          change([
            ...items,
            {
              id: uid(),
              name: '',
              mode: 'remaining',
              value: 0,
              due: { anchor: 'booking' },
            },
          ])
        }
      >
        Add payment milestone
      </SmallButton>
    </>
  );
}

export function ClauseFields({
  items,
  change,
}: {
  items: Clause[];
  change: (items: Clause[]) => void;
}) {
  function move(index: number, by: number) {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    change(next);
  }
  return (
    <>
      {items.map((item, index) => (
        <fieldset className="structured-row" key={item.id}>
          <legend>Clause {index + 1}</legend>
          <Choice
            label="Policy topic"
            value={item.topic}
            choices={topics}
            change={(topic) => change(changeRow(items, item.id, { topic }))}
          />
          <Text
            label="Clause wording"
            value={item.text}
            required
            multiline
            change={(text) => change(changeRow(items, item.id, { text }))}
          />
          <div className="structured-actions">
            {index > 0 && (
              <SmallButton action={() => move(index, -1)}>
                Move clause up
              </SmallButton>
            )}
            {index < items.length - 1 && (
              <SmallButton action={() => move(index, 1)}>
                Move clause down
              </SmallButton>
            )}
            <SmallButton action={() => change(dropRow(items, item.id))}>
              Remove clause
            </SmallButton>
          </div>
        </fieldset>
      ))}
      <SmallButton
        action={() =>
          change([
            ...items,
            { id: uid(), topic: 'Booking and payment', text: '' },
          ])
        }
      >
        Add policy clause
      </SmallButton>
    </>
  );
}

export function ScopeFields({
  scope,
  set,
  catalog,
  owner,
  approvedPaymentTerms,
  sample,
  inheritTax,
  customPayment,
  authoring = false,
  expandPricing = false,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  owner: boolean;
  sample?: boolean;
  inheritTax?: boolean;
  customPayment?: boolean;
  authoring?: boolean;
  expandPricing?: boolean;
  approvedPaymentTerms?: DefaultPaymentTerm[];
}) {
  const confirm = useConfirmation();
  function apply(
    hasEdits: boolean,
    options: Confirmation,
    replace: () => void,
  ) {
    if (hasEdits) confirm({ ...options, onConfirm: replace });
    else replace();
  }

  return (
    <>
      {!sample && (
        <>
          <div id={authoring ? 'structured-coverage' : undefined}>
            <EventsFields summarize={authoring} {...{ scope, set, catalog }} />
          </div>
          <div id={authoring ? 'structured-outputs' : undefined}>
            <DeliverableFields
              compact={authoring}
              {...{ scope, set, catalog }}
            />
          </div>
        </>
      )}
      <div id={authoring ? 'structured-pricing' : undefined}>
        <PriceFields
          expanded={expandPricing}
          {...{ scope, set, catalog, owner, sample, inheritTax }}
        />
      </div>
      <Section title="Additional proposal content">
        <CatalogPicker
          label="Apply proposal preset"
          kind="proposal"
          catalog={catalog.filter(
            (e) =>
              e.value.kind === 'proposal' &&
              e.value.preset !== 'Studio default',
          )}
          choose={({ value }) => {
            if (value.kind !== 'proposal') return;
            apply(
              Boolean(scope.proposal),
              {
                title: 'Replace proposal content?',
                description:
                  'The selected preset will replace the additional text and portfolio selection in this draft.',
                confirmLabel: 'Apply preset',
                icon: 'estimate',
              },
              () => set({ proposal: structuredClone(value.proposal) }),
            );
          }}
        />
        <ProposalFields
          value={scope.proposal ?? emptyProposal()}
          owner={owner}
          change={(proposal) => set({ proposal })}
        />
      </Section>
      {(!sample || customPayment) && (
        <Section
          title={sample ? 'Custom payment schedule' : 'Payment schedule'}
        >
          {!!approvedPaymentTerms?.length && (
            <SmallButton
              action={() =>
                apply(
                  Boolean(scope.milestones.length),
                  replacePaymentConfirmation,
                  () =>
                    set({
                      paymentTemplate: undefined,
                      milestones: defaultMilestones(approvedPaymentTerms),
                    }),
                )
              }
            >
              Use approved studio schedule
            </SmallButton>
          )}
          <CatalogPicker
            label="Apply payment template"
            catalog={catalog}
            kind="payment"
            choose={(entry) => {
              const { value } = entry;
              if (value.kind !== 'payment') return;
              apply(
                Boolean(scope.milestones.length),
                replacePaymentConfirmation,
                () =>
                  set({
                    paymentTemplate: reference(entry),
                    milestones: value.milestones.map((row) => ({
                      ...row,
                      id: uid(),
                    })),
                  }),
              );
            }}
          />
          <MilestoneFields
            items={scope.milestones}
            events={scope.events}
            outputs={scope.deliverables}
            change={(milestones) => set({ milestones })}
          />
        </Section>
      )}
      <Section title="Event-specific terms">
        <p className="text-sm text-muted">
          {sample
            ? 'Studio terms are added automatically. Use this section for package-specific terms.'
            : 'Standard terms are appended automatically. Add any extra conditions for this estimate here.'}
        </p>
        <CatalogPicker
          label="Apply terms template"
          catalog={catalog}
          kind="terms"
          choose={(entry) => {
            const { value } = entry;
            if (value.kind !== 'terms') return;
            apply(
              Boolean(scope.clauses.length),
              {
                title: 'Replace policy clauses?',
                description:
                  'The selected template will replace the current policy clauses in this draft.',
                confirmLabel: 'Apply terms',
                icon: 'estimate',
              },
              () =>
                set({
                  termsTemplate: reference(entry),
                  clauses: value.clauses.map((row) => ({ ...row, id: uid() })),
                }),
            );
          }}
        />
        <ClauseFields
          items={scope.clauses}
          change={(clauses) => set({ clauses })}
        />
      </Section>
    </>
  );
}

export function CommercialSummary({
  scope,
  totals,
}: {
  scope: Scope;
  totals?: Totals;
}) {
  return (
    <div className="stack">
      <p>
        Base package{' '}
        <strong>
          <MoneyText paise={scope.basePaise} />
        </strong>
      </p>
      {!!scope.lines.length && (
        <ul className="structured-list">
          {scope.lines.map((line) => (
            <li key={line.id}>
              {line.name || 'Unnamed price line'} · {line.quantity} ×{' '}
              {line.onRequest ? (
                'Price on request'
              ) : (
                <>
                  <MoneyText paise={line.unitPaise} /> per {line.unit}
                </>
              )}
              {' · '}
              {priceStates.find(([key]) => key === line.state)?.[1]}
              {totals && !line.onRequest && (
                <>
                  {' '}
                  ·{' '}
                  <MoneyText
                    paise={
                      totals.priced.find((entry) => entry.id === line.id)
                        ?.quotedPaise ?? 0
                    }
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {totals && (
        <dl className="structured-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>
              <MoneyText paise={totals.subtotalPaise} />
            </dd>
          </div>
          <div>
            <dt>Discount</dt>
            <dd>
              <MoneyText paise={totals.discountPaise} />
            </dd>
          </div>
          <div>
            <dt>Tax · {scope.tax.treatment}</dt>
            <dd>
              <MoneyText paise={totals.taxPaise} />
            </dd>
          </div>
          <div>
            <dt>Final payable</dt>
            <dd>
              <strong>
                <MoneyText paise={totals.totalPaise} />
              </strong>
            </dd>
          </div>
        </dl>
      )}
      {!!scope.milestones.length && (
        <ul className="structured-list">
          {scope.milestones.map((item) => (
            <li key={item.id}>
              {item.name || 'Unnamed milestone'} ·{' '}
              {item.mode === 'percentage'
                ? item.value / 100 + '% of total'
                : item.mode === 'fixed'
                  ? 'Fixed amount'
                  : 'Remaining balance'}
              {totals && (
                <>
                  {' '}
                  ·{' '}
                  <MoneyText
                    paise={
                      totals.amounts.find((row) => row.id === item.id)
                        ?.amountPaise ?? 0
                    }
                  />
                </>
              )}
              {' · '}
              {dueText(item.due, scope.events, scope.deliverables)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
