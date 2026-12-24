import { useEffect, useRef, useState } from 'react';
import { studioRequest } from '../data/api';
import { useQuery } from '../data/directory';
import { Combobox, Option } from '../components/controls';
import { Button } from '../components/controls/Fields';
import { csv } from '../components/ui';

export function FinanceOptions({
  value,
  change,
  who = '',
  expense = false,
}: {
  value: string;
  change: (v: string) => void;
  who?: string;
  expense?: boolean;
}) {
  const [query, setQuery] = useState(''),
    [term, commit] = useState(''),
    [page, turn] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      commit(query);
      turn(1);
    }, 200);
    return () => clearTimeout(t);
  }, [query]);
  type Item = { id: string; name: string; kind: string; description: string };
  const { loading, error, data, reload } = useQuery<{
    items: Item[];
    selected?: Item;
    more: boolean;
  }>(
    'billing?' +
      new URLSearchParams({
        view: 'options',
        who,
        q: term,
        page: String(page),
        selected: value.replace(/^job:/, ''),
      }),
  );
  const options = new Map<string, string>();
  for (const item of [...(data?.items ?? []), data?.selected])
    if (item)
      options.set(
        expense && item.kind === 'Editing' ? 'job:' + item.id : item.id,
        expense ? item.description : item.name,
      );
  return (
    <>
      <Combobox
        aria-label={expense ? 'Linked project' : 'Project'}
        value={value}
        onValueChange={change}
        onSearch={setQuery}
        more={
          <div className="actions">
            {page > 1 && (
              <Button
                type="button"
                disabled={loading}
                onClick={() => turn(page - 1)}
              >
                Previous
              </Button>
            )}
            {data?.more && (
              <Button
                type="button"
                disabled={loading}
                onClick={() => turn(page + 1)}
              >
                Next
              </Button>
            )}
          </div>
        }
      >
        <Option value="">{expense ? 'General Studio Overhead' : 'All'}</Option>
        {[...options].map(([id, label]) => (
          <Option key={id} value={id}>
            {label}
          </Option>
        ))}
      </Combobox>
      {error && (
        <Button type="button" onClick={reload}>
          Retry projects
        </Button>
      )}
      {expense && value && (
        <p className="text-sm text-muted" aria-live="polite">
          {options.get(value)}
        </p>
      )}
    </>
  );
}

type Cells = (string | number)[][];
export function ExportPages<T extends { revision: number }>({
  url,
  name,
  head,
  read,
  footer,
  disabled,
}: {
  url: string;
  name: string;
  head: string[];
  read: (page: T) => { rows: Cells; total: number };
  footer?: (page: T) => Cells;
  disabled?: boolean;
}) {
  const [error, fail] = useState(''),
    [busy, set] = useState(false);
  const ref = useRef<AbortController | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  async function download() {
    if (ref.current) return;
    const c = new AbortController();
    ref.current = c;
    set(true);
    fail('');
    try {
      const rows: Cells = [];
      const params = new URLSearchParams(url.split('?')[1]);
      let revision: number | undefined;
      for (let i = 1; ; i++) {
        params.set('page', String(i));
        const response = await studioRequest<T>(
          'billing?' + params,
          undefined,
          c.signal,
        );
        if (c.signal.aborted) return;
        revision ??= response.revision;
        const part = read(response);
        if (
          revision !== response.revision ||
          (!part.rows.length && rows.length < part.total)
        )
          throw new Error('Data changed. Refresh before exporting.');
        rows.push(...part.rows);
        if (rows.length >= part.total) {
          csv(name, [head, ...rows, ...(footer?.(response) ?? [])]);
          break;
        }
      }
    } catch (e) {
      if (!c.signal.aborted)
        fail(e instanceof Error ? e.message : 'Could not export.');
    } finally {
      ref.current = null;
      set(false);
    }
  }
  return (
    <>
      <Button className="btn" disabled={busy || disabled} onClick={download}>
        {busy ? 'Exporting…' : 'Export CSV'}
      </Button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
