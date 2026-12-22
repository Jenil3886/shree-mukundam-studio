import { Link, useSearchParams } from 'react-router-dom';
import { Button, Input } from '../components/controls/Fields';
import { Heading, Panel, Rows } from '../components/ui';
import { useQuery } from '../data/directory';
import { dateLabel, nextDay } from '../data/model';

type Row = {
  id: string;
  number?: string;
  revision?: number;
  kind: string;
  name: string;
  date?: string;
  reference?: string;
  status?: string;
  source: 'workspace' | 'quotation' | 'team';
};

function recordPath(row: Row) {
  if (row.source === 'team') return '/team-payments/' + row.id;
  if (row.source === 'quotation') return '/estimates/structured/' + row.id;
  return '/documents/' + row.id;
}

export default function DocumentRegister() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, error, loading } = useQuery<{
    items: Row[];
    total: number;
    size: number;
  }>('document-register?' + new URLSearchParams({ q, page: String(page) }));
  function move(next: number) {
    setParams({ q, page: String(next) });
  }
  return (
    <>
      <Heading title="Document register" />
      <Panel>
        <form
          className="document-register-search actions"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setParams({ q: String(form.get('search') ?? '').trim() });
          }}
        >
          <Input
            key={q}
            aria-label="Search documents"
            name="search"
            defaultValue={q}
            maxLength={160}
            placeholder="Number, recipient or booking reference"
            className="min-w-0 flex-1"
          />
          <Button className="btn">Search</Button>
        </form>
        {error ? (
          <p role="alert">{error}</p>
        ) : loading || !data ? (
          <p role="status">Loading documents…</p>
        ) : (
          <>
            <Rows
              head={['Document', 'Recipient / reference', 'Issue date']}
              filtered={!!q}
              rows={data.items.map((row) => [
                <div>
                  <Link
                    className="font-semibold text-accent underline"
                    to={recordPath(row)}
                  >
                    {row.number || 'Number unavailable'}
                    {row.revision ? ' · V' + row.revision : ''}
                  </Link>
                  <p className="text-xs text-muted">
                    {row.kind}
                    {row.status ? ' · ' + row.status : ''}
                  </p>
                </div>,
                <div>
                  {row.name}
                  {row.reference && (
                    <p className="text-xs text-muted">{row.reference}</p>
                  )}
                </div>,
                row.date && nextDay(row.date) ? dateLabel(row.date) : '—',
              ])}
              emptyLabel="No issued documents."
            />
            {data.total > data.size && (
              <div
                className="record-pagination actions"
                aria-label="Document pagination"
              >
                <Button
                  type="button"
                  disabled={page === 1}
                  onClick={() => move(page - 1)}
                >
                  Previous
                </Button>
                <span>
                  Page {page} of {Math.ceil(data.total / data.size)}
                </span>
                <Button
                  type="button"
                  disabled={page * data.size >= data.total}
                  onClick={() => move(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
