import type { DeliverableSelection } from '../data/model';
import { deliverableOptions } from '../data/deliverables';
import { Button, Checkbox, Input } from './controls/Fields';
import { NumberInput } from './controls/NumberInput';

type Kind = (typeof deliverableOptions)[number];
type Props = {
  value: DeliverableSelection[];
  update: (
    item: DeliverableSelection,
    key: keyof DeliverableSelection,
    text: string,
  ) => void;
  toggle: (kind: Kind) => void;
  addCustom: () => void;
  remove: (item: DeliverableSelection) => void;
};

export function DeliverablesGrid({
  value,
  update,
  toggle,
  addCustom,
  remove,
}: Props) {
  return (
    <div className="estimate-outputs">
      <ul className="output-grid" aria-label="Deliverables">
        {deliverableOptions.map((kind) => {
          const label =
            (
              {
                'Full Video': 'Full Function Videos',
                Reels: 'Instagram Reels',
                'Edited Photos': 'Edited Photographs',
                'Photo Album': 'Wedding Album',
              } as Partial<Record<Kind, string>>
            )[kind] ?? kind;
          const item = value.find((entry) => entry.kind === kind);
          if (kind === 'Short Video' && !item) return null;
          return (
            <li className="output-item" key={kind}>
              <div className="output-row">
                <label>
                  <Checkbox checked={!!item} onChange={() => toggle(kind)} />
                  {label}
                </label>
                {item &&
                  ![
                    'Raw Data',
                    'Wedding Cinematic Film',
                    'Full Video',
                  ].includes(kind) &&
                  (kind === 'Edited Photos' ? (
                    <Input
                      aria-label="Photo count"
                      placeholder="300–400"
                      value={item.photoCount ?? ''}
                      onChange={(e) =>
                        update(item, 'photoCount', e.target.value)
                      }
                    />
                  ) : (
                    <NumberInput
                      aria-label={kind + ' quantity'}
                      min={1}
                      placeholder="1"
                      value={item.quantity ?? ''}
                      onChange={(e) => update(item, 'quantity', e.target.value)}
                      onBlur={(e) => {
                        if (!e.currentTarget.value && item.quantity === '')
                          update(item, 'quantity', '1');
                      }}
                    />
                  ))}
              </div>
              {item &&
                [
                  'Highlight Film',
                  'Short Video',
                  'Wedding Cinematic Film',
                  'Full Video',
                ].includes(kind) && (
                  <div className="grid min-w-0 gap-2 p-2 sm:grid-cols-2">
                    {kind !== 'Full Video' && (
                      <label className="text-sm">
                        Duration
                        <Input
                          aria-label={kind + ' duration'}
                          placeholder="e.g. 60 seconds"
                          maxLength={160}
                          value={item.duration ?? ''}
                          onChange={(e) =>
                            update(item, 'duration', e.target.value)
                          }
                        />
                      </label>
                    )}
                    {kind === 'Full Video' && (
                      <label className="text-sm">
                        Function coverage
                        <Input
                          aria-label="Full Video function coverage"
                          placeholder="e.g. Reception"
                          maxLength={160}
                          value={item.functionCoverage ?? ''}
                          onChange={(e) =>
                            update(item, 'functionCoverage', e.target.value)
                          }
                        />
                      </label>
                    )}
                    {(kind !== 'Highlight Film' || item.resolution) && (
                      <label className="text-sm">
                        Resolution
                        <select
                          aria-label={kind + ' resolution'}
                          className="input w-full"
                          value={item.resolution ?? ''}
                          onChange={(e) =>
                            update(item, 'resolution', e.target.value)
                          }
                        >
                          <option value="">Not specified</option>
                          <option>Full HD</option>
                          <option>4K</option>
                        </select>
                      </label>
                    )}
                  </div>
                )}
            </li>
          );
        })}
      </ul>
      {value
        .filter((item) => item.kind === 'Photo Album')
        .map((item) => (
          <div className="album-details" key={item.id}>
            <label>
              Size
              <Input
                aria-label="Album size"
                placeholder="12×18"
                value={item.size ?? ''}
                onChange={(e) => update(item, 'size', e.target.value)}
              />
            </label>
            <label>
              Pages
              <Input
                aria-label="Album page count"
                inputMode="numeric"
                placeholder="–"
                value={item.pages ?? ''}
                onChange={(e) => update(item, 'pages', e.target.value)}
              />
            </label>
          </div>
        ))}
      {value
        .filter((item) => item.kind === 'Custom')
        .map((item, index) => (
          <div className="output-custom" key={item.id}>
            <Input
              aria-label={'Custom deliverable ' + (index + 1)}
              placeholder="Custom deliverable"
              value={item.name ?? ''}
              onChange={(e) => update(item, 'name', e.target.value)}
            />
            <Button
              type="button"
              className="estimate-text-action"
              aria-label={'Remove custom deliverable ' + (index + 1)}
              onClick={() => remove(item)}
            >
              Remove
            </Button>
          </div>
        ))}
      <Button
        type="button"
        className="estimate-text-action mt-1"
        onClick={addCustom}
      >
        Add Custom Deliverable
      </Button>
    </div>
  );
}
