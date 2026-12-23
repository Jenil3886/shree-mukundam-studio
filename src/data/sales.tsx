import { useEffect, useState, useEffectEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { studioRequest } from './api';
import type { Client } from './model';
import { useStudio } from './store';
import { Button } from '../components/controls/Fields';
import { Combobox, Option } from '../components/controls';

export function salesPath(path: string, search: string) {
  if (/^\/documents\/[^/]+$/i.test(path))
    return path.slice(1) + '?view=preview';
  const p = new URLSearchParams(search),
    q = new URLSearchParams();
  const copy = (...keys: string[]) => {
    for (const k of keys) {
      const value = p.get(k);
      if (value) q.set(k, value);
    }
  };
  path = path.replace(/^\/(enquiries|bookings|estimates)(?=\/|$)/i, (s) =>
    s.toLowerCase(),
  );
  if (/^\/bookings\/[^/]+$/i.test(path)) copy('tab');
  else if (path === '/bookings') copy('q', 'page');
  else if (path === '/enquiries')
    copy('q', 'page', 'filter', 'lead', 'status', 'followup');
  else if (path === '/estimates') copy('q', 'page', 'filter');
  else {
    const match = /^\/estimates\/(structured\/)?([^/]+)(\/edit)?$/i.exec(path);
    if (!match || match[2].toLowerCase() === 'packages') return '';
    if (match[2].toLowerCase() !== 'new') q.set('id', match[2]);
    else copy('client', 'lead');
    if (match[1]) q.set('structured', '1');
    else {
      if (match[3]) q.set('edit', '1');
      const ver = p.get(match[3] ? 'reconcile' : 'version');
      if (ver) q.set('version', ver);
      copy('package');
    }
    return 'sales/estimate' + (q.size ? '?' + q : '');
  }
  return 'sales' + path + '?' + q;
}
export function useSalesList(all: string) {
  const [params, set] = useSearchParams();
  const { total = 0 } = useStudio();
  const page = Number(params.get('page') || 1);
  const update = (values: Record<string, string>, replace = true) => {
    const next = new URLSearchParams(params);
    next.delete('lead');
    next.delete('page');
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    set(next, { replace });
  };
  return {
    update,
    query: params.get('q') || '',
    filter: params.get('filter') || all,
    setQuery: (q: string) => update({ q }),
    setFilter: (filter: string) =>
      update({ filter: filter === all ? '' : filter }),
    pager: (page > 1 || total > 25) && (
      <div className="actions">
        <Button
          disabled={page <= 1}
          onClick={() => update({ page: String(page - 1) }, false)}
        >
          Previous
        </Button>
        {page} / {Math.max(1, Math.ceil(total / 25))}
        <Button
          disabled={page * 25 >= total}
          onClick={() => update({ page: String(page + 1) }, false)}
        >
          Next
        </Button>
      </div>
    ),
  };
}

export function ClientPicker({
  value,
  label,
  empty,
  create,
  required,
  name,
  onChange,
}: {
  value: string;
  label: string;
  empty: string;
  create?: () => void;
  required?: boolean;
  name?: string;
  onChange: (item?: Client) => void;
}) {
  const [term, search] = useState(''),
    [cursor, more] = useState(''),
    [attempt, retry] = useState(0);
  const [items, receive] = useState<Client[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [error, fail] = useState('');
  const [busy, loading] = useState(false);
  const [opened, open] = useState(false);
  const selected = useEffectEvent(() =>
    create && value === 'new' ? '' : value,
  );
  useEffect(() => {
    if (!opened && !selected()) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        const p = new URLSearchParams({ q: term });
        if (cursor) p.set('after', cursor);
        if (selected()) p.set('selected', selected());
        loading(true);
        fail('');
        studioRequest<{
          items: Client[];
          selected?: Client;
          next: string | null;
        }>('clients/options?' + p, undefined, controller.signal)
          .then((result) => {
            if (controller.signal.aborted) return;
            receive((previous) =>
              Array.from(
                new Map(
                  [
                    ...(cursor ? previous : []),
                    ...result.items,
                    ...(result.selected ? [result.selected] : []),
                  ].map((c) => [c.id, c]),
                ).values(),
              ),
            );
            setNext(result.next);
          })
          .catch(() => {
            if (!controller.signal.aborted) fail('Could not load clients.');
          })
          .finally(() => {
            if (!controller.signal.aborted) loading(false);
          });
      },
      term ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, cursor, attempt, opened]);
  return (
    <>
      <Combobox
        required={required}
        aria-label={label}
        name={name}
        value={value}
        onSearch={(q) => {
          open(true);
          if (q !== term) {
            receive((old) => old.filter((c) => c.id === value));
            setNext(null);
          }
          search(q);
          more('');
        }}
        more={
          next && !busy ? (
            <Button type="button" onClick={() => more(next)}>
              More clients
            </Button>
          ) : null
        }
        onValueChange={(id) =>
          create && id === 'new'
            ? create()
            : onChange(items.find((c) => c.id === id))
        }
      >
        <Option value="">{empty}</Option>
        {create && <Option value="new">+ Create new client</Option>}
        {items.map((c) => (
          <Option key={c.id} value={c.id}>
            {[c.name, c.phone].filter(Boolean).join(' · ')}
          </Option>
        ))}
      </Combobox>
      {error && (
        <span role="alert">
          {error}
          <Button type="button" onClick={() => retry((n) => n + 1)}>
            Retry
          </Button>
        </span>
      )}
    </>
  );
}
