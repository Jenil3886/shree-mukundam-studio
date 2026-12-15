import TeamPayments from './TeamPayments';
import { useQuery, professions, businessDay } from '../data/directory';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import { dateLabel } from '../data/model';
import {
  Button,
  Input,
  Textarea,
  Checkbox,
  Tabs,
} from '../components/controls/Fields';
import { Select, Option, DatePicker } from '../components/controls';
import { Dialog, DialogActions, Field, Panel } from '../components/ui';
import PasswordConfirmation from '../components/PasswordConfirmation';
import WorkspaceIcon from '../components/WorkspaceIcon';
import './members.css';

const types = ['Internal', 'Freelancer', 'External collaborator'];
type Period = { from: string; to: string };
type Person = {
  id: string;
  name: string;
  photo?: string;
  phone: string;
  email: string;
  type: string;
  roles: string[];
  skills: string[];
  active: boolean;
};
type Account = { email: string; role: string; memberId?: string };
type Profile = Person & {
  unavailable: Period[];
  joined: string;
  revision: number;
  notes?: string;
  editorSlot?: boolean;
  canEnableEditor?: boolean;
  account?: Account;
  day: string;
  rosterName: string;
  ambiguous: boolean;
  work: {
    assignmentId?: string;
    reserved?: boolean;
    id: string;
    title: string;
    description: string;
    kind: string;
    date: string;
    end: string;
    closed: boolean;
  }[];
};
type Directory = {
  total: number;
  roles: string[];
  date: string;
  items: (Person & { availability: string; rosterName: string })[];
};
function State({ error, reload }: { error?: string; reload: () => void }) {
  return error ? (
    <div role="alert" className="panel flex items-center justify-between gap-3">
      <p>{error}</p>
      <Button onClick={reload}>Retry</Button>
    </div>
  ) : (
    <div role="status" className="panel grid gap-3">
      <span className="sr-only">Loading members</span>
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className="h-12 rounded-md bg-surface-muted motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}
function Avatar({
  name,
  photo,
  large = false,
}: {
  name: string;
  photo?: string;
  large?: boolean;
}) {
  const size = large ? 'size-16 text-lg' : 'size-9 text-xs';
  return photo ? (
    <img
      alt=""
      src={photo}
      className={size + ' shrink-0 rounded-full object-cover'}
    />
  ) : (
    <span
      aria-hidden
      className={
        size +
        ' grid shrink-0 place-items-center rounded-full bg-selected font-semibold text-selected-ink'
      }
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join('')
        .toUpperCase() || '+'}
    </span>
  );
}
function Availability({ value }: { value: string }) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ' +
        (value === 'Available'
          ? 'bg-success-surface text-success'
          : value === 'Booked'
            ? 'bg-selected text-selected-ink'
            : 'bg-surface-muted text-muted')
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}
function Choices({
  label,
  options,
  value,
  change,
  all,
}: {
  label: string;
  options: string[];
  value: string;
  change: (v: string) => void;
  all?: string;
}) {
  return (
    <Select aria-label={label} value={value} onValueChange={change}>
      {all && <Option value="">{all}</Option>}
      {options.map((o) => (
        <Option key={o} value={o}>
          {o}
        </Option>
      ))}
    </Select>
  );
}
export default function TeamMembers() {
  const { role } = useStudio();
  const [adding, add] = useState(false);
  const [params, setParams] = useSearchParams();
  const get = (name: string) => params.get(name) || '';
  const page = Math.max(1, Number(get('page')) || 1),
    size = get('size') || '25';
  const [search, setSearch] = useState(get('q'));
  const query = new URLSearchParams(params);
  if (!get('date')) query.set('date', businessDay());
  const { data, error, loading, reload } = useQuery<Directory>(
    'members?' + query,
  );
  const navigate = useNavigate();
  function change(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (name !== 'page') next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }
  useEffect(() => {
    if (search.trim() === (params.get('q') || '')) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);
      next.delete('page');
      if (search.trim()) next.set('q', search.trim());
      else next.delete('q');
      setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [params, search, setParams]);
  function clear() {
    setParams({}, { replace: true });
    setSearch('');
  }
  const filters = ['q', 'role', 'type', 'status', 'availability', 'date'].some(
    (k) => get(k),
  );
  const start = (page - 1) * Number(size);
  const [expanded, expand] = useState(false);
  return (
    <div className="members grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Team Members</h1>
          <p className="mt-1 text-sm text-muted">
            People, professional roles and availability
          </p>
        </div>
        {role === 'owner' && (
          <Button className="btn primary gap-2" onClick={() => add(true)}>
            <span aria-hidden>＋</span>Add Team Member
          </Button>
        )}
      </header>
      {adding && (
        <MemberForm
          close={() => add(false)}
          saved={(id) => navigate('/team-members/' + id)}
        />
      )}
      <section
        aria-label="Team directory"
        className="min-w-0 rounded-lg border border-line bg-surface"
      >
        <div className="member-tools">
          <div className="relative min-w-0">
            <span className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted">
              <WorkspaceIcon name="search" />
            </span>
            <Input
              className="pl-9"
              aria-label="Search members"
              type="search"
              maxLength={100}
              placeholder="Search members or skills"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button
            aria-label="Filters"
            aria-expanded={expanded}
            className="btn member-toggle"
            onClick={() => expand(!expanded)}
          >
            Filters{filters ? ' •' : ''}
          </Button>
          <div className={expanded ? 'member-filters open' : 'member-filters'}>
            <Choices
              label="Professional role"
              all="All roles"
              options={[...new Set([...professions, ...(data?.roles || [])])]}
              value={get('role')}
              change={(v) => change('role', v)}
            />
            <Choices
              label="Member type"
              all="All types"
              options={types}
              value={get('type')}
              change={(v) => change('type', v)}
            />
            <Select
              aria-label="Member status"
              value={get('status')}
              onValueChange={(v) => change('status', v)}
            >
              <Option value="">All statuses</Option>
              <Option value="active">Active</Option>
              <Option value="inactive">Inactive</Option>
            </Select>
            <Choices
              label="Availability"
              all="Availability"
              options={['Available', 'Booked', 'Unavailable']}
              value={get('availability')}
              change={(v) => change('availability', v)}
            />
            <DatePicker
              aria-label="Check availability on"
              value={query.get('date') || businessDay()}
              onValueChange={(v) => change('date', v)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 pb-3 text-xs text-muted">
          <span role="status">
            {loading
              ? 'Updating…'
              : data
                ? data.total + ' ' + (data.total === 1 ? 'member' : 'members')
                : ''}
          </span>
          {filters && (
            <Button
              className="font-medium text-accent hover:underline"
              onClick={clear}
            >
              Clear filters
            </Button>
          )}
          <span>
            Availability · {dateLabel(data?.date || businessDay())} IST
          </span>
        </div>
        {!data ? (
          <State error={error} reload={reload} />
        ) : !data.items.length ? (
          <div className="space-y-2 p-8 text-center">
            <h2>{filters ? 'No matching members' : 'No team members yet'}</h2>
            {filters ? (
              <Button onClick={clear}>Clear filters</Button>
            ) : (
              <p className="text-muted">
                Add your first team member to start the directory.
              </p>
            )}
          </div>
        ) : (
          <table aria-busy={loading} className="member-table">
            <thead>
              <tr>
                {[
                  'Member',
                  'Professional roles',
                  'Member type',
                  'Status',
                  'Availability',
                  'Profile',
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link
                      state={{ directoryQuery: params.toString() }}
                      to={'/team-members/' + m.id}
                      className="flex items-center gap-3 hover:text-accent"
                    >
                      <Avatar {...m} />
                      <span className="min-w-0">
                        <strong className="block font-semibold">
                          {m.name}
                        </strong>
                        <span className="block text-xs text-muted">
                          {m.phone || m.email}
                          {m.name !== m.rosterName && (
                            <span className="block">
                              Roster · {m.rosterName}
                            </span>
                          )}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {m.roles.slice(0, 2).map((r) => (
                        <span
                          className="rounded border border-line px-1.5 py-0.5 text-xs"
                          key={r}
                        >
                          {r}
                        </span>
                      ))}
                      {m.roles.length > 2 && (
                        <span className="text-xs text-muted">
                          +{m.roles.length - 2}
                        </span>
                      )}
                      {!m.roles.length && (
                        <span className="text-muted">No roles set</span>
                      )}
                    </div>
                  </td>
                  <td>{m.type}</td>
                  <td className="text-muted">
                    {m.active ? 'Active' : 'Inactive'}
                  </td>
                  <td>
                    {m.active ? (
                      <Availability value={m.availability} />
                    ) : (
                      <span aria-label="Not applicable">—</span>
                    )}
                  </td>
                  <td>
                    <Link
                      className="inline-flex min-h-10 items-center gap-1 font-medium text-accent hover:underline"
                      aria-label={'View ' + m.name}
                      state={{ directoryQuery: params.toString() }}
                      to={'/team-members/' + m.id}
                    >
                      View{' '}
                      <span className="size-4">
                        <WorkspaceIcon name="arrow" />
                      </span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.total > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3 text-sm">
            <span className="text-muted">
              {start + 1}–{start + data.items.length} of {data.total}
            </span>
            <div className="flex items-center gap-2">
              <span className="hidden text-muted sm:inline">Rows per page</span>
              <div className="w-20">
                <Choices
                  label="Rows per page"
                  options={['10', '25', '50']}
                  value={size}
                  change={(v) => change('size', v)}
                />
              </div>
              <Button
                disabled={loading || page === 1}
                onClick={() => change('page', String(page - 1))}
              >
                Previous
              </Button>
              <Button
                disabled={loading || start + Number(size) >= data.total}
                onClick={() => change('page', String(page + 1))}
              >
                Next
              </Button>
            </div>
          </footer>
        )}
      </section>
    </div>
  );
}

function AccountLink({ member, done }: { member: Profile; done: () => void }) {
  const { data, error, reload } = useQuery<Account[]>('team/members');
  const [email, setEmail] = useState('');
  const [confirm, ask] = useState(false);
  const current = member.account;
  if (current?.role === 'editor')
    return (
      <p>
        {current.email} · Editor ·{' '}
        <Link className="underline" to="/team">
          Manage access
        </Link>
      </p>
    );
  return (
    <div className="grid gap-2">
      {current ? (
        <p>
          {current.email} · {current.role}
        </p>
      ) : error ? (
        <State error={error} reload={reload} />
      ) : (
        <Select
          aria-label="Existing account"
          value={email}
          onValueChange={setEmail}
        >
          <Option value="">Choose an existing account</Option>
          {data
            ?.filter((a) => !a.memberId && a.role !== 'editor')
            .map((a) => (
              <Option key={a.email} value={a.email}>
                {a.email}
              </Option>
            ))}
        </Select>
      )}
      <Button
        className="btn justify-self-start"
        disabled={!current && !email}
        onClick={() => ask(true)}
      >
        {current ? 'Unlink account' : 'Link account'}
      </Button>
      <p className="text-xs text-muted">
        Linking keeps login permissions unchanged. Manage Editor access in{' '}
        <Link to="/team" className="underline">
          Team & Access
        </Link>
        .
      </p>
      {confirm && (
        <PasswordConfirmation
          title={current ? 'Unlink account' : 'Link account'}
          onClose={() => ask(false)}
          onConfirm={async (currentPassword) => {
            await studioRequest('members/' + member.id + '/account', {
              email: current?.email || email,
              link: !current,
              currentPassword,
            });
            done();
          }}
        />
      )}
    </div>
  );
}

export function MemberProfile() {
  const { id } = useParams();
  const location = useLocation();
  const [checkDay, check] = useState(businessDay);
  const {
    data: m,
    loading,
    error,
    reload,
  } = useQuery<Profile>('members/' + id);
  const { role } = useStudio();
  const [tab, setTab] = useState('Overview');
  const [editing, edit] = useState(false);
  if (!m || m.id !== id) return <State error={error} reload={reload} />;
  const upcoming = tab === 'Upcoming Assignments';
  const rows = m.work.filter((w) =>
    upcoming
      ? !w.closed && (!w.end || w.end >= m.day)
      : w.closed || (!!w.end && w.end < m.day),
  );
  if (!upcoming) rows.reverse();
  return (
    <div
      className="members grid min-w-0 gap-4 [overflow-wrap:anywhere]"
      aria-busy={loading}
    >
      <Link
        className="w-fit text-sm text-muted hover:underline"
        to={{
          pathname: '/team-members',
          search: location.state?.directoryQuery || '',
        }}
      >
        ← Team Members
      </Link>
      <header className="flex flex-wrap items-center gap-4">
        <Avatar {...m} large />
        <div className="min-w-0 flex-1">
          <h1>{m.name}</h1>
          <p className="text-muted">
            {m.type} · {m.active ? 'Active' : 'Inactive'}
          </p>
        </div>
        {role === 'owner' && (
          <Button className="btn primary" onClick={() => edit(true)}>
            Edit member
          </Button>
        )}
      </header>
      {editing && (
        <MemberForm
          member={m}
          close={() => edit(false)}
          saved={() => {
            edit(false);
            reload();
          }}
        />
      )}
      <Tabs
        className="profile-tabs"
        label="Member profile"
        value={tab}
        onChange={setTab}
        values={[
          'Overview',
          'Availability',
          'Work History',
          'Upcoming Assignments',
          ...(role === 'owner' ? ['Rates', 'Payments'] : []),
        ]}
      />
      {tab === 'Rates' || tab === 'Payments' ? (
        <TeamPayments key={tab} member={m.id} rates={tab === 'Rates'} />
      ) : tab === 'Overview' ? (
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
          <Panel title="Member details">
            <dl className="divide-y divide-line">
              {Object.entries({
                Phone: m.phone,
                Email: m.email,
                'Joining date': m.joined && dateLabel(m.joined),
                'Roster name': m.rosterName,
              }).map(([k, v]) => (
                <div key={k} className="grid grid-cols-[35%_1fr] gap-3 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd>{v || '—'}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Professional roles and skills">
            <p>{m.roles.join(' · ') || 'No roles set'}</p>
            <p className="mt-3 text-sm text-muted">Skills</p>
            <p>{m.skills.join(' · ') || '—'}</p>
          </Panel>
          {role === 'owner' && (
            <Panel title="Studio account">
              <AccountLink member={m} done={reload} />
            </Panel>
          )}
          {m.notes && (
            <Panel title="Private notes">
              <p className="whitespace-pre-wrap">{m.notes}</p>
            </Panel>
          )}
        </div>
      ) : tab === 'Availability' ? (
        <Panel title="Availability">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-44">
              <DatePicker
                aria-label="Availability date"
                required
                value={checkDay}
                onValueChange={check}
              />
            </div>
            <Availability
              value={
                m.ambiguous
                  ? 'Review identity'
                  : !m.active
                    ? 'Inactive'
                    : m.unavailable.some(
                          (r) => r.from <= checkDay && checkDay <= r.to,
                        )
                      ? 'Unavailable'
                      : m.work.some(
                            (w) =>
                              !w.closed &&
                              (w.reserved || w.kind === 'Shoot') &&
                              w.date &&
                              w.date <= checkDay &&
                              w.end >= checkDay,
                          )
                        ? 'Booked'
                        : 'Available'
              }
            />
          </div>
          <h3 className="mt-4">Unavailable dates</h3>
          <p className="mb-3 text-muted">
            Dates include both endpoints in Asia/Kolkata. Existing shoots appear
            under Upcoming Assignments.
          </p>
          {m.unavailable.length ? (
            m.unavailable.map((r, i) => (
              <p className="border-t border-line py-3" key={i}>
                {dateLabel(r.from)}
                {r.to !== r.from && ' – ' + dateLabel(r.to)}
              </p>
            ))
          ) : (
            <p>No time off recorded.</p>
          )}
        </Panel>
      ) : (
        <Panel title={tab}>
          {m.ambiguous ? (
            <p>
              Roster identity needs review. Work is hidden to prevent incorrect
              attribution.
            </p>
          ) : rows.length ? (
            rows.map((w) => (
              <div
                className="flex flex-wrap justify-between gap-2 border-b border-line py-3"
                key={w.id}
              >
                <div>
                  <strong>
                    {w.assignmentId ? (
                      <Link
                        className="text-accent hover:underline"
                        to={'/assignments/' + w.assignmentId}
                      >
                        {w.title} ↗
                      </Link>
                    ) : (
                      w.title
                    )}
                  </strong>
                  <p className="text-muted">
                    {w.kind} · {w.description}
                  </p>
                </div>
                <span>{w.date ? dateLabel(w.date) : 'Unscheduled'}</span>
              </div>
            ))
          ) : (
            <p className="text-muted">
              {upcoming
                ? 'No upcoming work assigned.'
                : 'No recorded work yet.'}
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}

async function resize(file: File) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error('Choose a JPEG, PNG or WebP image under 8 MB.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 240;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas
    .getContext('2d')!
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      240,
      240,
    );
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.88);
}
function MemberForm({
  member: m,
  close,
  saved,
}: {
  member?: Profile;
  close: () => void;
  saved: (id: string) => void;
}) {
  const { refresh } = useStudio();
  const [name, setName] = useState(m?.name || '');
  const [photo, setPhoto] = useState<string>();
  const [roles, setRoles] = useState(m?.roles || []);
  const [custom, customize] = useState('');
  const [periods, period] = useState(m?.unavailable || []);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [processing, processPhoto] = useState(false);
  const split = (s: string) =>
    s
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (processing || busy) return;
    const f = new FormData(e.currentTarget);
    const value = (key: string) => String(f.get(key) || '').trim();
    if (periods.some((r) => !r.from || (r.to && r.to < r.from))) {
      fail('Choose valid unavailable dates.');
      return;
    }
    setBusy(true);
    fail('');
    try {
      const result = await studioRequest<{ id: string }>(
        m ? 'members/' + m.id : 'members',
        {
          name,
          phone: value('phone'),
          email: value('email'),
          type: value('type'),
          active: value('active') === 'active',
          roles: [...new Set([...roles, ...split(custom)])],
          skills: split(value('skills')),
          joined: value('joined'),
          notes: value('notes'),
          photo,
          revision: m?.revision || 0,
          unavailable: periods.map((r) => ({ ...r, to: r.to || r.from })),
          editorSlot: f.has('editorSlot'),
        },
        undefined,
        m ? 'PUT' : 'POST',
      );
      refresh();
      saved(result.id);
    } catch (cause) {
      fail(
        cause instanceof Error ? cause.message : 'Could not save this member.',
      );
      setBusy(false);
    }
  }
  const currentPhoto = photo ?? m?.photo;
  return (
    <Dialog
      title={m ? 'Edit team member' : 'Add Team Member'}
      size="default"
      busy={busy}
      onClose={close}
    >
      <form className="grid min-w-0 gap-4" onSubmit={save}>
        <div className="flex flex-wrap items-center gap-3">
          <Avatar large name={name} photo={currentPhoto} />
          <label className="btn relative cursor-pointer focus-within:ring-2 focus-within:ring-focus">
            {currentPhoto ? 'Change photo' : 'Add photo'}
            <input
              type="file"
              className="sr-only"
              aria-label="Profile photo"
              accept="image/jpeg,image/png,image/webp"
              disabled={processing}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                processPhoto(true);
                fail('');
                try {
                  setPhoto(await resize(file));
                } catch {
                  fail('Choose a valid JPEG, PNG or WebP image under 8 MB.');
                } finally {
                  processPhoto(false);
                }
              }}
            />
          </label>
          {currentPhoto && (
            <Button
              type="button"
              className="text-sm text-danger"
              onClick={() => setPhoto('')}
            >
              Remove photo
            </Button>
          )}
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field label="Full name">
            <Input
              name="name"
              maxLength={300}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Member type">
            <Select name="type" defaultValue={m?.type || 'Freelancer'}>
              {types.map((t) => (
                <Option key={t}>{t}</Option>
              ))}
            </Select>
          </Field>
          <Field label="Phone">
            <Input
              name="phone"
              type="tel"
              maxLength={32}
              defaultValue={m?.phone}
            />
          </Field>
          <Field label="Email address">
            <Input
              name="email"
              type="email"
              maxLength={254}
              defaultValue={m?.email}
            />
          </Field>
          <Field label="Joining date">
            <DatePicker name="joined" defaultValue={m?.joined} />
          </Field>
          <Field label="Status">
            <Select
              name="active"
              defaultValue={m?.active === false ? 'inactive' : 'active'}
            >
              <Option value="active">Active</Option>
              <Option value="inactive">Inactive</Option>
            </Select>
          </Field>
        </div>
        {m && (
          <p className="text-xs text-muted">
            Existing work keeps the roster name “{m.rosterName}”. Inactive
            members keep their history and account access.
          </p>
        )}
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium">
            Professional roles
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {[...new Set([...professions, ...roles])].map((r) => (
              <label
                key={r}
                className={
                  'flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs [overflow-wrap:anywhere] ' +
                  (roles.includes(r)
                    ? 'border-focus bg-selected text-selected-ink'
                    : 'border-line')
                }
              >
                <Checkbox
                  name="role"
                  value={r}
                  checked={roles.includes(r)}
                  onChange={(e) =>
                    setRoles(
                      e.target.checked
                        ? [...roles, r]
                        : roles.filter((x) => x !== r),
                    )
                  }
                />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Custom roles">
            <Input
              value={custom}
              onChange={(e) => customize(e.target.value)}
              placeholder="Separate with commas"
            />
          </Field>
          <Field label="Skills">
            <Input
              name="skills"
              defaultValue={m?.skills.join(', ')}
              placeholder="Separate with commas"
            />
          </Field>
        </div>
        <details
          className="min-w-0 border-t border-line pt-3"
          open={!!m?.unavailable.length}
        >
          <summary className="cursor-pointer text-sm font-medium">
            Availability &amp; unavailable dates
          </summary>
          <p className="my-2 text-xs text-muted">
            Available by default. Leave the end date empty for a single day. All
            dates use IST.
          </p>
          {periods.map((r, i) => (
            <div
              key={i}
              className="mb-3 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
            >
              {(['from', 'to'] as const).map((k) => (
                <Field key={k} label={k === 'from' ? 'From' : 'Through'}>
                  <DatePicker
                    min={k === 'to' ? r.from : undefined}
                    value={r[k]}
                    onValueChange={(v) =>
                      period(
                        periods.map((p, j) => (j === i ? { ...p, [k]: v } : p)),
                      )
                    }
                  />
                </Field>
              ))}
              <Button
                type="button"
                onClick={() => period(periods.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            onClick={() =>
              period([...periods, { from: businessDay(), to: '' }])
            }
          >
            + Add unavailable dates
          </Button>
        </details>
        <details className="border-t border-line pt-3">
          <summary className="mb-2 cursor-pointer text-sm font-medium">
            Private notes &amp; Editor eligibility
          </summary>
          <Field label="Owner notes">
            <Textarea
              name="notes"
              defaultValue={m?.notes}
              rows={2}
              maxLength={2000}
            />
          </Field>
          {m && !m.canEnableEditor && !m.editorSlot ? null : m?.editorSlot ? (
            <p className="mt-2 text-sm">
              Eligible for Editor assignment in Team &amp; Access.
            </p>
          ) : (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <Checkbox name="editorSlot" />
              List for Editor assignment in Team &amp; Access
            </label>
          )}
          <p className="mt-1 text-xs text-muted">
            Professional roles do not create a login or grant permissions.
          </p>
        </details>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button disabled={busy || processing} className="btn primary">
            {busy ? 'Saving…' : m ? 'Save changes' : 'Save member'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
