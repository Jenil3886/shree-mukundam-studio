import { NumberInput } from './controls/NumberInput';
import { Checkbox, Input, Button } from './controls/Fields';
import { useState } from 'react';
import { Field } from './ui';
import { uid, type DeliverableSelection } from '../data/model';
import {
  deliverableOptions,
  durationLabel,
  newDeliverable,
} from '../data/deliverables';

export function DeliverablesEditor({
  value,
  onChange,
}: {
  value: DeliverableSelection[];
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
        entry.id === item.id ? { ...entry, [key]: text } : entry,
      ),
    );
  }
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
              : [
                  ['quantity', 'Quantity'],
                  ['duration', durationLabel(kind)],
                ];
        return (
          <fieldset className="deliverable-option stack" key={kind}>
            <label className="flex items-center gap-2">
              <Checkbox
                checked={!!item}
                onChange={(e) => {
                  if (e.target.checked)
                    onChange([
                      ...value,
                      remembered.find((entry) => entry.kind === kind) ??
                        newDeliverable(kind, uid()),
                    ]);
                  else if (item) {
                    setRemembered((old) => [
                      ...old.filter((entry) => entry.kind !== kind),
                      item,
                    ]);
                    onChange(value.filter((entry) => entry.id !== item.id));
                  }
                }}
              />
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
                        value={item[key] ?? ''}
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
            <Button
              type="button"
              className="btn"
              onClick={() =>
                onChange(value.filter((entry) => entry.id !== item.id))
              }
            >
              Remove
            </Button>
          </div>
        ))}
      <Button
        type="button"
        className="btn"
        onClick={() =>
          onChange([...value, { id: uid(), kind: 'Custom', name: '' }])
        }
      >
        Add custom deliverable
      </Button>
      <p className="text-sm">
        Details are optional. Include units in durations and album sizes.
      </p>
    </div>
  );
}
