import { useEffect, useRef, useState } from 'react';
import { Button, Input } from '../components/controls/Fields';
import { Dialog, DialogActions, Field } from '../components/ui';
import { money, uid } from '../data/model';
import {
  structuredRequest,
  type Catalog,
  type CatalogEntry,
  type Result,
} from '../data/structuredEstimate';
import { CatalogEditor } from './EstimateCatalog';
import { Paise } from '../components/StructuredScope';
import { useAccountGuard } from '../data/account';

type Service = Extract<Catalog, { kind: 'service' }>;
type ServiceEntry = CatalogEntry & { value: Service };
type Price = { unitPaise: number; onRequest: boolean };
type Change = {
  id: string;
  revision: number;
  included: boolean;
  base: Price;
  variants: (Price & { id: string })[];
};
function priceOf(value: { unitPaise: number; onRequest?: boolean }): Price {
  return { unitPaise: value.unitPaise, onRequest: !!value.onRequest };
}
function changeFor({ id, revision, value }: ServiceEntry): Change {
  return {
    id,
    revision,
    included: !!value.includeByDefault,
    base: priceOf(value),
    variants: value.variants.map((variant) => ({
      id: variant.id,
      ...priceOf(variant),
    })),
  };
}
function PriceInput({
  name,
  value,
  change,
}: {
  name: string;
  value: Price;
  change: (price: Price) => void;
}) {
  return (
    <div className="min-w-0 space-y-1">
      {!value.onRequest && (
        <Paise
          label={name}
          value={value.unitPaise}
          change={(unitPaise) => change({ unitPaise, onRequest: false })}
        />
      )}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.onRequest}
          onChange={(e) =>
            change({
              onRequest: e.target.checked,
              unitPaise: e.target.checked ? 0 : value.unitPaise,
            })
          }
        />{' '}
        On request
      </label>
    </div>
  );
}

function ServiceTable({
  items,
  actions,
  edits,
  edit,
}: {
  items: ServiceEntry[];
  edits?: Record<string, Change>;
  edit?: (row: Change) => void;
  actions?: (entry: ServiceEntry) => React.ReactNode;
}) {
  return (
    <table className="rate-card-table">
      <thead>
        <tr>
          <th scope="col">Service name</th>
          <th scope="col">Category</th>
          <th scope="col">Price</th>
          <th scope="col">Pricing unit</th>
          {actions && (
            <>
              <th scope="col">Include in quotation</th>
              <th scope="col">Actions</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {items.map((entry) => {
          const { id, value } = entry;
          const draft = edits?.[id];
          const prices = value.variants.length ? value.variants : [value];
          return (
            <tr key={id}>
              <th scope="row">{value.name}</th>
              <td data-label="Category">
                {value.category || 'Other services'}
              </td>
              <td data-label="Price">
                {prices.map((price, i) => (
                  <div key={i}>
                    {'specifications' in price && (
                      <span className="text-muted">{price.name} · </span>
                    )}
                    {draft && edit ? (
                      <PriceInput
                        name={
                          value.name +
                          ('specifications' in price ? ' ' + price.name : '')
                        }
                        value={draft.variants[i] ?? draft.base}
                        change={(next) =>
                          edit(
                            value.variants.length
                              ? {
                                  ...draft,
                                  variants: draft.variants.map((variant, j) =>
                                    i === j ? { ...variant, ...next } : variant,
                                  ),
                                }
                              : { ...draft, base: next },
                          )
                        }
                      />
                    ) : price.onRequest ? (
                      'On request'
                    ) : (
                      money(price.unitPaise / 100)
                    )}
                  </div>
                ))}
              </td>
              <td data-label="Pricing unit">
                {value.variants.length
                  ? [...new Set(prices.map((price) => price.unit))].join(', ')
                  : value.hideRateUnit
                    ? 'Flat rate'
                    : value.unit}
              </td>
              {actions && (
                <>
                  <td data-label="Include in quotation">
                    {value.archived ? (
                      'Archived'
                    ) : (
                      <label className="inline-flex items-center gap-2 whitespace-nowrap">
                        <input
                          type="checkbox"
                          aria-label={'Include ' + value.name + ' in quotation'}
                          checked={draft?.included ?? !!value.includeByDefault}
                          disabled={!draft || !edit}
                          onChange={(event) =>
                            draft &&
                            edit?.({ ...draft, included: event.target.checked })
                          }
                        />
                        {(draft?.included ?? value.includeByDefault)
                          ? 'Included'
                          : 'Excluded'}
                      </label>
                    )}
                  </td>
                  <td>{actions(entry)}</td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function RateCard({
  catalog,
  onClose,
  onChanged,
}: {
  catalog: CatalogEntry[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const [filter, setFilter] = useState('');
  const [archived, setArchived] = useState(false);
  const [editor, setEditor] = useState<string>();
  const [preview, setPreview] = useState<ServiceEntry[]>();
  const [edits, setEdits] = useState<Record<string, Change>>();
  const [original, setOriginal] = useState<Record<string, Change>>();
  const [review, setReview] = useState<'preview' | 'restore'>();
  const [restore, setRestore] = useState<
    { entry: ServiceEntry; change: Change }[]
  >([]);
  const changes = Object.values(edits ?? {}).filter(
    (row) => JSON.stringify(row) !== JSON.stringify(original?.[row.id]),
  );
  const dirty = changes.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty]);
  const [remove, setRemove] = useState<ServiceEntry>();
  const [busy, setBusy] = useState(false);
  useAccountGuard(() => dirty || busy);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const services = catalog
    .filter((item): item is ServiceEntry => item.value.kind === 'service')
    .sort(
      (a, b) =>
        (a.value.displayOrder ?? 0) - (b.value.displayOrder ?? 0) ||
        a.value.name.localeCompare(b.value.name),
    );
  const active = services.filter((entry) => entry.value.archived === archived);
  const visible = active.filter(({ value }) =>
    (value.category || 'Other services')
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  const groups = new Map<string, ServiceEntry[]>();
  for (const row of visible) {
    const category = row.value.category || 'Other services';
    const group = groups.get(category) ?? [];
    group.push(row);
    groups.set(category, group);
  }
  function cancelPrices() {
    if (dirty && !window.confirm('Discard unsaved rate card changes?'))
      return false;
    setEdits(undefined);
    setOriginal(undefined);
    return true;
  }
  async function savePrices(rows: Change[], text: string) {
    await structuredRequest<Result>('defaults/rate-card/prices', {
      requestId: uid(),
      revision: 0,
      changes: rows,
    });
    setEdits(undefined);
    setOriginal(undefined);
    setReview(undefined);
    saved(text);
  }
  async function request(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await work();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function saved(text: string) {
    setEditor(undefined);
    setPreview(undefined);
    setRemove(undefined);
    setMessage(text);
    onChanged();
  }
  return (
    <section className="stack min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          ref={heading}
          tabIndex={-1}
          className="scroll-mt-24 text-lg font-semibold"
        >
          Additional Services Rate Card
        </h3>
        <Button
          type="button"
          onClick={() => {
            if (cancelPrices()) onClose();
          }}
          disabled={busy}
        >
          Back to Estimate Defaults
        </Button>
      </div>
      <p className="text-sm text-muted">
        Included services appear as optional extras after Estimate Defaults
        approval. They are excluded from the quotation total.
      </p>
      {message && <p role="status">{message}</p>}
      {error && !preview && !remove && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {editor ? (
        <>
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">
              {editor === 'new' ? 'Add Service' : 'Edit Service'}
            </h4>
            <Button onClick={() => setEditor(undefined)}>Cancel</Button>
          </div>
          <CatalogEditor
            key={editor}
            rateCard
            kind="service"
            entry={services.find((entry) => entry.id === editor)}
            catalog={catalog}
            onSaved={() => saved('Service saved.')}
          />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {edits ? (
              <>
                <Button
                  className="btn primary"
                  disabled={busy || !dirty}
                  onClick={() =>
                    void request(() =>
                      savePrices(
                        changes,
                        'Rate card changes saved. Review Estimate Defaults before issuing.',
                      ),
                    )
                  }
                >
                  {busy ? 'Saving…' : 'Save Changes'}
                </Button>
                <Button disabled={busy} onClick={cancelPrices}>
                  Cancel
                </Button>
                {dirty && (
                  <span className="text-sm text-muted" role="status">
                    Unsaved changes
                  </span>
                )}
              </>
            ) : (
              <>
                <Button
                  disabled={busy || !active.length || archived}
                  onClick={() => {
                    const rows = Object.fromEntries(
                      active.map((entry) => [entry.id, changeFor(entry)]),
                    );
                    setOriginal(rows);
                    setEdits(rows);
                  }}
                >
                  Edit Prices
                </Button>
                <Button disabled={busy} onClick={() => setReview('preview')}>
                  Preview Rate Card
                </Button>
                <Button
                  disabled={busy || !active.length || archived}
                  onClick={() =>
                    void request(async () => {
                      const ref = await structuredRequest<{
                        items: ServiceEntry[];
                      }>('defaults/rate-card?reference=1');
                      const references = new Map(
                        ref.items.map((entry) => [entry.id, entry.value]),
                      );
                      setRestore(
                        active.flatMap((entry) => {
                          const value = references.get(entry.id);
                          if (
                            !value ||
                            entry.value.variants.length ||
                            JSON.stringify(priceOf(value)) ===
                              JSON.stringify(priceOf(entry.value))
                          )
                            return [];
                          const change = {
                            ...changeFor(entry),
                            base: priceOf(value),
                          };
                          return [
                            {
                              entry: {
                                ...entry,
                                value: { ...entry.value, ...change.base },
                              },
                              change,
                            },
                          ];
                        }),
                      );
                      setReview('restore');
                    })
                  }
                >
                  Restore Default Prices
                </Button>
                <Button
                  className="btn primary"
                  onClick={() => setEditor('new')}
                  disabled={busy}
                >
                  Add Service
                </Button>
                <Button
                  disabled={busy}
                  onClick={() =>
                    void request(async () => {
                      const result = await structuredRequest<{
                        items: ServiceEntry[];
                      }>('defaults/rate-card');
                      setPreview(result.items);
                    })
                  }
                >
                  {busy && !preview && !remove
                    ? 'Loading…'
                    : 'Import Starter Rates'}
                </Button>
              </>
            )}
          </div>
          {services.length > 0 && (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Filter by category">
                <Input
                  type="search"
                  placeholder="Search categories"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </Field>
              <label className="inline-flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={archived}
                  onChange={(e) => setArchived(e.target.checked)}
                />{' '}
                Show archived
              </label>
            </div>
          )}
          {visible.length ? (
            <div className="stack">
              {Array.from(groups, ([category, rows]) => (
                <section key={category} className="min-w-0">
                  <h4 className="my-2 font-semibold">{category}</h4>{' '}
                  <ServiceTable
                    items={rows}
                    edits={edits}
                    edit={
                      edits && !busy
                        ? (row) =>
                            setEdits((current) => ({
                              ...current,
                              [row.id]: row,
                            }))
                        : undefined
                    }
                    actions={(entry) => (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          aria-label={'Edit ' + entry.value.name}
                          disabled={!!edits || busy}
                          onClick={() => setEditor(entry.id)}
                        >
                          Edit
                        </Button>
                        {!entry.value.archived && (
                          <Button
                            className="btn text-danger"
                            aria-label={'Delete ' + entry.value.name}
                            disabled={!!edits || busy}
                            onClick={() => setRemove(entry)}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    )}
                  />
                </section>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-line p-4">
              <h4 className="font-semibold">
                {services.length === 0
                  ? 'No services yet'
                  : archived && !active.length
                    ? 'No archived services'
                    : !active.length
                      ? 'No active services'
                      : 'No matching categories'}
              </h4>
              <p className="mt-1 text-sm text-muted">
                {services.length === 0
                  ? 'Add a custom service or preview the starter rates before importing.'
                  : filter
                    ? 'Try another category search.'
                    : archived
                      ? 'Deleted services are kept here for reference.'
                      : 'Add a service or restore one from the archive.'}
              </p>
            </div>
          )}
        </>
      )}
      {preview && (
        <Dialog
          title="Preview Starter Rates"
          size="wide"
          busy={busy}
          onClose={() => setPreview(undefined)}
        >
          {preview.length ? (
            <div className="stack">
              <p className="text-sm text-muted">
                {preview.length} new services. Existing and archived matches are
                skipped.
              </p>
              <ServiceTable items={preview} />
              <p className="text-sm text-muted">
                Imported services are excluded until you review them and enable
                them in Edit Prices.
              </p>
              {error && (
                <p role="alert" className="text-danger">
                  {error}
                </p>
              )}
              <DialogActions>
                <Button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    void request(async () => {
                      const result = await structuredRequest<Result>(
                        'defaults/rate-card',
                        { requestId: uid(), revision: 0 },
                      );
                      saved(
                        result.version +
                          ' starter rates imported' +
                          ' as unpublished services.',
                      );
                    })
                  }
                >
                  Confirm Import
                </Button>
              </DialogActions>
            </div>
          ) : (
            <p>All starter rates already exist or are archived.</p>
          )}
        </Dialog>
      )}
      {review && (
        <Dialog
          size="wide"
          title={
            review === 'restore'
              ? 'Restore Default Prices'
              : 'Preview Rate Card'
          }
          busy={busy}
          onClose={() => setReview(undefined)}
        >
          {review === 'restore' ? (
            restore.length ? (
              <div className="stack">
                <p>
                  Review the replacement prices below. Custom services, pricing
                  units and inclusion choices are preserved. This requires fresh
                  owner approval.
                </p>
                <ServiceTable items={restore.map((row) => row.entry)} />
                {error && (
                  <p role="alert" className="text-danger">
                    {error}
                  </p>
                )}
                <DialogActions>
                  <Button
                    className="btn primary"
                    onClick={() =>
                      void request(() =>
                        savePrices(
                          restore.map((row) => row.change),
                          'Default prices restored. Review Estimate Defaults before issuing.',
                        ),
                      )
                    }
                  >
                    Confirm Restore
                  </Button>
                </DialogActions>
              </div>
            ) : (
              <p>No active starter prices differ from the defaults.</p>
            )
          ) : (
            <div className="stack">
              <p className="text-sm text-muted">
                Saved included rates for review. The issued estimate uses the
                approved version.
              </p>
              {services.some(
                (row) => !row.value.archived && row.value.includeByDefault,
              ) ? (
                <ServiceTable
                  items={services.filter(
                    (row) => !row.value.archived && row.value.includeByDefault,
                  )}
                />
              ) : (
                <p>No included services.</p>
              )}
            </div>
          )}
        </Dialog>
      )}
      {remove && (
        <Dialog
          title="Delete Service"
          busy={busy}
          onClose={() => setRemove(undefined)}
        >
          <p>
            Remove {remove.value.name} from the active catalogue? You can
            restore it from the archive. Issued quotations keep their original
            rates.
          </p>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <DialogActions>
            <Button
              className="btn text-danger"
              disabled={busy}
              onClick={() =>
                void request(async () => {
                  await structuredRequest<Result>('defaults', {
                    requestId: uid(),
                    id: remove.id,
                    revision: remove.revision,
                    value: { ...remove.value, archived: true },
                  });
                  saved('Service archived.');
                })
              }
            >
              Delete Service
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </section>
  );
}
