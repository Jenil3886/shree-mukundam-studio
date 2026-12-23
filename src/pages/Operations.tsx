import { useState } from 'react';
import { Link } from 'react-router-dom';
import { businessDay, useQuery } from '../data/directory';
import { Panel, Rows } from '../components/ui';
type Group = 'deadlines' | 'members' | 'backlog' | 'work';
export type Work = {
  counts?: Record<Group | 'overdue' | 'hold' | 'review' | 'today', number>;
  deliveries?: { name: string; client: string; stage: string; id: string }[];
  active: number;
  backlog: { id: string; name: string; stage: string }[];
  work: {
    id: string;
    name: string;
    role: string;
    member?: string;
    today: boolean;
  }[];
  pending: number;
  vacant: number;
  bookings: number;
  members: { id: string; name: string; status: string; count: number }[];
  deadlines: { id: string; name: string; due: string }[];
};
export function useOperations() {
  const [pages, set] = useState<Partial<Record<Group, number>>>({});
  const params = new URLSearchParams();
  for (const [key, page] of Object.entries(pages))
    if (page) params.set(key, String(page));
  const query = useQuery<Work>('dashboard?view=summary&' + params);
  return {
    data: query.data,
    error: query.error,
    loading: query.loading,
    pages,
    go: (group: Group, page: number) =>
      set((old) => ({ ...old, [group]: page })),
  };
}
export function Operations({
  data,
  error,
  go,
  pages,
  loading,
}: ReturnType<typeof useOperations>) {
  if (!data) return <p>{error || 'Loading schedule…'}</p>;
  const today = businessDay();
  const counts = data.counts;
  const pager = (group: Group) => {
    const page = pages[group] || 1;
    const total = counts?.[group] || 0;
    if (page === 1 && total <= 25) return null;
    return (
      <div className="actions">
        <button
          className="btn"
          disabled={loading || page === 1}
          onClick={() => go(group, page - 1)}
        >
          Previous
        </button>
        <span>{page}</span>
        <button
          className="btn"
          disabled={loading || page * 25 >= total}
          onClick={() => go(group, page + 1)}
        >
          Next
        </button>
      </div>
    );
  };
  return (
    <div className="report-pair">
      <Panel
        title={'Editing · ' + data.active + ' active'}
        action={
          <Link className="btn" to="/delivery?new=1">
            New job
          </Link>
        }
      >
        <p>
          {counts?.overdue} overdue ·{' '}
          {(counts?.deadlines ?? 0) - (counts?.overdue ?? 0)} upcoming deadlines
        </p>
        <div className="max-h-56 overflow-auto">
          <Rows
            head={['Job', 'Next deadline']}
            rows={data.deadlines.map((d) => [
              <Link to={'/delivery/' + d.id}>{d.name}</Link>,
              <span className={d.due < today ? 'text-danger' : ''}>
                {d.due}
              </span>,
            ])}
            emptyLabel="No delivery deadlines."
          />
        </div>
        {pager('deadlines')}
        <details
          onToggle={(e) => {
            if (e.currentTarget.open && !pages['backlog']) go('backlog', 1);
          }}
        >
          <summary>
            {counts?.hold} on hold · {counts?.review} under review · All open
            jobs
          </summary>
          <div className="max-h-56 overflow-auto">
            <Rows
              head={['Job', 'Stage']}
              rows={data.backlog.map((j) => [
                <Link to={'/delivery/' + j.id}>{j.name}</Link>,
                j.stage,
              ])}
            />
          </div>
          {pager('backlog')}
        </details>
      </Panel>
      <Panel
        title={'Crew · ' + data.pending + ' open assignments'}
        action={
          <Link className="btn" to="/assignments">
            Plan work
          </Link>
        }
      >
        <p>
          {data.bookings} confirmed bookings · {data.vacant} unassigned
        </p>
        <div className="max-h-56 overflow-auto">
          <Rows
            head={['Member', 'Today · IST', 'Open work']}
            rows={data.members.map((m) => [
              <Link to={'/team-members/' + m.id}>{m.name}</Link>,
              m.status,
              m.count,
            ])}
          />
        </div>
        {pager('members')}
        <details
          onToggle={(e) => {
            if (e.currentTarget.open && !pages['work']) go('work', 1);
          }}
        >
          <summary>{counts?.today} scheduled today · All open work</summary>
          <div className="max-h-56 overflow-auto">
            <Rows
              head={['Project', 'Role', 'Member']}
              rows={data.work.map((w) => [
                <Link to={'/assignments/' + w.id}>
                  {w.name}
                  {w.today ? ' · Today' : ''}
                </Link>,
                w.role,
                w.member || 'Unassigned',
              ])}
            />
          </div>
          {pager('work')}
        </details>
      </Panel>
    </div>
  );
}
type Feed = {
  items: {
    _id: string;
    timestamp: string;
    action: string;
    documentNumber?: string;
    crew?: {
      estimateId: string;
      number?: string;
      version: number;
      positions: number;
    };
    projectId?: string;
    actor: string;
    result: string;
  }[];
  more: boolean;
};
export function BusinessActivity({ compact = false }: { compact?: boolean }) {
  const [page, setPage] = useState(1),
    [category, setCategory] = useState('all');
  const { data, error, loading, reload } = useQuery<Feed>(
    'business-activity?page=' + page + '&category=' + category,
  );
  return (
    <Panel
      title="Recent business activity"
      action={
        compact ? (
          <Link to="/activity-log?business=1">View history ↗</Link>
        ) : (
          <button className="btn" onClick={reload}>
            Refresh
          </button>
        )
      }
    >
      {!compact && (
        <div className="activity-filter flex flex-wrap gap-2">
          {['all', 'billing', 'editing', 'assignment', 'team'].map((k) => (
            <button
              className="btn capitalize"
              key={k}
              aria-pressed={category === k}
              onClick={() => {
                setPage(1);
                setCategory(k);
              }}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      {loading || !data ? (
        <p>{error || 'Loading activity…'}</p>
      ) : (
        <Rows
          head={['When', 'Action', 'Account', 'Result']}
          rows={data.items.slice(0, compact ? 5 : 20).map((e) => [
            new Date(e.timestamp).toLocaleString('en-IN'),
            e.crew ? (
              <Link
                className="text-accent underline"
                to={
                  e.projectId
                    ? '/bookings/' + e.projectId + '?tab=crew'
                    : '/estimates/' + e.crew.estimateId
                }
              >
                {e.projectId ? 'Vacancies opened' : 'Crew requirements saved'} ·{' '}
                {e.crew.number || 'Estimate'} V{e.crew.version} ·{' '}
                {e.crew.positions} positions
              </Link>
            ) : (
              <>
                {e.action.replaceAll('.', ' · ')}
                {e.documentNumber && (
                  <Link
                    className="block text-accent underline"
                    to={
                      '/documents?' +
                      new URLSearchParams({ q: e.documentNumber })
                    }
                  >
                    {e.documentNumber}
                  </Link>
                )}
              </>
            ),
            e.actor,
            e.result,
          ])}
        />
      )}
      {!compact && (
        <div className="flex items-center gap-3">
          <button
            className="btn"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          {page}
          <button
            className="btn"
            disabled={!data?.more}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </Panel>
  );
}
