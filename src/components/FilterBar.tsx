import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { FilterDrawer, type Filter, type Values } from './FilterDrawer';
import WorkspaceIcon from './WorkspaceIcon';
import { dateLabel } from '../data/model';
import './filters.css';

export function choice(
  key: string,
  label: string,
  values: string[],
  display = (v: string) => v,
  searchable = false,
): Filter {
  return {
    key,
    label,
    searchable,
    options: [...new Set(values.filter(Boolean))].map((value) => ({
      value,
      label: display(value),
    })),
  };
}
export function namedChoice(
  key: string,
  label: string,
  items: { id: string; name: string }[],
): Filter {
  return {
    key,
    label,
    searchable: true,
    options: items.map(({ id, name }) => ({ value: id, label: name })),
  };
}
export function range(from = 'From', to = 'To'): Filter[] {
  return [
    { key: 'from', label: from, date: true },
    { key: 'to', label: to, date: true },
  ];
}
export function updateQuery(params: URLSearchParams, patch: Values) {
  const next = new URLSearchParams(params);
  next.delete('page');
  for (const [k, v] of Object.entries(patch))
    if (v) next.set(k, v);
    else next.delete(k);
  return next;
}
type Props = {
  label?: string;
  placeholder?: string;
  values: Values;
  fields?: Filter[];
  onChange: (patch: Values) => void;
  maxLength?: number;
};
export function SearchBox({
  label,
  placeholder,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  const [text, setText] = useState(value);
  const [previous, setPrevious] = useState(value);
  if (previous !== value) {
    setPrevious(value);
    setText(value);
  }
  const commit = useEffectEvent(onChange);
  useEffect(() => {
    const q = text.trim();
    if (q === value) return;
    const timer = setTimeout(() => commit(q), 300);
    return () => clearTimeout(timer);
  }, [text, value]);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="list-search">
      <WorkspaceIcon
        name="search"
        className="pointer-events-none absolute left-3 size-4 text-muted"
      />
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute right-0 grid size-9 place-items-center text-muted hover:text-ink"
          onClick={() => {
            setText('');
            if (value) onChange('');
            input.current?.focus();
          }}
        >
          <WorkspaceIcon name="close" className="size-4" />
        </button>
      )}
    </div>
  );
}

export function FilterBar({
  label,
  placeholder,
  values,
  fields = [],
  onChange,
  maxLength,
}: Props) {
  const [open, show] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const active = fields.filter((f) => values[f.key]);
  function update(patch: Values) {
    if (Object.keys(patch).some((k) => patch[k] !== (values[k] || '')))
      onChange(patch);
  }
  return (
    <div className="list-tools">
      <div className="flex min-w-0 items-center gap-2">
        {label && (
          <SearchBox
            label={label}
            placeholder={placeholder || label}
            value={values.q || ''}
            maxLength={maxLength}
            onChange={(q) => update({ q })}
          />
        )}
        {fields.some((f) => !f.hidden) && (
          <button
            type="button"
            ref={anchor}
            className="btn shrink-0 gap-2 aria-expanded:border-focus"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => show(true)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M3 7h4m5 0h9M3 17h9m5 0h4" />
              <circle cx="9.5" cy="7" r="2.5" />
              <circle cx="14.5" cy="17" r="2.5" />
            </svg>
            Filters
            {active.length > 0 && (
              <span className="rounded-full bg-selected px-1.5 text-xs text-selected-ink">
                {active.length}
              </span>
            )}
          </button>
        )}
      </div>
      {open && (
        <FilterDrawer
          fields={fields}
          anchor={anchor}
          values={values}
          onClosed={() => show(false)}
          apply={update}
        />
      )}
      {active.length > 0 && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 pt-2">
          {active.map((f) => {
            const v = values[f.key];
            const text =
              f.label +
              ' · ' +
              (f.date && Number.isFinite(Date.parse(v + 'T00:00:00Z'))
                ? dateLabel(v)
                : f.options?.find((o) => o.value === v)?.label || v);
            return (
              <button
                type="button"
                key={f.key}
                className="inline-flex min-h-8 max-w-full items-center gap-2 rounded-md bg-selected px-2 text-xs text-selected-ink"
                aria-label={'Remove ' + text}
                onClick={() => {
                  const patch: Values = { [f.key]: '' };
                  for (const child of fields)
                    if (child.parent === f.key) patch[child.key] = '';
                  update(patch);
                }}
              >
                <span className="truncate">{text}</span>
                <WorkspaceIcon name="close" className="size-3.5 shrink-0" />
              </button>
            );
          })}
          <button
            type="button"
            className="min-h-8 px-2 text-sm font-medium text-accent hover:underline"
            onClick={() =>
              update({
                q: '',
                ...Object.fromEntries(fields.map((f) => [f.key, ''])),
              })
            }
          >
            Clear All
          </button>
        </div>
      )}
    </div>
  );
}
