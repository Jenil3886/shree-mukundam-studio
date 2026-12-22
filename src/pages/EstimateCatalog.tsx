import './structured-estimate.css';
import { PhotoPicker, ProposalFields } from '../components/ProposalFields';
import {
  emptyProposal,
  presets,
  galleryService,
  isGalleryService,
} from '../data/structuredEstimate';
import { useEffect, useState } from 'react';
import { Button } from '../components/controls/Fields';
import { Panel } from '../components/ui';
import { Tabs } from '../components/controls/Fields';
import {
  Choice,
  StarterPicker,
  ClauseFields,
  DateField,
  MilestoneFields,
  OutputFieldsEditor,
  Num,
  Paise,
  ScopeFields,
  Section,
  SmallButton,
  Text,
  changeRow,
  dropRow,
} from '../components/StructuredScope';
import { uid } from '../data/model';
import {
  emptyOutput,
  emptyScope,
  specKeys,
  suggestedFields,
  structuredRequest,
  units,
  type Catalog,
  type CatalogEntry,
  type Kind,
  type Result,
} from '../data/structuredEstimate';
import { useWriteKey } from './StructuredEstimates';

const kinds: Record<Kind, string> = {
  proposal: 'Proposal content',
  service: 'Services and add-ons',
  equipment: 'Equipment types',
  deliverable: 'Deliverable definitions',
  package: 'Structured packages',
  payment: 'Payment templates',
  terms: 'Terms templates',
};
function blank(kind: Kind): Catalog {
  const common = { name: '', category: '', description: '', archived: false };
  switch (kind) {
    case 'proposal':
      return { ...common, kind, proposal: emptyProposal(), preset: 'Custom' };
    case 'service':
      return { ...common, kind, unit: 'item', unitPaise: 0, variants: [] };
    case 'equipment':
      return { ...common, kind, variants: [] };
    case 'deliverable':
      return { ...common, kind, fields: [], defaults: emptyOutput() };
    case 'package':
      return { ...common, kind, scope: emptyScope() };
    case 'payment':
      return { ...common, kind, milestones: [] };
    case 'terms':
      return { ...common, kind, clauses: [] };
  }
}

export function CatalogEditor({
  entry,
  kind,
  catalog,
  onSaved,
  galleryStarter = false,
  rateCard = false,
}: {
  galleryStarter?: boolean;
  rateCard?: boolean;
  entry?: CatalogEntry;
  kind: Kind;
  catalog: CatalogEntry[];
  onSaved: () => void;
}) {
  const [item, setItem] = useState<Catalog>(() =>
    structuredClone(
      entry?.value ??
        (rateCard
          ? { ...blank('service'), includeByDefault: true, onRequest: true }
          : galleryStarter
            ? {
                ...blank('deliverable'),
                kind: 'deliverable',
                fields: [],
                name: galleryService,
                category: 'gallery',
                availability: 'coming-soon',
                defaults: {
                  ...emptyOutput(),
                  unit: 'gallery',
                  deliveryMethod: 'Photo gallery',
                },
              }
            : blank(kind)),
    ),
  );
  const [cost, setCost] = useState<string | undefined>(
    rateCard || (entry && kind === 'service') ? undefined : '',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [timelineApproval, setTimelineApproval] = useState<Catalog>();
  const [privacyReference, setPrivacyReference] = useState('');
  const [operational, setOperational] = useState<Catalog>();
  const gallery = isGalleryService(item.name);
  const availability =
    item.availability ?? (gallery ? 'coming-soon' : 'available');
  const privacyRequired =
    gallery &&
    availability === 'available' &&
    !item.archived &&
    !(
      entry?.privacyApproved &&
      JSON.stringify(entry.value) === JSON.stringify(item)
    );
  const [attested, setAttested] = useState<Catalog>();
  const eligibleCapability =
    item.kind === 'deliverable' &&
    !item.archived &&
    !/face[ -]*recognition|facial recognition|biometric|client consent|privacy|publication|publish(?:ing)?|posting|(?:instagram|social media)[ -]*(?:story|stories|post)\b/i.test(
      JSON.stringify(item),
    );
  const originalCapability =
    entry?.capabilityApproved &&
    eligibleCapability &&
    JSON.stringify(entry.value) === JSON.stringify(item);
  const withKey = useWriteKey();
  useEffect(() => {
    if (rateCard || !entry || kind !== 'service') return;
    const abort = new AbortController();
    void structuredRequest<{ reference: string }>(
      'catalog/' + entry.id + '/cost-reference',
      undefined,
      abort.signal,
    )
      .then((response) => {
        if (!abort.signal.aborted) setCost(response.reference);
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted) setError(error.message);
      });
    return () => abort.abort();
  }, [entry, kind, rateCard]);
  const setMeta = (
    patch: Partial<
      Pick<Catalog, 'name' | 'category' | 'description' | 'archived'>
    >,
  ) => setItem({ ...item, ...patch });
  async function save() {
    if (
      item.kind === 'service' &&
      item.includeByDefault &&
      !item.archived &&
      (item.variants.length ? item.variants : [item]).some(
        (v) => !v.onRequest && !v.unitPaise,
      )
    ) {
      setError(
        'Enter a positive rate or choose Price on request for every published option.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      await structuredRequest<Result>(
        rateCard ? 'defaults' : 'catalog',
        withKey({
          id: entry?.id,
          revision: entry?.revision ?? 0,
          value: item,
          ...(timelineApproval === item && { approveTimeline: true }),
          ...(privacyRequired &&
            operational === item && {
              privacyReference,
              confirmOperation: true,
            }),
          costReference: item.kind === 'service' ? cost : undefined,
          ...(eligibleCapability &&
            attested === item && { approveCapability: true }),
        }),
      );
      onSaved();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <fieldset disabled={busy} className="stack min-w-0">
        <div className="structured-grid">
          <Text
            label={rateCard ? 'Service name' : 'Catalogue name'}
            value={item.name}
            required
            change={(name) => setMeta({ name })}
          />
          <Text
            label="Category"
            value={item.category}
            change={(category) => setMeta({ category })}
          />
          {!rateCard && (
            <Choice
              label="Catalogue status"
              value={item.archived ? 'archive' : 'active'}
              choices={[
                ['active', 'Active'],
                ['archive', 'Archived'],
              ]}
              change={(status) => setMeta({ archived: status === 'archive' })}
            />
          )}
        </div>
        {(item.kind === 'deliverable' || item.kind === 'service') &&
          !item.archived && (
            <Choice
              label="Service availability"
              value={availability}
              choices={[
                ['available', 'Available'],
                ['coming-soon', 'Coming Soon'],
                ['disabled', 'Disabled'],
              ]}
              change={(availability) => setItem({ ...item, availability })}
            />
          )}
        {privacyRequired && (
          <>
            <label>
              <input
                required
                type="checkbox"
                checked={operational === item}
                onChange={(event) =>
                  setOperational(event.target.checked ? item : undefined)
                }
              />{' '}
              I verified gallery operation and privacy safeguards. Client
              consent is still required.
            </label>
            <Text
              label="Privacy review reference (private)"
              value={privacyReference}
              required
              change={setPrivacyReference}
            />
          </>
        )}
        {!rateCard && (
          <Text
            label="Catalogue description"
            value={item.description}
            change={(description) => setMeta({ description })}
            multiline
          />
        )}
        {item.kind === 'proposal' && (
          <>
            <Choice
              label="Preset"
              choices={presets.filter((v) => v !== 'Studio default')}
              value={item.preset}
              change={(preset) => setItem({ ...item, preset })}
            />
            <p className="text-muted">
              Standard pages are in Documents. Additional presets are applied on
              request. Existing revisions stay unchanged.
            </p>
            <ProposalFields
              owner
              initiallyPreview={!!entry}
              value={item.proposal}
              change={(proposal) => setItem({ ...item, proposal })}
            />
          </>
        )}
        {rateCard && item.kind === 'service' && (
          <div className="structured-grid">
            <label>
              <input
                type="checkbox"
                checked={!!item.includeByDefault}
                onChange={(e) =>
                  setItem({ ...item, includeByDefault: e.target.checked })
                }
              />{' '}
              Include in standard quotation
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!item.onRequest}
                onChange={(e) =>
                  setItem({
                    ...item,
                    onRequest: e.target.checked,
                    unitPaise: 0,
                  })
                }
              />{' '}
              Price on request · clears base price
            </label>

            <Text
              label="Billing unit"
              value={item.unit}
              required
              change={(unit) => setItem({ ...item, unit, hideRateUnit: false })}
            />
            {rateCard && (
              <label>
                <input
                  type="checkbox"
                  checked={!!item.hideRateUnit}
                  onChange={(e) =>
                    setItem({ ...item, hideRateUnit: e.target.checked })
                  }
                />{' '}
                Show a flat price without a unit
              </label>
            )}
            {!item.onRequest && (
              <Paise
                label={rateCard ? 'Rate' : 'Default selling price'}
                value={item.unitPaise}
                change={(unitPaise) => setItem({ ...item, unitPaise })}
              />
            )}
            {cost !== undefined && (
              <Text
                label="Internal cost reference · Owner only"
                value={cost}
                change={setCost}
              />
            )}
          </div>
        )}
        {(() => {
          const advanced = (
            <>
              {rateCard && (
                <div className="structured-grid">
                  <Choice
                    label="Catalogue status"
                    value={item.archived ? 'archive' : 'active'}
                    choices={[
                      ['active', 'Active'],
                      ['archive', 'Archived'],
                    ]}
                    change={(status) =>
                      setMeta({ archived: status === 'archive' })
                    }
                  />
                  <Text
                    label="Catalogue description"
                    value={item.description}
                    change={(description) => setMeta({ description })}
                    multiline
                  />
                </div>
              )}
              {item.kind === 'service' && (
                <>
                  <Text
                    label="Client-facing description"
                    multiline
                    value={item.clientDescription ?? ''}
                    change={(clientDescription) =>
                      setItem({ ...item, clientDescription })
                    }
                  />
                  {!rateCard && (
                    <>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!item.includeByDefault}
                          onChange={(e) =>
                            setItem({
                              ...item,
                              includeByDefault: e.target.checked,
                            })
                          }
                        />{' '}
                        Publish on the standard rate card (all variants if
                        present)
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!item.onRequest}
                          onChange={(e) =>
                            setItem({
                              ...item,
                              onRequest: e.target.checked,
                              unitPaise: 0,
                            })
                          }
                        />{' '}
                        Price on request · clears base price
                      </label>
                    </>
                  )}
                  <div className="structured-grid">
                    <Num
                      label="Display order"
                      value={item.displayOrder ?? 0}
                      max={9999}
                      change={(displayOrder) =>
                        setItem({ ...item, displayOrder })
                      }
                    />
                    <Text
                      label="Duration"
                      value={item.duration ?? ''}
                      change={(duration) => setItem({ ...item, duration })}
                    />
                    <Text
                      label="Service specifications"
                      value={item.details ?? ''}
                      change={(details) => setItem({ ...item, details })}
                    />
                  </div>
                  {item.photo ? (
                    <div>
                      <img
                        src={item.photo.jpeg}
                        alt={item.name}
                        className="h-24"
                      />
                      <SmallButton
                        action={() => setItem({ ...item, photo: undefined })}
                      >
                        Remove photo
                      </SmallButton>
                    </div>
                  ) : (
                    <PhotoPicker
                      add={(photo) =>
                        setItem({
                          ...item,
                          photo: { ...photo, alt: item.name || 'Service' },
                        })
                      }
                    />
                  )}
                </>
              )}
              {!rateCard && item.kind === 'service' && (
                <div className="structured-grid">
                  <Choice
                    label="Billing unit"
                    value={item.unit}
                    choices={[...new Set([...units, item.unit])]}
                    change={(unit) =>
                      setItem({ ...item, unit, hideRateUnit: false })
                    }
                  />
                  {!item.onRequest && (
                    <Paise
                      label="Default selling price"
                      value={item.unitPaise}
                      change={(unitPaise) => setItem({ ...item, unitPaise })}
                    />
                  )}
                  {cost !== undefined && (
                    <Text
                      label="Internal cost reference · Owner only"
                      value={cost}
                      change={setCost}
                    />
                  )}
                </div>
              )}
              {item.kind === 'service' && (
                <Section title="Service variants">
                  {item.variants.map((variant, index) => (
                    <fieldset className="structured-row" key={variant.id}>
                      <legend>Variant {index + 1}</legend>
                      <div className="structured-grid">
                        <Text
                          label="Variant name"
                          value={variant.name}
                          required
                          change={(name) =>
                            setItem({
                              ...item,
                              variants: changeRow(item.variants, variant.id, {
                                name,
                              }),
                            })
                          }
                        />
                        {rateCard ? (
                          <Text
                            label="Variant billing unit"
                            value={variant.unit}
                            required
                            change={(unit) =>
                              setItem({
                                ...item,
                                variants: changeRow(item.variants, variant.id, {
                                  unit,
                                }),
                              })
                            }
                          />
                        ) : (
                          <Choice
                            label="Variant billing unit"
                            value={variant.unit}
                            choices={[...new Set([...units, variant.unit])]}
                            change={(unit) =>
                              setItem({
                                ...item,
                                variants: changeRow(item.variants, variant.id, {
                                  unit,
                                }),
                              })
                            }
                          />
                        )}
                        <Text
                          label="Variant duration"
                          value={variant.duration ?? ''}
                          change={(duration) =>
                            setItem({
                              ...item,
                              variants: changeRow(item.variants, variant.id, {
                                duration,
                              }),
                            })
                          }
                        />
                        <label>
                          <input
                            type="checkbox"
                            checked={!!variant.onRequest}
                            onChange={(e) =>
                              setItem({
                                ...item,
                                variants: changeRow(item.variants, variant.id, {
                                  onRequest: e.target.checked,
                                  unitPaise: 0,
                                }),
                              })
                            }
                          />{' '}
                          Price on request · clears variant price
                        </label>
                        {!variant.onRequest && (
                          <Paise
                            label="Variant selling price"
                            value={variant.unitPaise}
                            change={(unitPaise) =>
                              setItem({
                                ...item,
                                variants: changeRow(item.variants, variant.id, {
                                  unitPaise,
                                }),
                              })
                            }
                          />
                        )}
                        <Text
                          label="Variant specifications"
                          value={variant.specifications}
                          change={(specifications) =>
                            setItem({
                              ...item,
                              variants: changeRow(item.variants, variant.id, {
                                specifications,
                              }),
                            })
                          }
                        />
                      </div>
                      <SmallButton
                        action={() =>
                          setItem({
                            ...item,
                            variants: dropRow(item.variants, variant.id),
                          })
                        }
                      >
                        Remove variant
                      </SmallButton>
                    </fieldset>
                  ))}
                  <SmallButton
                    action={() =>
                      setItem({
                        ...item,
                        variants: [
                          ...item.variants,
                          {
                            id: uid(),
                            name: '',
                            unit: item.unit,
                            unitPaise: item.unitPaise,
                            specifications: '',
                          },
                        ],
                      })
                    }
                  >
                    Add service variant
                  </SmallButton>
                </Section>
              )}
              {item.kind === 'equipment' && (
                <Section title="Equipment variants">
                  {item.variants.map((variant, index) => (
                    <fieldset className="structured-row" key={variant.id}>
                      <legend>Variant {index + 1}</legend>
                      <div className="structured-grid">
                        <Text
                          label="Variant name"
                          value={variant.name}
                          required
                          change={(name) =>
                            setItem({
                              ...item,
                              variants: changeRow(item.variants, variant.id, {
                                name,
                              }),
                            })
                          }
                        />
                        <Text
                          label="Variant specifications"
                          value={variant.specifications}
                          change={(specifications) =>
                            setItem({
                              ...item,
                              variants: changeRow(item.variants, variant.id, {
                                specifications,
                              }),
                            })
                          }
                        />
                      </div>
                      <SmallButton
                        action={() =>
                          setItem({
                            ...item,
                            variants: dropRow(item.variants, variant.id),
                          })
                        }
                      >
                        Remove variant
                      </SmallButton>
                    </fieldset>
                  ))}
                  <SmallButton
                    action={() =>
                      setItem({
                        ...item,
                        variants: [
                          ...item.variants,
                          {
                            id: uid(),
                            name: '',
                            specifications: '',
                          },
                        ],
                      })
                    }
                  >
                    Add equipment variant
                  </SmallButton>
                </Section>
              )}
              {item.kind === 'deliverable' && (
                <Section title="Deliverable fields and defaults" expanded>
                  <datalist id="video-resolutions">
                    <option value="4K UHD" />
                    <option value="Full HD" />
                  </datalist>
                  {!entry && !item.name && (
                    <StarterPicker
                      choose={({ name, unit, category }) =>
                        setItem({
                          ...item,
                          name,
                          category,
                          fields: suggestedFields(category),
                          defaults: { ...item.defaults, unit, category },
                        })
                      }
                    />
                  )}
                  <div className="structured-actions">
                    {specKeys.map((field) => (
                      <label key={field}>
                        <input
                          type="checkbox"
                          checked={item.fields.includes(field)}
                          onChange={(e) => {
                            const fields = e.target.checked
                              ? [...item.fields, field]
                              : item.fields.filter((value) => value !== field);
                            const specifications = {
                              ...item.defaults.specifications,
                            };
                            if (!e.target.checked) delete specifications[field];
                            setItem({
                              ...item,
                              fields,
                              defaults: { ...item.defaults, specifications },
                            });
                          }}
                        />{' '}
                        {field}
                      </label>
                    ))}
                  </div>
                  <OutputFieldsEditor
                    fields={item.fields}
                    item={{ ...item.defaults, category: item.category }}
                    edit={(patch) =>
                      setItem({
                        ...item,
                        defaults: { ...item.defaults, ...patch },
                      })
                    }
                  />
                  <Choice
                    label="Standard delivery timeline"
                    value={item.defaults.deadline?.anchor ?? ''}
                    choices={[
                      ['', 'Agree per package'],
                      ['event-end', 'After the last event'],
                      ['selections', 'After photo selection'],
                      ['approval', 'After client approval'],
                      ['fixed', 'Specific date'],
                    ]}
                    change={(anchor) =>
                      setItem({
                        ...item,
                        defaults: {
                          ...item.defaults,
                          deadline: anchor ? { anchor } : undefined,
                        },
                      })
                    }
                  />
                  {item.defaults.deadline?.anchor === 'fixed' ? (
                    <DateField
                      label="Fixed delivery date default"
                      required
                      value={item.defaults.deadline.date ?? ''}
                      change={(date) =>
                        setItem({
                          ...item,
                          defaults: {
                            ...item.defaults,
                            deadline: { anchor: 'fixed', date },
                          },
                        })
                      }
                    />
                  ) : (
                    item.defaults.deadline && (
                      <>
                        <Num
                          label="Delivery within (days)"
                          min={0}
                          max={365}
                          value={item.defaults.deadline.days}
                          change={(days) =>
                            setItem({
                              ...item,
                              defaults: {
                                ...item.defaults,
                                deadline: { ...item.defaults.deadline!, days },
                              },
                            })
                          }
                        />
                        {entry?.timelineApproved &&
                        entry.value.kind === 'deliverable' &&
                        entry.value.name === item.name &&
                        JSON.stringify(entry.value.defaults.deadline) ===
                          JSON.stringify(item.defaults.deadline) ? (
                          <p>Approved delivery timeline</p>
                        ) : (
                          <label>
                            <input
                              type="checkbox"
                              checked={timelineApproval === item}
                              onChange={(event) =>
                                setTimelineApproval(
                                  event.target.checked ? item : undefined,
                                )
                              }
                            />{' '}
                            Approve this delivery timeline for packages and
                            estimates
                          </label>
                        )}
                      </>
                    )
                  )}
                </Section>
              )}
            </>
          );
          return rateCard ? (
            <details className="min-w-0 border-t border-line pt-2">
              <summary className="cursor-pointer font-medium">
                Advanced Options
              </summary>
              <div className="stack mt-3">{advanced}</div>
            </details>
          ) : (
            advanced
          );
        })()}
        {item.kind === 'terms' && (
          <ClauseFields
            items={item.clauses}
            change={(clauses) => setItem({ ...item, clauses })}
          />
        )}
        {item.kind === 'payment' && (
          <MilestoneFields
            items={item.milestones}
            change={(milestones) => setItem({ ...item, milestones })}
          />
        )}
        {item.kind === 'package' && (
          <ScopeFields
            scope={item.scope}
            set={(patch) =>
              setItem({ ...item, scope: { ...item.scope, ...patch } })
            }
            owner
            catalog={catalog}
          />
        )}
        {eligibleCapability &&
          (originalCapability ? (
            <p className="text-sm text-muted">Approved for use in packages.</p>
          ) : (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={attested === item}
                onChange={(event) =>
                  setAttested(event.target.checked ? item : undefined)
                }
              />
              I confirm Studio can deliver this service as described in
              packages.
            </label>
          ))}
        {error && (
          <p className="text-danger" role="alert">
            {error}
          </p>
        )}
        <Button className="btn primary">
          {busy
            ? 'Saving…'
            : entry
              ? 'Save catalogue revision'
              : 'Create catalogue record'}
        </Button>
      </fieldset>
    </form>
  );
}

export function EstimateCatalog({ initial = 'service' }: { initial?: Kind }) {
  const [kind, setKind] = useState<Kind>(initial);
  const [selection, setSelection] = useState('');
  const [generation, reload] = useState(0);
  const [catalog, setCatalog] = useState<CatalogEntry[]>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    void structuredRequest<{ items: CatalogEntry[] }>(
      'catalog',
      undefined,
      abort.signal,
    )
      .then(({ items }) => {
        if (!abort.signal.aborted) {
          setCatalog(items);
          setError('');
        }
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted) setError(error.message);
      });
    return () => abort.abort();
  }, [generation]);
  const entry = catalog?.find((item) => item.id === selection);
  return (
    <Panel title="Estimation catalogue">
      <div className="stack">
        <Tabs
          values={Object.values(kinds)}
          value={kinds[kind]}
          label="Estimation catalogue type"
          onChange={(value) => {
            const key = (Object.keys(kinds) as Kind[]).find(
              (item) => kinds[item] === value,
            );
            if (key) {
              setKind(key);
              setSelection('');
              setMessage('');
            }
          }}
        />
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {catalog && (
          <>
            <Choice
              label="Catalogue record"
              value={selection}
              choices={[
                ['', 'Create a new record'],
                ...(kind === 'deliverable' &&
                !catalog.some((row) => isGalleryService(row.value.name))
                  ? [
                      [
                        'gallery-starter',
                        galleryService + ' · Coming Soon',
                      ] as const,
                    ]
                  : []),
                ...catalog
                  .filter(
                    (item) =>
                      item.value.kind === kind &&
                      !(
                        item.value.kind === 'proposal' &&
                        item.value.preset === 'Studio default'
                      ),
                  )
                  .map(
                    (item) =>
                      [
                        item.id,
                        item.value.name +
                          ' · V' +
                          item.revision +
                          (item.value.archived ? ' · Archived' : '') +
                          (item.value.availability === 'disabled'
                            ? ' · Disabled'
                            : item.value.availability === 'coming-soon' ||
                                (isGalleryService(item.value.name) &&
                                  !item.privacyApproved)
                              ? ' · Coming Soon'
                              : '') +
                          (item.capabilityApproved ? ' · Approved' : ''),
                      ] as const,
                  ),
              ]}
              change={(key) => {
                setSelection(key);
                setMessage('');
              }}
            />
            <CatalogEditor
              key={kind + ':' + selection + ':' + generation}
              galleryStarter={selection === 'gallery-starter'}
              entry={entry}
              kind={kind}
              catalog={catalog}
              onSaved={() => {
                setCatalog(undefined);
                setSelection('');
                setMessage('Catalogue revision saved.');
                reload((current) => current + 1);
              }}
            />
          </>
        )}
      </div>
    </Panel>
  );
}
