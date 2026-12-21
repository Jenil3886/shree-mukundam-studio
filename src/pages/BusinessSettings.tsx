import SettingsFooter from './SettingsFooter';
import { useRef, useState } from 'react';
import { Input, Textarea, Button } from '../components/controls/Fields';
import { NumberInput } from '../components/controls/NumberInput';
import { numericDraftError } from '../data/numericInput';
import { uid, type Settings } from '../data/model';
import { useStudio } from '../data/store';
import { DeliverablesEditor } from '../components/DeliverablesEditor';
import { Field, Action } from '../components/ui';
import { usePendingSettings } from './usePendingSettings';

export default function BusinessSettings({
  category,
  title,
}: {
  category: string;
  title: string;
}) {
  const { data, run, saving } = useStudio();
  const [patch, update] = useState<Partial<Settings>>({});
  const [packagePrices, setPackagePrices] = useState<Record<string, string>>(
    {},
  );
  const draft = { ...data.settings, ...patch };
  // Compare effective values, ignoring cleared optional validity and removed package drafts.
  const settings = {
    ...draft,
    quotationValidityDays: draft.quotationValidityDays ?? undefined,
  };
  const invalidPrice =
    category === 'packages' &&
    draft.packages.some((p) => {
      const price = packagePrices[p.id];
      return (
        price !== undefined &&
        (!price || !!numericDraftError(price, { decimals: 2 }))
      );
    });
  if (category === 'packages') {
    settings.packages = draft.packages.map((p) => ({
      ...p,
      price: Number(packagePrices[p.id] ?? p.price),
    }));
  }
  const dirty =
    invalidPrice ||
    JSON.stringify(settings) !==
      JSON.stringify({
        ...data.settings,
        quotationValidityDays: data.settings.quotationValidityDays ?? undefined,
      });
  const valid =
    category === 'packages'
      ? !invalidPrice && draft.packages.every((p) => p.name.trim())
      : category === 'details'
        ? !!draft.name.trim()
        : [
            draft.estimatePrefix,
            draft.orderPrefix,
            draft.receiptPrefix,
            draft.billPrefix,
          ].every((v) => v?.trim()) &&
          (settings.quotationValidityDays === undefined ||
            (Number.isInteger(settings.quotationValidityDays) &&
              settings.quotationValidityDays >= 1 &&
              settings.quotationValidityDays <= 365));
  function reset() {
    update({});
    setPackagePrices({});
  }
  const formRef = useRef<HTMLFormElement>(null);
  const state = usePendingSettings({
    formRef,
    dirty,
    valid,
    discard: reset,
    success: title + ' saved.',
    async persist() {
      if (!(await run({ type: 'settings.save', settings })))
        throw Error('Save could not be confirmed. Please retry.');
      reset();
    },
  });
  function set(fields: Partial<Settings>) {
    update((prev) => ({ ...prev, ...fields }));
    state.clear();
  }
  return (
    <form
      id="settings"
      className="stack"
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving) void state.save();
      }}
    >
      <fieldset className="grid min-w-0 gap-4" disabled={saving || state.busy}>
        {category === 'details' && (
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                ['name', 'Studio Name'],
                ['contacts', 'Studio Contacts'],
                ['email', 'Studio Email'],
                ['address', 'Address'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <Input
                  required={key === 'name'}
                  type={key === 'email' ? 'email' : 'text'}
                  value={draft[key] ?? ''}
                  onChange={(e) => set({ [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
        )}
        {category === 'documents' && (
          <>
            {' '}
            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ['estimatePrefix', 'Estimate Prefix'],
                  ['orderPrefix', 'Order Form Prefix'],
                  ['receiptPrefix', 'Receipt Prefix'],
                  ['billPrefix', 'Final Bill Prefix'],
                ] as const
              ).map(([key, label]) => (
                <Field label={label} key={key}>
                  <Input
                    required
                    maxLength={32}
                    value={draft[key] ?? ''}
                    onChange={(e) => set({ [key]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
            <Field label="Quotation validity (days, optional)">
              <NumberInput
                min={1}
                max={365}
                placeholder="Not set"
                value={draft.quotationValidityDays?.toString() ?? ''}
                onChange={(e) =>
                  set({
                    quotationValidityDays: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
              />
            </Field>
            <Field label="Default Estimate & Order Terms">
              <Textarea
                value={draft.terms}
                onChange={(e) => set({ terms: e.target.value })}
              />
            </Field>
          </>
        )}
        {category === 'packages' && (
          <div className="stack">
            <div className="actions">
              <Button
                type="button"
                className="btn"
                onClick={() =>
                  set({
                    packages: [
                      ...draft.packages,
                      { id: uid(), name: '', price: 0 },
                    ],
                  })
                }
              >
                Add Package
              </Button>
            </div>
            {!draft.packages.length && (
              <div className="rounded-lg bg-surface-muted p-5 text-sm">
                <strong>No packages yet</strong>
                <p className="mt-1 text-muted">
                  Add a package to reuse pricing and deliverables in new
                  estimates.
                </p>
              </div>
            )}
            {draft.packages.map((p) => (
              <div
                className="grid items-end gap-3 border-t border-line pt-3 sm:grid-cols-2"
                key={p.id}
              >
                <Field label="Package name">
                  <Input
                    required
                    value={p.name}
                    onChange={(e) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id ? { ...p, name: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="Package price (₹)">
                  <NumberInput
                    required
                    decimals={2}
                    value={packagePrices[p.id] ?? String(p.price)}
                    onChange={(event) => {
                      const value = event.target.value;

                      setPackagePrices((prices) => ({
                        ...prices,
                        [p.id]: value,
                      }));
                      state.clear();
                    }}
                  />
                </Field>
                <div className="sm:col-span-full">
                  <DeliverablesEditor
                    value={p.deliverableSelections ?? []}
                    onChange={(items) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id
                            ? { ...p, deliverableSelections: items }
                            : x,
                        ),
                      })
                    }
                  />
                </div>
                {data.settings.packages.some((x) => x.id === p.id) && (
                  <Action to={'/estimates/new?package=' + p.id}>
                    Use in New Estimate
                  </Action>
                )}
                <Button
                  type="button"
                  className="btn"
                  onClick={() =>
                    set({
                      packages: draft.packages.filter((x) => x.id !== p.id),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </fieldset>
      <SettingsFooter state={state} label={'Save ' + title} />
    </form>
  );
}
