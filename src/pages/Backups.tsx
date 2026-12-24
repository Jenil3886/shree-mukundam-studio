import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiUrl, postJson, requestJson } from '../data/request';
import Icon from '../components/WorkspaceIcon';
import { Dialog } from '../components/ui';
import './backups.css';

type Archive = {
  id: string;
  name: string;
  token: string;
  location: number;
  created: string;
  size: number;
  state: string;
  checked?: string;
  collections?: number;
  documents?: number;
  canVerify: boolean;
  canDelete: boolean;
  reason: string;
  requiresOverride?: boolean;
  lastVerified?: boolean;
  history: { at: string; kind: string }[];
};
type Plan = { frequency: string; time: string; day: string; location: number };
type Inventory = {
  items: Archive[];
  destinations: {
    name: string;
    path: string;
    type: string;
    count: number;
    bytes: number;
    latest?: string;
    available?: number;
    accessible: boolean;
  }[];
  summary: {
    count: number;
    verified: number;
    issues: number;
    bytes: number;
    lastSuccess?: string;
    lastFailure?: string;
    latestCheck?: string;
    status: string;
  };
  ready: boolean;
  busy?: string;
  minimum: number;
  days: number;
  protectLast: boolean;
  plan: Plan;
};
const base = '/workspace/backups';
const options = {
  checkSession: true,
  recheckOnFailure: false,
  timeout: 300000,
};
const when = (s?: string) =>
  s
    ? new Date(s).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';
function size(n?: number) {
  if (n === undefined) return '—';
  const i = Math.min(4, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)));
  return (
    (n / 1024 ** i).toLocaleString(undefined, { maximumFractionDigits: 2 }) +
    ' ' +
    ['B', 'KiB', 'MiB', 'GiB', 'TiB'][i]
  );
}
function Schedule({
  data,
  save,
  disabled,
  savePolicy,
}: {
  data: Inventory;
  save: (plan: Plan) => void;
  disabled: boolean;
  savePolicy: (value: object) => void;
}) {
  const [plan, set] = useState(data.plan);
  const [minimum, min] = useState(data.minimum);
  const [days, age] = useState(data.days);
  const [protectLast, protect] = useState(data.protectLast);
  return (
    <details className="bk-section">
      <summary>
        <Icon name="calendar" />
        Schedule and retention <span>Off</span>
      </summary>
      <p>
        Keep at least {data.minimum} distinct verified backups.{' '}
        {data.days
          ? 'Protect archives for ' + data.days + ' days.'
          : 'No additional age restriction.'}{' '}
        Changes apply immediately after saving. Automatic deletion is off.
      </p>
      <form
        className="bk-controls"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fields = new FormData(form);
          savePolicy({
            minimum,
            days,
            protectLast,
            password: fields.get('password'),
          });
          form.reset();
        }}
      >
        <label>
          Minimum verified backups
          <input
            aria-label="Minimum verified backups"
            type="number"
            min="0"
            max="100"
            required
            value={minimum}
            onChange={(e) => min(Number(e.target.value))}
          />
        </label>
        <label>
          Retention days
          <input
            aria-label="Retention days"
            type="number"
            min="0"
            max="36500"
            required
            value={days}
            onChange={(e) => age(Number(e.target.value))}
          />
        </label>
        <label>
          <span>
            <input
              type="checkbox"
              checked={protectLast}
              onChange={(e) => protect(e.target.checked)}
            />{' '}
            Protect the last verified backup
          </span>
        </label>
        <label>
          Current Owner password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={256}
          />
        </label>
        <button className="btn" disabled={disabled}>
          Save protection settings
        </button>
      </form>
      <p>
        Save a preference for operator review. This does not start a schedule.
        No next run is scheduled.
      </p>
      <form
        className="bk-controls"
        onSubmit={(e) => {
          e.preventDefault();
          save(plan);
        }}
      >
        <label>
          Frequency
          <select
            value={plan.frequency}
            onChange={(e) => set({ ...plan, frequency: e.target.value })}
          >
            {['Manual', 'Daily', 'Weekly'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {plan.frequency === 'Weekly' && (
          <label>
            Day
            <select
              value={plan.day}
              onChange={(e) => set({ ...plan, day: e.target.value })}
            >
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
        {plan.frequency !== 'Manual' && (
          <label>
            Local time
            <input
              type="time"
              required
              value={plan.time}
              onChange={(e) => set({ ...plan, time: e.target.value })}
            />
          </label>
        )}
        <label>
          Destination
          <select
            value={plan.location}
            onChange={(e) => set({ ...plan, location: Number(e.target.value) })}
          >
            {data.destinations.map((d, i) => (
              <option key={d.name} value={i}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" disabled={disabled}>
          Save preference
        </button>
      </form>
    </details>
  );
}
export default function Backups() {
  const [data, set] = useState<Inventory>();
  const [busy, work] = useState('Loading backups…');
  const [error, fail] = useState('');
  const [notice, notify] = useState('');
  const [modal, show] = useState<Archive>();
  const [search, query] = useState('');
  const [location, locate] = useState('');
  const [status, filter] = useState('');
  const [sort, order] = useState('Newest');
  async function run(
    message: string,
    path = '',
    body?: object,
    signal?: AbortSignal,
  ) {
    work(message);
    fail('');
    notify('');
    try {
      const result = await requestJson<Inventory>(
        base + path,
        body ? postJson(body) : { signal },
        options,
      );
      if (signal?.aborted) return;
      set(result);
      if (body) {
        show(undefined);
        notify(
          path === '/plan' || path === '/policy'
            ? 'Settings saved. Scheduling remains off.'
            : path.endsWith('/delete')
              ? 'Archive deleted. Other copies are unchanged.'
              : 'Archive verified.',
        );
      }
    } catch (e) {
      if (signal?.aborted) return;
      fail(e instanceof Error ? e.message : 'Backup request failed.');
      if (body) {
        show(undefined);
        try {
          set(await requestJson<Inventory>(base, {}, options));
        } catch {
          set(undefined);
        }
      }
    } finally {
      if (!signal?.aborted) work('');
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted)
        void run('Loading backups…', '', undefined, controller.signal);
    });
    return () => controller.abort();
  }, []);
  const rows =
    data?.items
      .filter(
        (i) =>
          (!location || String(i.location) === location) &&
          (!status || i.state === status) &&
          (i.id + ' ' + i.name + ' ' + when(i.created))
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      )
      .sort((a, b) =>
        sort === 'Largest'
          ? b.size - a.size
          : sort === 'Oldest'
            ? a.created.localeCompare(b.created)
            : b.created.localeCompare(a.created),
      ) ?? [];
  const s = data?.summary;
  const blocked = !!busy || !!data?.busy;
  return (
    <div className="backups text-sm">
      <div className="bk-head">
        <span className="bk-title">
          <Icon name="lock" />
          Encrypted backups
        </span>
        <button
          className="btn"
          disabled={!!busy}
          onClick={() => void run('Refreshing backups…')}
        >
          <Icon name="refresh" />
          Refresh
        </button>
        <button
          className="btn primary"
          disabled
          title="Online creation requires coordinated writer maintenance"
        >
          <Icon name="plus" />
          Create backup
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        Online creation is awaiting writer coordination. Automatic backups and
        automatic deletion are off.
      </p>
      {error && (
        <p className="my-3 text-danger" role="alert">
          {error}
        </p>
      )}
      {(busy || notice || data?.busy) && (
        <p role="status" className="my-3">
          {busy ||
            notice ||
            'Storage lock · ' +
              data?.busy +
              '. Refresh when the operation finishes.'}
        </p>
      )}
      {data && s && (
        <>
          {!data.destinations.length ? (
            <section className="bk-section">
              <h3>
                <Icon name="save" />
                Set up backup storage
              </h3>
              <p>
                No destination configured. The server only inspects approved
                backup folders.
              </p>
              <ol className="ml-5 mt-3 list-decimal space-y-2">
                <li>
                  Follow LOCAL-BACKUP.md in the backend repository to create the
                  private destination, key and scratch folder.
                </li>
                <li>
                  Set the approved paths in the backend environment and restart
                  the API.
                </li>
                <li>
                  Return here and refresh. Keep keys and database credentials
                  out of Studio.
                </li>
              </ol>
            </section>
          ) : (
            <>
              <div className="bk-stats">
                {(
                  [
                    ['database', 'Available', s.count],
                    ['save', 'Storage used', size(s.bytes)],
                    ['shield', 'Verified', s.verified],
                    ['failure', 'Needs review', s.issues],
                  ] as const
                ).map(([icon, title, value]) => (
                  <div key={title}>
                    <span>
                      <Icon name={icon} />
                      {title}
                    </span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className="bk-meta">
                <span className="bk-state capitalize" data-state={s.status}>
                  {s.status}
                </span>
                <span>Last backup · {when(s.lastSuccess)}</span>
                <span>Last check · {when(s.latestCheck)}</span>
              </div>
              {s.lastFailure && (
                <p className="mt-2 text-danger">
                  Last capture failure · {when(s.lastFailure)}
                </p>
              )}
              {!data.ready && (
                <p role="alert" className="mt-2 text-danger">
                  Check the backend key file and private scratch directory
                  before verifying or deleting.
                </p>
              )}
              <section className="bk-section">
                <h3>Backup locations</h3>
                {data.destinations.map((d) => (
                  <div key={d.name} className="bk-location">
                    <Icon name="save" />
                    <div>
                      <strong>{d.name}</strong>
                      {d.name === 'Local storage' ? '' : ' · ' + d.type} ·{' '}
                      <span
                        className={
                          d.accessible ? 'text-success' : 'text-danger'
                        }
                      >
                        {d.accessible ? 'Accessible' : 'Unavailable'}
                      </span>
                      <p>{d.path}</p>
                      <p>Latest success · {when(d.latest)}</p>
                    </div>
                    <div className="bk-volume">
                      {d.accessible && (
                        <>
                          <strong>{size(d.bytes)}</strong> · {d.count} archives
                          <p>{size(d.available)} available</p>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                <p>
                  Remote storage is not configured.{' '}
                  <Link to="/settings/system-health">
                    View filesystem and original PDF usage
                  </Link>
                </p>
              </section>
              <section className="bk-section">
                <h3>Backup history</h3>
                {!data.items.length ? (
                  <p>
                    {data.destinations.some((d) => !d.accessible)
                      ? 'Check the unavailable locations.'
                      : 'No backup archives yet. Your configured backup locations are empty.'}
                  </p>
                ) : (
                  <>
                    <div className="bk-controls bk-filters">
                      <input
                        type="search"
                        aria-label="Search backup history"
                        placeholder="Search ID, file or date"
                        value={search}
                        onChange={(e) => query(e.target.value)}
                      />
                      <select
                        aria-label="Location"
                        value={location}
                        onChange={(e) => locate(e.target.value)}
                      >
                        <option value="">All locations</option>
                        {data.destinations.map((d, i) => (
                          <option key={d.name} value={i}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Verification status"
                        value={status}
                        onChange={(e) => filter(e.target.value)}
                      >
                        <option value="">All statuses</option>
                        {[...new Set(data.items.map((i) => i.state))].map(
                          (v) => (
                            <option key={v}>{v}</option>
                          ),
                        )}
                      </select>
                      <select
                        aria-label="Sort backups"
                        value={sort}
                        onChange={(e) => order(e.target.value)}
                      >
                        {['Newest', 'Oldest', 'Largest'].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </div>
                    {!rows.length && <p>No archives match these filters.</p>}
                    <table>
                      <thead>
                        <tr>
                          <th>Archive</th>
                          <th>Location and size</th>
                          <th>Verification</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((i) => (
                          <tr key={i.token}>
                            <td>
                              <details>
                                <summary>{when(i.created)}</summary>
                                <div className="bk-info">
                                  ID · {i.id}
                                  <p>{i.name}</p>
                                  <p>
                                    Full archive ·{' '}
                                    {i.history.some((h) => h.kind === 'capture')
                                      ? 'Local operator'
                                      : 'Creator unknown'}
                                  </p>
                                  <p>
                                    {i.collections !== undefined
                                      ? i.collections +
                                        ' collections · ' +
                                        i.documents +
                                        ' PDFs'
                                      : 'Contents unconfirmed'}
                                  </p>
                                  {i.history.map((h) => (
                                    <p key={h.at + h.kind}>
                                      {h.kind} · {when(h.at)}
                                    </p>
                                  ))}
                                  {!i.canDelete && <p>{i.reason}</p>}
                                </div>
                              </details>
                              <small className="break-all">{i.name}</small>
                              <small>
                                {i.collections !== undefined
                                  ? i.collections +
                                    ' collections · ' +
                                    i.documents +
                                    ' PDFs'
                                  : 'Contents unconfirmed'}
                              </small>
                              {!i.canDelete && <small>{i.reason}</small>}
                            </td>
                            <td>
                              {data.destinations[i.location].name}
                              <small>{size(i.size)}</small>
                            </td>
                            <td>
                              <span className="bk-state" data-state={i.state}>
                                {i.state}
                              </span>
                              <small>{when(i.checked)}</small>
                            </td>
                            <td>
                              <div className="bk-actions">
                                <button
                                  type="button"
                                  title="Verify"
                                  disabled={blocked || !i.canVerify}
                                  aria-label={'Verify ' + i.id}
                                  onClick={() =>
                                    void run(
                                      'Verifying archive and checksums…',
                                      '/' + i.token + '/verify',
                                      {},
                                    )
                                  }
                                >
                                  <Icon name="shield" />
                                </button>
                                {i.state === 'Verified' && !blocked ? (
                                  <a
                                    title="Download encrypted archive"
                                    aria-label={'Download ' + i.id}
                                    href={apiUrl(
                                      base + '/' + i.token + '/download',
                                    )}
                                    download={i.name}
                                  >
                                    <Icon name="download" />
                                  </a>
                                ) : (
                                  <button
                                    disabled
                                    title="Verify before downloading"
                                  >
                                    <Icon name="download" />
                                  </button>
                                )}
                                <button
                                  title={i.reason || 'Delete backup'}
                                  disabled={blocked || !i.canDelete}
                                  aria-label={'Delete ' + i.id}
                                  onClick={() => show(i)}
                                >
                                  <Icon name="trash" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </section>
              <Schedule
                savePolicy={(value) =>
                  void run('Saving protection settings…', '/policy', value)
                }
                data={data}
                disabled={blocked}
                save={(p) => void run('Saving preference…', '/plan', p)}
              />
            </>
          )}
          <details className="bk-section">
            <summary>
              <Icon name="history" />
              Recovery information
            </summary>
            <p>
              Verify the encrypted archive, then use the isolated restore
              rehearsal in LOCAL-BACKUP.md. It requires a fresh loopback
              replica, a new database and an empty destination path. Review the
              verification history under each archive. Restoring live data
              requires separate authorization.
            </p>
          </details>
        </>
      )}
      {modal && data && (
        <Dialog
          title="Permanently delete backup?"
          busy={!!busy}
          busyLabel="Checking retained copies…"
          onClose={() => show(undefined)}
        >
          <form
            className="space-y-3 break-words text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run(
                'Checking retained backups and deleting…',
                '/' + modal.token + '/delete',
                {
                  password: f.get('password'),
                  confirm: modal.id,
                  overrideProtection: f.get('override') === 'on',
                  confirmLast: f.get('last') === 'on',
                },
              );
            }}
          >
            <strong className="break-all">{modal.name}</strong>
            <p>ID · {modal.id}</p>
            <p>
              {when(modal.created)} · {modal.state}
            </p>
            <p>
              {data.destinations[modal.location].name} ·{' '}
              {data.destinations[modal.location].path}
            </p>
            <p>
              Archive size · {size(modal.size)}. Expected space released ·{' '}
              {size(modal.size)}.
            </p>
            <p className="text-danger">
              This permanently removes this encrypted copy. You cannot undo this
              action.
            </p>
            {modal.lastVerified && (
              <>
                <p className="text-danger" role="alert">
                  This is your last verified backup. Deleting it will leave your
                  studio without a recovery copy.
                </p>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="last" required />I understand
                  that no verified recovery copy will remain.
                </label>
              </>
            )}
            {modal.requiresOverride && (
              <label className="flex items-center gap-2">
                <input type="checkbox" name="override" required />
                Override backup count protection for this deletion only.
              </label>
            )}
            <label className="block">
              Current password
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                className="mt-1 w-full"
              />
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" required /> I confirm deletion of this
              copy.
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn"
                disabled={!!busy}
                onClick={() => show(undefined)}
              >
                Cancel
              </button>
              <button disabled={!!busy} className="btn text-danger">
                Delete permanently
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
