import { useState } from 'react';
import { Combobox, Option } from './controls';
import { Button, Input } from './controls/Fields';
import { NumberInput } from './controls/NumberInput';
import { numericDraftError } from '../data/numericInput';
import {
  crewRoles,
  crewTotal,
  crewTextRows,
  customError,
  missingCoverage,
  maxQuantity,
  type CrewRequirement,
} from '../data/crew';
import type { Shoot } from '../data/model';

function Quantity({
  name,
  value,
  change,
}: {
  name: string;
  value: number;
  change: (value: number) => void;
}) {
  const [invalid, setInvalid] = useState<string>();
  const error =
    invalid === undefined
      ? ''
      : numericDraftError(invalid, { max: maxQuantity }) || 'Enter a quantity.';
  function set(next: number) {
    setInvalid(undefined);
    change(next);
  }
  return (
    <div className="crew-quantity">
      <div className="crew-stepper">
        <Button
          type="button"
          aria-label={'Decrease ' + name}
          disabled={!value}
          onClick={() => set(value - 1)}
        >
          −
        </Button>
        <NumberInput
          aria-label={name + ' quantity'}
          min={0}
          max={maxQuantity}
          required
          value={invalid ?? String(value)}
          aria-invalid={!!error}
          onChange={(e) => {
            const text = e.target.value;
            if (!text || numericDraftError(text, { max: maxQuantity }))
              setInvalid(text);
            else set(Number(text));
          }}
        />
        <Button
          type="button"
          aria-label={'Increase ' + name}
          disabled={value >= maxQuantity}
          onClick={() => set(value + 1)}
        >
          +
        </Button>
      </div>
      {error && (
        <p className="mt-1 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function EventCrew({
  event,
  index,
  onChange,
  submitted,
  compact = false,
  packageCoverage = false,
}: {
  event: Shoot;
  index: number;
  onChange: (rows: CrewRequirement[]) => void;
  submitted: boolean;
  compact?: boolean;
  packageCoverage?: boolean;
}) {
  const rows = event.crewRequirements ?? [];
  const customs = rows.filter((r) => r.code === 'custom');
  // Preserve each input's draft (including invalid text) when another row is added or removed.
  const [keys, setKeys] = useState(() =>
    customs.map(() => crypto.randomUUID()),
  );
  const missing = missingCoverage(event.coverage, rows);
  const total = crewTotal([event]);
  function update(row: CrewRequirement, patch: Partial<CrewRequirement>) {
    if (row.code === 'custom' && patch.quantity === 0)
      setKeys(keys.filter((_, i) => customs[i] !== row));
    onChange(
      patch.quantity === 0
        ? rows.filter((r) => r !== row)
        : rows.map((r) => (r === row ? { ...r, ...patch } : r)),
    );
  }
  function add() {
    setKeys([...keys, crypto.randomUUID()]);
    onChange([...rows, { code: 'custom', label: '', quantity: 1 }]);
  }
  const codes = Object.keys(crewRoles) as (keyof typeof crewRoles)[];
  const available = codes.filter(
    (code) => !rows.some((row) => row.code === code),
  );
  const prefix = 'Event ' + (index + 1) + ' ';
  return (
    <section className="event-crew" aria-label={prefix + 'Crew Requirements'}>
      <div className="flex items-baseline gap-2">
        <h3>{packageCoverage ? 'Photography team' : 'Crew Requirements'}</h3>
        <span className="text-xs tabular-nums text-muted" aria-live="polite">
          {total} {packageCoverage ? 'selected' : 'required'}
        </span>
      </div>
      {compact && !!available.length && (
        <Combobox
          aria-label="Add crew role"
          value=""
          onValueChange={(value) => {
            const code = available.find((role) => role === value);
            if (code)
              onChange([
                ...rows,
                { code, label: crewRoles[code], quantity: 1 },
              ]);
          }}
        >
          <Option value="">Add crew role</Option>
          {available.map((code) => (
            <Option key={code} value={code}>
              {crewRoles[code]}
            </Option>
          ))}
        </Combobox>
      )}
      <div className="crew-options">
        {(compact
          ? codes.filter((code) => !available.includes(code))
          : codes
        ).map((code) => {
          const label = crewRoles[code];
          const row = rows.find((r) => r.code === code);
          return (
            <div className="crew-option" key={code}>
              <span className={row ? 'text-ink' : 'text-muted'}>{label}</span>
              <Quantity
                name={prefix + label}
                value={row?.quantity ?? 0}
                change={(quantity) => {
                  if (row) update(row, { quantity });
                  else if (quantity)
                    onChange([...rows, { code, label, quantity }]);
                }}
              />
            </div>
          );
        })}
      </div>
      {customs.map((row, i) => {
        const name = prefix + 'custom role ' + (i + 1);
        const error = submitted || row.label ? customError(rows, row) : '';
        return (
          <div key={keys[i]} className="crew-option crew-custom">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Input
                placeholder="Custom crew role"
                id={event.id + '-custom-' + i}
                aria-label={name + ' name'}
                aria-invalid={!!error}
                required
                value={row.label}
                onChange={(e) => update(row, { label: e.target.value })}
              />
            </div>
            <Button
              type="button"
              aria-label={'Remove ' + name}
              className="estimate-text-action"
              onClick={() => update(row, { quantity: 0 })}
            >
              Remove
            </Button>
            <Quantity
              name={name}
              value={row.quantity}
              change={(quantity) => update(row, { quantity })}
            />
            {error && (
              <p role="alert" className="w-full text-xs text-danger">
                {error}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button className="estimate-text-action" type="button" onClick={add}>
          Add Custom Crew Role
        </Button>
        <p role="status" className="text-xs text-muted">
          {!!missing.length && (
            <>
              No matching crew selected for {missing.join(', ')}.
              {!packageCoverage && ' You can still save this estimate.'}
            </>
          )}
        </p>
      </div>
    </section>
  );
}

export function CrewSummary({ events }: { events: Shoot[] }) {
  const total = crewTotal(events);
  if (!total) return null;
  return (
    <section className="space-y-2 border-t border-line pt-3 text-sm [overflow-wrap:anywhere]">
      <h3>{total} crew slots across events</h3>
      <p className="text-muted">
        The same person can cover multiple events when schedules allow.
      </p>
      {events.map((event, index) =>
        event.crewRequirements?.length ? (
          <div key={event.id}>
            <p className="font-medium text-ink">
              {event.name.trim() || 'Event ' + (index + 1)} ·{' '}
              {crewTotal([event])}
            </p>
            <ul className="text-muted">
              {crewTextRows(event.crewRequirements).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}
