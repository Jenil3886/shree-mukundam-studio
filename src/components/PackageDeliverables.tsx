import {
  availableService,
  catalogueDeadline,
  isGalleryService,
} from '../data/structuredEstimate';
import { useState } from 'react';
import { useConfirmation } from '../data/confirmation';
import {
  emptyOutput,
  type CatalogEntry,
  type Delivery,
  type Due,
  type Scope,
} from '../data/structuredEstimate';
import { uid } from '../data/model';
import { Button } from './controls/Fields';
import {
  CatalogPicker,
  Choice,
  DateField,
  Num,
  Section,
  Text,
  changeRow,
} from './StructuredScope';

const types = [
  ['video', 'Video'],
  ['reel', 'Reel'],
  ['photos', 'Photos'],
  ['album', 'Album'],
  ['gallery', 'Gallery'],
  ['raw', 'Raw files'],
  ['other', 'Other'],
] as const;

type OutputType = (typeof types)[number][0];

const defaultUnit: Record<OutputType, string> = {
  video: 'video',
  reel: 'reel',
  photos: 'photos',
  album: 'album',
  gallery: 'gallery',
  raw: 'handoff',
  other: 'item',
};

function outputType(item: Delivery): OutputType {
  const exact = types.find(([key, label]) =>
    [key, label.toLowerCase()].includes(item.category?.toLowerCase() ?? ''),
  );
  if (exact) return exact[0];
  const text = [item.name, item.category, item.unit].join(' ');
  if (/\braw\b|\bhandoff\b/i.test(text)) return 'raw';
  if (/\bgaller(?:y|ies)\b/i.test(text)) return 'gallery';
  if (/\balbums?\b|\bphotobook\b/i.test(text)) return 'album';
  if (/\breels?\b/i.test(text)) return 'reel';
  if (/film|video|teaser|cinematic/i.test(text)) return 'video';
  if (/photo|portraits?|editing/i.test(text)) return 'photos';
  return 'other';
}

const timing = {
  'event-end': 'the last event ends',
  'event-start': 'the first event starts',
  selections: 'the client sends their selections',
  approval: 'the client approves the work',
  acceptance: 'the client accepts the quotation',
  booking: 'the booking is confirmed',
  dependency: 'the agreed requirement is met',
  delivery: 'final delivery',
} as const;

export function timeline(due: Due | undefined, events: Scope['events']) {
  if (!due) return 'To be agreed';
  if (due.anchor === 'fixed') return due.date || 'Date to be agreed';
  const event = events.find(({ id }) => id === due.sourceId);
  const moment =
    event && due.anchor === 'event-end'
      ? event.name + ' ends'
      : event && due.anchor === 'event-start'
        ? event.name + ' starts'
        : timing[due.anchor];
  if (!due.days) return 'When ' + moment;
  const days = Math.abs(due.days);
  return (
    days +
    (days === 1 ? ' day ' : ' days ') +
    (due.days < 0 ? 'before ' : 'after ') +
    moment
  );
}

function DeliveryTimeline({
  item,
  events,
  change,
}: {
  item: Delivery;
  events: Scope['events'];
  change: (deadline?: Due) => void;
}) {
  const due = item.deadline;
  const [zeroDirection, setZeroDirection] = useState<'before' | 'after'>(
    'after',
  );
  const direction = due?.days
    ? due.days < 0
      ? 'before'
      : 'after'
    : zeroDirection;
  const relative = due && due.anchor !== 'fixed';
  const eventBased =
    relative && (due.anchor === 'event-start' || due.anchor === 'event-end');
  const options: (readonly [Due['anchor'] | '', string])[] = [
    ['', 'Agree later'],
    ['event-end', 'Event completion'],
    ['selections', 'After client selections'],
    ['approval', 'After client approval'],
    ['fixed', 'On a specific date'],
    ['event-start', 'Around the start of the event'],
    ['booking', 'Around booking confirmation'],
    ['acceptance', 'Around quotation acceptance'],
    ['dependency', 'After an agreed requirement is met'],
    ...(due?.anchor === 'delivery'
      ? [['delivery', 'Around final delivery'] as const]
      : []),
  ];
  return (
    <div className="package-editor-grid">
      <Choice
        label="Delivery timeline"
        value={due?.anchor ?? ''}
        choices={options}
        change={(anchor) => change(anchor ? { anchor } : undefined)}
      />
      {due?.anchor === 'fixed' && (
        <DateField
          label="Delivery date"
          value={due.date ?? ''}
          required
          change={(date) => change({ ...due, date })}
        />
      )}
      {eventBased && (
        <Choice
          label="Which event?"
          value={due.sourceId ?? ''}
          choices={[
            [
              '',
              due.anchor === 'event-end'
                ? 'Last scheduled event'
                : 'First scheduled event',
            ],
            ...events.map(
              ({ id, name }) => [id, name || 'Unnamed event'] as const,
            ),
          ]}
          change={(sourceId) =>
            change({ ...due, sourceId: sourceId || undefined })
          }
        />
      )}
      {relative && (
        <>
          <Num
            label={
              direction === 'before'
                ? 'How many days before?'
                : 'How many days after?'
            }
            min={0}
            max={365}
            optional
            value={due.days === undefined ? undefined : Math.abs(due.days)}
            change={(days) =>
              change({
                ...due,
                days:
                  days === undefined
                    ? undefined
                    : direction === 'before'
                      ? -days
                      : days,
              })
            }
          />
          <Choice
            label="Before or after"
            value={direction}
            choices={['after', 'before']}
            change={(choice) => {
              setZeroDirection(choice);
              if (due.days)
                change({
                  ...due,
                  days: Math.abs(due.days) * (choice === 'before' ? -1 : 1),
                });
            }}
          />
        </>
      )}
    </div>
  );
}

export function DeliverableFields({
  item,
  events,
  edit,
  owner,
  held,
  pending,
  approve,
  approved,
  standardDeadline,
  editPrivateNotes = true,
}: {
  item: Delivery;
  events: Scope['events'];
  edit: (patch: Partial<Delivery>) => void;
  owner: boolean;
  held: boolean;
  pending: boolean;
  approve: () => void;
  approved: boolean;
  standardDeadline?: Due;
  editPrivateNotes?: boolean;
}) {
  const type = outputType(item);
  const imported = /\bReference window:/i.test(item.notes);
  const spec = item.specifications;
  const setSpec = (value: Partial<Delivery['specifications']>) =>
    edit({ specifications: { ...spec, ...value } });
  return (
    <div
      className="package-deliverable-fields"
      role="group"
      aria-label={'Edit ' + item.name}
    >
      {held && (
        <p className="package-guidance">
          This service stays out of quotations until a Studio Owner confirms it
          from Share Package.
        </p>
      )}
      <div className="package-editor-grid">
        <Text
          label="Deliverable name"
          required
          value={item.name}
          change={(name) => edit({ name })}
        />
        <Choice
          label="Type"
          value={type}
          choices={types}
          change={(key) =>
            edit({
              category: key,
              unit:
                item.unit === defaultUnit[type] ? defaultUnit[key] : item.unit,
            })
          }
        />
        <Num
          label="Quantity"
          min={1}
          max={10000}
          value={item.quantity}
          change={(quantity) => quantity !== undefined && edit({ quantity })}
        />
        {(type === 'video' || type === 'reel') && (
          <>
            <Text
              label="Video length"
              value={spec.duration ?? ''}
              change={(duration) => setSpec({ duration })}
            />
            <Text
              label="Resolution"
              value={spec.resolution ?? ''}
              change={(resolution) => setSpec({ resolution })}
            />
          </>
        )}
        {type === 'photos' && (
          <Text
            label="Editing details"
            value={item.editingStyle ?? ''}
            change={(editingStyle) => edit({ editingStyle })}
          />
        )}
        {type === 'album' && (
          <>
            <Text
              label="Album dimensions"
              value={spec.dimensions ?? ''}
              change={(dimensions) => setSpec({ dimensions })}
            />
            <Num
              label="Album pages"
              optional
              min={1}
              value={spec.pages}
              change={(pages) => setSpec({ pages })}
            />
            <Num
              label="Copies"
              optional
              min={1}
              value={spec.copies}
              change={(copies) => setSpec({ copies })}
            />
          </>
        )}
        {type === 'gallery' && (
          <Num
            label="Gallery access (days)"
            optional
            min={1}
            max={3650}
            value={item.galleryAccessDays}
            change={(galleryAccessDays) => edit({ galleryAccessDays })}
          />
        )}
        {type === 'raw' && (
          <Text
            label="Delivery method"
            value={item.deliveryMethod}
            change={(deliveryMethod) =>
              edit({ deliveryMethod, deliveryOverride: true })
            }
          />
        )}
      </div>
      <Section title="Advanced deliverable settings">
        {' '}
        {imported && (pending || approved) && editPrivateNotes && (
          <div className="package-guidance">
            <p>
              {approved
                ? 'Delivery timeline confirmed. Save Package to keep it.'
                : 'Check the imported delivery timeline before sharing.'}
            </p>
            <p className="text-muted">
              {item.notes
                .split(/\r?\n/)
                .filter((line) => /\bReference window:/i.test(line))
                .join(' ')}
            </p>
            {pending && owner && !approved && (
              <Button type="button" className="btn" onClick={approve}>
                Confirm delivery timeline
              </Button>
            )}
            {pending && !owner && (
              <p className="text-muted">
                A Studio Owner can confirm this timeline.
              </p>
            )}
          </div>
        )}
        <DeliveryTimeline
          item={item}
          events={events}
          change={(deadline) => edit({ deadline, timelineOverride: true })}
        />
        {standardDeadline &&
          (item.timelineOverride ||
            JSON.stringify(item.deadline) !==
              JSON.stringify(standardDeadline)) && (
            <Button
              type="button"
              className="btn"
              onClick={() =>
                edit({ deadline: standardDeadline, timelineOverride: false })
              }
            >
              Use catalogue timeline · {timeline(standardDeadline, events)}
            </Button>
          )}
        <div className="package-editor-grid">
          <Text
            label="Quantity unit"
            value={item.unit}
            required
            change={(unit) => edit({ unit })}
          />
          <Text
            label="Quotation description"
            value={item.description ?? ''}
            change={(description) => edit({ description })}
          />
          {type !== 'raw' && (
            <label>
              Delivery method
              <input
                className="input"
                list={'methods-' + item.id}
                value={item.deliveryMethod}
                onChange={(event) =>
                  edit({
                    deliveryMethod: event.target.value,
                    deliveryOverride: true,
                  })
                }
              />
              <datalist id={'methods-' + item.id}>
                <option value="Client-provided hard drive" />
                <option value="Google Drive" />
              </datalist>
            </label>
          )}
          {(type === 'video' || type === 'reel') && (
            <Text
              label="Aspect ratio"
              value={item.aspectRatio ?? ''}
              change={(aspectRatio) => edit({ aspectRatio })}
            />
          )}
          <Num
            label="Studio retention (days)"
            optional
            min={1}
            max={3650}
            value={item.retentionDays}
            change={(retentionDays) => edit({ retentionDays })}
          />
          <Text
            label="What the client needs to provide"
            value={item.dependencies}
            change={(dependencies) => edit({ dependencies })}
          />
          <Choice
            label="Function coverage"
            value={item.coverageMode ?? (item.eventId ? 'selected' : '')}
            choices={[
              ['', 'Not specified'],
              ['all', 'All functions'],
              ['combined', 'Combined coverage'],
              ['selected', 'Selected functions'],
            ]}
            change={(mode) =>
              edit({
                coverageMode: mode || undefined,
                eventId: undefined,
                eventIds: undefined,
              })
            }
          />
        </div>
        {(item.coverageMode === 'selected' || item.eventId) && (
          <fieldset>
            <legend>Included functions</legend>
            {events.map(({ id, name }) => {
              const ids = item.eventIds ?? (item.eventId ? [item.eventId] : []);
              return (
                <label key={id} className="package-check">
                  <input
                    type="checkbox"
                    checked={ids.includes(id)}
                    onChange={(event) =>
                      edit({
                        eventId: undefined,
                        coverageMode: 'selected',
                        eventIds: event.target.checked
                          ? [...ids, id]
                          : ids.filter((entry) => entry !== id),
                      })
                    }
                  />
                  {name || 'Unnamed event'}
                </label>
              );
            })}
          </fieldset>
        )}
        {editPrivateNotes && (owner || (!held && !imported)) ? (
          <Text
            label="Private deliverable notes"
            multiline
            value={item.notes}
            change={(notes) => edit({ notes })}
          />
        ) : (
          editPrivateNotes && (
            <p className="text-muted">Private notes: {item.notes}</p>
          )
        )}
      </Section>
    </div>
  );
}

export default function PackageDeliverables({
  scope,
  set,
  catalog,
  excluded,
  inherited,
  heldIds,

  confirmedIds,
  initialOutput,
  owner,
  approve,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  excluded: { id: string; status: string }[];
  inherited: string[];
  heldIds: string[];

  confirmedIds: string[];
  initialOutput?: string;
  owner: boolean;
  approve: (id: string) => void;
}) {
  const [opened, setOpened] = useState(initialOutput);
  const [visited, setVisited] = useState(
    () => new Set(initialOutput ? [initialOutput] : []),
  );
  function open(id: string) {
    setOpened(id);
    setVisited((current) => new Set([...current, id]));
  }
  const [newType, setNewType] = useState<OutputType>('video');
  const confirm = useConfirmation();
  function add(entry?: CatalogEntry) {
    const choice = types.find(([type]) => type === newType);
    const value = entry?.value.kind === 'deliverable' ? entry.value : undefined;
    const id = uid();
    set({
      deliverables: [
        ...scope.deliverables,
        {
          ...emptyOutput(),
          unit: defaultUnit[newType],
          ...value?.defaults,
          deadline: catalogueDeadline(entry),
          deliveryMethod:
            value?.defaults.deliveryMethod ||
            (!value && ['photos', 'reel', 'video'].includes(newType)
              ? 'Client-provided hard drive'
              : ''),
          id,
          name: value?.name ?? (newType === 'other' ? '' : (choice?.[1] ?? '')),
          category: value?.category ?? newType,
          master: entry && { id: entry.id, revision: entry.revision },
        },
      ],
    });
    open(id);
  }
  function remove(item: Delivery) {
    confirm({
      title: 'Remove deliverable?',
      description:
        'This removes the deliverable from the package you’re editing. Saved quotations keep their original scope.',
      confirmLabel: 'Remove deliverable',
      danger: true,
      details: [
        { label: 'Deliverable', value: item.name || 'New deliverable' },
      ],
      onConfirm: () => {
        set({
          deliverables: scope.deliverables.filter(({ id }) => id !== item.id),
          milestones: scope.milestones.map((entry) =>
            entry.due.sourceId === item.id
              ? { ...entry, due: { ...entry.due, sourceId: undefined } }
              : entry,
          ),
        });
        if (opened === item.id) setOpened(undefined);
      },
    });
  }
  return (
    <div className="stack">
      {scope.deliverables.length ? (
        <ul className="package-deliverable-list">
          {scope.deliverables.map((item) => {
            const isOpen = opened === item.id;
            const status =
              excluded.find((row) => row.id === item.id)?.status ??
              (isGalleryService(item.name) &&
              !catalog.some(
                (row) =>
                  isGalleryService(row.value.name) &&
                  row.privacyApproved &&
                  row.value.availability === 'available' &&
                  !row.value.archived,
              )
                ? 'coming-soon'
                : undefined);
            const matching = catalog.filter(
              (row) =>
                row.value.kind === 'deliverable' &&
                availableService(row) &&
                (item.master
                  ? item.master.id === row.id
                  : item.name.trim().toLowerCase() ===
                    row.value.name.trim().toLowerCase()),
            );
            const standardDeadline =
              !status && matching.length === 1
                ? catalogueDeadline(matching[0])
                : undefined;
            const held = !status && heldIds.includes(item.id);
            const approved =
              !!scope.showDeliveryTimelines && confirmedIds.includes(item.id);
            const pending =
              !!scope.showDeliveryTimelines &&
              !status &&
              !approved &&
              !!item.deadline;
            return (
              <li key={item.id} className="package-deliverable-entry">
                <div className="package-deliverable-row">
                  <div>
                    <strong>{item.name || 'New deliverable'}</strong>
                    {status && (
                      <span className="status-chip">
                        {status === 'disabled' ? 'Disabled' : 'Coming Soon'} ·
                        Excluded
                      </span>
                    )}
                    {scope.showDeliveryTimelines &&
                      !status &&
                      !item.timelineOverride &&
                      inherited.includes(item.id) && (
                        <span className="status-chip">Catalogue timeline</span>
                      )}
                    {held && (
                      <span className="status-chip status-alert">
                        Review service
                      </span>
                    )}
                  </div>
                  <span>
                    {item.quantity} {item.unit}
                  </span>
                  <span
                    className={
                      pending && !approved ? 'text-warning' : 'text-muted'
                    }
                  >
                    {pending && !approved
                      ? 'Confirm timeline'
                      : scope.showDeliveryTimelines
                        ? timeline(item.deadline, scope.events)
                        : item.specifications.resolution ||
                          item.specifications.dimensions ||
                          item.deliveryMethod}
                  </span>
                  <div className="actions">
                    <Button
                      type="button"
                      className="btn"
                      aria-expanded={isOpen}
                      aria-label={(isOpen ? 'Close ' : 'Edit ') + item.name}
                      onClick={() =>
                        isOpen ? setOpened(undefined) : open(item.id)
                      }
                    >
                      {isOpen ? 'Close' : 'Edit'}
                    </Button>
                    <Button
                      type="button"
                      className="btn"
                      aria-label={'Remove ' + item.name}
                      onClick={() => remove(item)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
                {(visited.has(item.id) ||
                  !item.name.trim() ||
                  (item.deadline?.anchor === 'fixed' &&
                    !item.deadline.date)) && (
                  <div
                    hidden={!isOpen}
                    onInvalidCapture={(event) => {
                      if (isOpen) return;
                      const input = event.target as HTMLElement;
                      open(item.id);
                      requestAnimationFrame(() => input.focus());
                    }}
                  >
                    <DeliverableFields
                      item={item}
                      events={scope.events}
                      edit={(patch) =>
                        set({
                          deliverables: changeRow(
                            scope.deliverables,
                            item.id,
                            patch,
                          ),
                        })
                      }
                      owner={owner}
                      held={held}
                      standardDeadline={standardDeadline}
                      pending={pending}
                      approved={approved}
                      approve={() => approve(item.id)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">No deliverables added.</p>
      )}
      <div className="package-deliverable-add">
        <Choice
          label="New deliverable type"
          value={newType}
          choices={types}
          change={setNewType}
        />
        <Button type="button" className="btn" onClick={() => add()}>
          Add deliverable
        </Button>
        <CatalogPicker
          label="From Studio catalogue"
          kind="deliverable"
          catalog={catalog}
          choose={add}
        />
      </div>
    </div>
  );
}
