import { useState, useEffect } from 'react';
import type { Shoot } from '../data/model';
import { useQuery } from '../data/directory';
import { Combobox, Option } from './controls';
type OptionRow = { id: string; title: string };
export type Project = OptionRow & {
  kind: 'booking' | 'shoot';
  events: Shoot[];
};
export function ProjectPicker({
  value,
  onValueChange,
  active = false,
  onSelect,
}: {
  value: string;
  onValueChange: (id: string) => void;
  active?: boolean;
  onSelect?: (project?: Project) => void;
}) {
  const [query, change] = useState(''),
    [term, search] = useState(''),
    [page, turn] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => {
      search(query);
      turn(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);
  const params = new URLSearchParams({ q: term, page: String(page) });
  if (value) params.set('id', value);
  if (active) params.set('active', '1');
  const result = useQuery<{
    items: OptionRow[];
    selected?: Project;
    more: boolean;
  }>('operations/projects?' + params);
  const selected = result.data?.selected;
  useEffect(() => {
    if (selected?.id === value) onSelect?.(selected);
  }, [selected, value, onSelect]);
  const items = new Map((result.data?.items || []).map((o) => [o.id, o.title]));
  if (selected) items.set(selected.id, selected.title);
  return (
    <>
      <Combobox
        aria-label={active ? 'Booking or standalone shoot' : 'Project'}
        required={active}
        value={value}
        onValueChange={(v) => {
          onSelect?.(undefined);
          onValueChange(v);
        }}
        onSearch={change}
        more={
          page > 1 || result.data?.more ? (
            <div className="actions">
              {page > 1 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => turn(page - 1)}
                >
                  Previous
                </button>
              )}
              {result.data?.more && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => turn(page + 1)}
                >
                  Next
                </button>
              )}
            </div>
          ) : null
        }
      >
        <Option value="">{active ? 'Choose a project' : 'All'}</Option>
        {[...items].map(([id, title]) => (
          <Option key={id} value={id}>
            {title}
          </Option>
        ))}
      </Combobox>
      {result.error && (
        <span role="alert">
          {result.error}{' '}
          <button type="button" onClick={result.reload}>
            Retry
          </button>
        </span>
      )}
    </>
  );
}
