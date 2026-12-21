import { DeliverablesGrid } from './DeliverablesGrid';
import { NumberInput } from './controls/NumberInput';
import { Checkbox, Input, Button } from './controls/Fields';
import { useState } from 'react';
import { Field } from './ui';
import { uid, type DeliverableSelection } from '../data/model';
import { deliverableOptions, newDeliverable } from '../data/deliverables';

export function DeliverablesEditor({
  value,
  onChange,
  compact = false,
}: {
  value: DeliverableSelection[];
  compact?: boolean;
  onChange: (items: DeliverableSelection[]) => void;
}) {
  const [remembered, setRemembered] = useState<DeliverableSelection[]>([]);
  function update(
    item: DeliverableSelection,
    key: keyof DeliverableSelection,
    text: string,
  ) {
    onChange(
      value.map((entry) =>
        entry.id === item.id
          ? {
              ...entry,
              [key]: key === 'resolution' && !text ? undefined : text,
              ...(['duration', 'resolution', 'functionCoverage'].includes(
                key,
              ) && { specificationsConfirmed: true as const }),
            }
          : entry,
      ),
    );
  }
  function toggle(kind: (typeof deliverableOptions)[number]) {
    const item = value.find((entry) => entry.kind === kind);
    if (item) {
      setRemembered((old) => [
        ...old.filter((entry) => entry.kind !== kind),
        item,
      ]);
      onChange(value.filter((entry) => entry.id !== item.id));
    } else {
      onChange([
        ...value,
        remembered.find((entry) => entry.kind === kind) ??
          newDeliverable(kind, uid()),
      ]);
    }
  }
  function addCustom() {
    onChange([...value, { id: uid(), kind: 'Custom', name: '' }]);
  }
  function remove(item: DeliverableSelection) {
    onChange(value.filter((entry) => entry.id !== item.id));
  }
  if (compact)
    return (
      <DeliverablesGrid {...{ value, update, toggle, addCustom, remove }} />
    );
  return (
    <div className="stack">
      {deliverableOptions.map((kind) => {
        const item = value.find((entry) => entry.kind === kind);
        const fields: [keyof DeliverableSelection, string][] =
          kind === 'Edited Photos'
            ? [['photoCount', 'Photo count (e.g. 300–400)']]
            : kind === 'Photo Album'
              ? [
                  ['quantity', 'Quantity'],
                  ['size', 'Size (e.g. 12×18 inches)'],
                  ['pages', 'Page count'],
                ]
              : [['quantity', 'Quantity']];
        return (
          <fieldset className="deliverable-option stack" key={kind}>
            <label className="flex items-center gap-2">
              <Checkbox checked={!!item} onChange={() => toggle(kind)} />
              {kind}
            </label>
            {item && (
              <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {fields.map(([key, label]) => (
                  <Field key={key} label={label}>
                    {key === 'quantity' ? (
                      <NumberInput
                        min={1}
                        placeholder="1"
                        value={item.quantity ?? ''}
                        onChange={(e) => update(item, key, e.target.value)}
                        onBlur={(e) => {
                          if (!e.currentTarget.value && item.quantity === '')
                            update(item, key, '1');
                        }}
                      />
                    ) : (
                      <Input
                        value={
                          typeof item[key] === 'string' ? String(item[key]) : ''
                        }
                        onChange={(e) => update(item, key, e.target.value)}
                      />
                    )}
                  </Field>
                ))}
              </div>
            )}
          </fieldset>
        );
      })}
      {value
        .filter((item) => item.kind === 'Custom')
        .map((item) => (
          <div key={item.id} className="flex items-end gap-3">
            <Field label="Custom deliverable">
              <Input
                value={item.name ?? ''}
                onChange={(e) => update(item, 'name', e.target.value)}
              />
            </Field>
            <Button type="button" className="btn" onClick={() => remove(item)}>
              Remove
            </Button>
          </div>
        ))}
      <Button type="button" className="btn" onClick={addCustom}>
        Add custom deliverable
      </Button>
    </div>
  );
}
