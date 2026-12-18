import { FilterBar, choice, updateQuery } from '../components/FilterBar';
import MemberProfessional from './MemberProfessional';
import { useAccount } from '../data/account';
import { resize } from '../data/profilePhoto';
import TeamPayments from './TeamPayments';
import { useQuery, professions, businessDay } from '../data/directory';
import { useState, type FormEvent } from 'react';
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
  studioRole?: string;
  skillLabels?: string[];
  roles: string[];
  skills: string[];
  active: boolean;
};
function memberSkills(m: Person) {
  return m.skillLabels ?? [...new Set([...m.roles, ...m.skills])];
}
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
// Overlay only the signed-in member's verified identity. Roster edits still use the member record.
function useCurrentMember() {
  const { session } = useAccount();
  return (m: { id: string; name: string; photo?: string }) =>
    session.memberId === m.id
      ? { name: session.name || m.name, photo: session.photo ?? m.photo }
      : m;
}

export default function TeamMembers() {
  const current = useCurrentMember();
  const { role } = useStudio();
  const [adding, add] = useState(false);
  const [params, setParams] = useSearchParams();
  const get = (name: string) => params.get(name) || '';
  const page = Math.max(1, Number(get('page')) || 1),
    size = get('size') || '25';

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
  function clear() {
    setParams({ size }, { replace: true });
  }
  const filters = ['q', 'role', 'type', 'status', 'availability', 'date'].some(
    (k) => get(k),
  );
  const start = (page - 1) * Number(size);

  return (
    <div className="members grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Team Members</h1>
          <p className="mt-1 text-sm text-muted">
            People, skills and availability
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
        <div className="p-3">
          <FilterBar
            label="Search members"
            placeholder="Search members or skills"
            maxLength={100}
            values={Object.fromEntries(params)}
            onChange={(patch) =>
              setParams(updateQuery(params, patch), { replace: true })
            }
            fields={[
              choice(
                'role',
                'Skill or professional role',
                [...professions, ...(data?.roles || [])],
                undefined,
                true,
              ),
              choice('type', 'Member type', types),
              choice('status', 'Member status', ['active', 'inactive'], (v) =>
                v === 'active' ? 'Active' : 'Inactive',
              ),
              choice('availability', 'Availability', [
                'Available',
                'Booked',
                'Unavailable',
              ]),
              { key: 'date', label: 'Check availability on', date: true },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 pb-3 text-xs text-muted">
          <span role="status">
            {loading
              ? 'Updating…'
              : data
                ? data.total + ' ' + (data.total === 1 ? 'member' : 'members')
                : ''}
          </span>
          <span>
            Availability · {dateLabel(data?.date || businessDay())} IST
          </span>
        </div>
        {loading || !data ? (
          <State error={loading ? undefined : error} reload={reload} />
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
                  'Skills',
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
                      <Avatar {...current(m)} />
                      <span className="min-w-0">
                        <strong className="block font-semibold">
                          {current(m).name}
                        </strong>
                        <span className="block text-xs text-muted">
                          {m.phone || m.email}
                          {current(m).name !== m.rosterName && (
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
                      {memberSkills(m)
                        .slice(0, 2)
                        .map((r) => (
                          <span
                            className="rounded border border-line px-1.5 py-0.5 text-xs"
                            key={r}
                          >
                            {r}
                          </span>
                        ))}
                      {memberSkills(m).length > 2 && (
                        <span className="text-xs text-muted">
                          +{memberSkills(m).length - 2}
                        </span>
                      )}
                      {!memberSkills(m).length && (
                        <span className="text-muted">No skills set</span>
                      )}
                    </div>
                  </td>
                  <td>
                    {m.type}
                    <span className="block text-xs text-muted">
                      {m.studioRole}
                    </span>
                  </td>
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
  const current = useCurrentMember();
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
        <Avatar {...current(m)} large />
        <div className="min-w-0 flex-1">
          <h1>{current(m).name}</h1>
          <p className="text-muted">
            {m.type} · {m.active ? 'Active' : 'Inactive'}
          </p>
        </div>
        {role === 'owner' && (
          <Button className="btn primary" onClick={() => edit(true)}>
            Edit Profile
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
          <Panel title="Professional information">
            <dl className="grid gap-2">
              <dt className="text-muted">Studio Role</dt>
              <dd>{m.studioRole || 'Not provided'}</dd>
              <dt className="text-muted">Skills &amp; Specializations</dt>
              <dd className="flex flex-wrap gap-1.5">
                {memberSkills(m).length
                  ? memberSkills(m).map((label) => (
                      <span
                        key={label}
                        className="rounded-md bg-selected px-2 py-1 text-xs text-selected-ink"
                      >
                        {label}
                      </span>
                    ))
                  : 'Not provided'}
              </dd>
            </dl>
          </Panel>
          {role === 'owner' && (
            <Panel title="Studio account">
              {m.account ? (
                <AccountLink member={m} done={reload} />
              ) : (
                <details>
                  <summary className="cursor-pointer">
                    No linked account · Manage access
                  </summary>
                  <AccountLink member={m} done={reload} />
                </details>
              )}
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
  const { notify } = useAccount();
  const [professional, setProfessional] = useState({
    studioRole: m?.studioRole || '',
    roles: m?.roles || [],
    skills: m?.skills || [],
  });
  const [updating, setUpdating] = useState(false);
  const [periods, period] = useState(m?.unavailable || []);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [processing, processPhoto] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (processing || busy || updating) return;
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
          ...professional,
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
      notify({
        kind: 'success',
        text: m ? 'Member updated.' : 'Team member added.',
      });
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
      busy={busy || updating}
      onClose={close}
    >
      <form className="grid min-w-0 gap-4" onSubmit={save}>
        <div className="flex flex-wrap items-center gap-3">
          <input type="hidden" value={photo === '' ? 'removed' : ''} readOnly />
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
          <h3 className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <span className="size-4 text-accent">
              <WorkspaceIcon name="member" />
            </span>
            Basic information
          </h3>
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
        <div className="grid min-w-0 gap-2 border-t border-line pt-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-4 text-accent">
              <WorkspaceIcon name="studio" />
            </span>
            Professional information
          </h3>
          <MemberProfessional
            value={professional}
            change={setProfessional}
            busy={updating || busy}
            setBusy={setUpdating}
          />
        </div>
        <details className="min-w-0 border-t border-line pt-3">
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
            Add unavailable dates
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
            Eligibility does not create a login or grant permissions.
          </p>
        </details>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button
            disabled={busy || processing || updating}
            className="btn primary"
          >
            {busy ? 'Saving…' : m ? 'Save changes' : 'Save member'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
