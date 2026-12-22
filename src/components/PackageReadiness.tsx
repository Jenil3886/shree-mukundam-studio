import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeliverableFields, timeline } from './PackageDeliverables';
import { Button } from './controls/Fields';
import { Dialog } from './ui';
import WorkspaceIcon from './WorkspaceIcon';
import { Text } from './StructuredScope';
import { useConfirmation } from '../data/confirmation';
import type { PackageDetails } from '../data/samplePackages';
import type { Delivery, Scope } from '../data/structuredEstimate';

export type ReadinessBlocker =
  PackageDetails['publication']['blockers'][number];

export type ReviewSave = {
  output?: Delivery;
  confirmTimeline?: boolean;
  confirmService?: {
    outputId: string;
    operational: true;
    permissions: true;
    reference: string;
  };
};

export function PackageReadiness({
  blockers,
  website,
  review,
  edit,
}: {
  blockers: ReadinessBlocker[];
  website: boolean;
  review: (blocker: ReadinessBlocker) => void;
  edit: (blocker: ReadinessBlocker) => string;
}) {
  if (!blockers.length)
    return (
      <p role="status" className="flex items-center gap-2 text-success">
        <WorkspaceIcon name="success" className="size-4" />
        {website ? 'Ready for the website' : 'Ready to share'}
      </p>
    );
  const studio = [
    {
      label: 'Business & contact details',
      action: 'Configure',
      matches: (item: ReadinessBlocker) => item.kind === 'contact',
    },
    {
      label: 'Tax policy',
      action: 'Review',
      matches: (item: ReadinessBlocker) =>
        item.kind === 'tax' || item.kind === 'package-tax',
    },
    {
      label: 'Studio terms, payments & rates',
      action: 'Configure',
      matches: (item: ReadinessBlocker) => item.target === 'defaults',
    },
  ];
  const settings = studio.flatMap(({ label, action, matches }) => {
    const blocker = blockers.find(matches);
    return blocker ? [{ key: label, label, action, blocker }] : [];
  });
  const extra = Array.from(
    new Map(
      blockers
        .filter((item) => !studio.some(({ matches }) => matches(item)))
        .map((blocker) => [blocker.outputId || blocker.message, blocker]),
    ).values(),
  );
  const timelines = extra.filter(({ kind }) => kind === 'timeline');
  const grouped =
    timelines.length > 1
      ? [
          ...extra.filter(({ kind }) => kind !== 'timeline'),
          {
            kind: 'timelines',
            target: 'package',
            label: 'Delivery timelines (' + timelines.length + ')',
            message: 'Review delivery timelines',
            section: 'deliverables',
          } satisfies ReadinessBlocker,
        ]
      : extra;
  const rows = settings.concat(
    grouped.map((blocker) => ({
      key: blocker.outputId || blocker.message,
      label:
        blocker.label ||
        (blocker.target === 'runtime'
          ? 'Quotation PDF setup'
          : blocker.message),
      action: blocker.target === 'runtime' ? 'View setup' : 'Review',
      blocker,
    })),
  );
  return (
    <div className="package-readiness">
      <h4 aria-live="polite">Complete package setup</h4>
      <ul aria-label="Package setup checklist">
        {rows.map(({ key, label, action, blocker }) => (
          <li key={key}>
            <WorkspaceIcon name="failure" className="text-warning" />
            <span>{label}</span>
            {blocker.target === 'package' &&
            !blocker.outputId &&
            blocker.kind !== 'package-tax' &&
            blocker.kind !== 'timelines' ? (
              <Link
                className="btn"
                to={edit(blocker)}
                aria-label={action + ' ' + label}
              >
                {action}
                <WorkspaceIcon name="arrow" className="size-3" />
              </Link>
            ) : (
              <Button
                className="btn"
                onClick={() => review(blocker)}
                aria-label={
                  blocker.kind === 'timelines'
                    ? 'Review delivery timelines'
                    : action + ' ' + label
                }
              >
                {action}
                <WorkspaceIcon name="arrow" className="size-3" />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PackageServiceReview({
  item,
  events,
  service,
  sensitive,
  pendingTimeline,
  busy,
  error,
  close,
  save,
  onDirtyChange,
}: {
  item: Delivery;
  events: Scope['events'];
  service: boolean;
  sensitive: boolean;
  pendingTimeline: boolean;
  busy: boolean;
  error: string;
  close: () => void;
  save: (review: ReviewSave) => Promise<void> | undefined;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [output, setOutput] = useState(item);
  const [editing, setEditing] = useState(false);
  const [operational, setOperational] = useState(false);
  const [permissions, setPermissions] = useState(false);
  const [timelineAccepted, setTimelineAccepted] = useState(false);
  const [reference, setReference] = useState('');
  const confirm = useConfirmation();
  const changed = JSON.stringify(output) !== JSON.stringify(item);
  const privacyReferenceNeeded =
    sensitive ||
    /facial recognition|face[\s-]*recognition|biometric/i.test(
      [
        output.name,
        output.description,
        output.notes,
        output.deliveryMethod,
      ].join(' '),
    );
  const canConfirm =
    (!service ||
      (operational &&
        permissions &&
        (!privacyReferenceNeeded || reference.trim()))) &&
    (!pendingTimeline || timelineAccepted);
  const dirty =
    changed ||
    operational ||
    permissions ||
    timelineAccepted ||
    Boolean(reference);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  const specifications = [
    ['Resolution', output.specifications.resolution],
    ['Duration', output.specifications.duration],
    ['Dimensions', output.specifications.dimensions],
    ['Album pages', output.specifications.pages],
    ['Album copies', output.specifications.copies],
  ].filter(([, value]) => value !== undefined && value !== '');

  return (
    <Dialog
      title={service ? 'Review service' : 'Review delivery timeline'}
      subtitle={item.name}
      size="default"
      onClose={close}
      busy={busy}
      dirty={dirty}
    >
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const savingEdits =
            (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
              'value',
            ) === 'edit';
          if (!savingEdits && !canConfirm) return;
          save({
            output,
            ...(!savingEdits && pendingTimeline && { confirmTimeline: true }),
            ...(!savingEdits &&
              service && {
                confirmService: {
                  outputId: item.id,
                  operational: true,
                  permissions: true,
                  reference,
                },
              }),
          });
        }}
      >
        <fieldset className="stack" disabled={busy}>
          {editing ? (
            <DeliverableFields
              item={output}
              events={events}
              edit={(patch) => {
                setOutput((previous) => ({ ...previous, ...patch }));
                setOperational(false);
                setPermissions(false);
                setTimelineAccepted(false);
              }}
              owner
              held={false}
              pending={false}
              approved={false}
              approve={() => {}}
              editPrivateNotes={false}
            />
          ) : (
            <dl className="package-review-facts">
              <div>
                <dt>Quantity</dt>
                <dd>
                  {output.quantity} {output.unit}
                </dd>
              </div>
              {pendingTimeline && (
                <div>
                  <dt>Delivery timeline</dt>
                  <dd>{timeline(output.deadline, events)}</dd>
                </div>
              )}
              {output.deliveryMethod && (
                <div>
                  <dt>Delivery method</dt>
                  <dd>{output.deliveryMethod}</dd>
                </div>
              )}
              {output.galleryAccessDays && (
                <div>
                  <dt>Gallery access</dt>
                  <dd>{output.galleryAccessDays} days</dd>
                </div>
              )}
              {specifications.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {item.notes && <p className="text-sm text-muted">{item.notes}</p>}
          {service && (
            <>
              <label className="package-check">
                <input
                  type="checkbox"
                  checked={operational}
                  onChange={(event) => {
                    setOperational(event.target.checked);
                  }}
                />
                This service is operational and can be delivered as described.
              </label>
              <label className="package-check">
                <input
                  type="checkbox"
                  checked={permissions}
                  onChange={(event) => {
                    setPermissions(event.target.checked);
                  }}
                />
                I checked the applicable consent, privacy and publication
                requirements.
              </label>
              {privacyReferenceNeeded && (
                <Text
                  label="Privacy review reference (private)"
                  value={reference}
                  change={(value) => {
                    setReference(value);
                  }}
                />
              )}
            </>
          )}
          {pendingTimeline && (
            <label className="package-check">
              <input
                type="checkbox"
                checked={timelineAccepted}
                onChange={(event) => {
                  setTimelineAccepted(event.target.checked);
                }}
              />
              {output.deadline
                ? 'I can meet the delivery timeline shown.'
                : 'Agree the delivery date with the client.'}
            </label>
          )}
          <div className="package-review-actions">
            <Button className="btn primary" disabled={!canConfirm}>
              {service ? 'Confirm service' : 'Confirm timeline'}
            </Button>
            {editing ? (
              <Button className="btn" value="edit" disabled={!changed}>
                Save service details
              </Button>
            ) : (
              <Button
                type="button"
                className="btn"
                onClick={() => setEditing(true)}
              >
                Edit service details
              </Button>
            )}
            <Button
              type="button"
              className="btn text-danger"
              onClick={() =>
                confirm({
                  title: 'Remove this service?',
                  description:
                    'This saves a package version without the service. Quotations you have already shared keep their original details.',
                  confirmLabel: 'Remove from package',
                  danger: true,
                  onConfirm: () => save({}),
                })
              }
            >
              Remove from package
            </Button>
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
