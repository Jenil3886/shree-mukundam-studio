import { useState, useEffect, type FormEvent } from 'react';
import { studioRequest } from '../data/api';
import { useAccount } from '../data/account';
import { useQuery } from '../data/directory';
import { useSearchParams } from 'react-router-dom';
import { SearchBox, updateQuery } from '../components/FilterBar';
import PasswordConfirmation from '../components/PasswordConfirmation';
import { Dialog, DialogActions, Field, Heading } from '../components/ui';
import { DropdownMenu } from '../components/controls/Popup';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { Button, Input } from '../components/controls/Fields';
import './teamAccess.css';

const roles = {
  owner: 'Owner',
  manager: 'Admin',
  editor: 'Team Member',
  'portfolio-editor': 'Portfolio Editor',
};
type Row = {
  email: string;
  name?: string;
  role: keyof typeof roles;
  status: string;
  memberId?: string;
  inviteAdmins?: boolean;
  lastLogin?: string;
  _id?: string;
  delivery?: string;
  expiresAt?: string;
};
const failure = (e: unknown) =>
  e instanceof Error ? e.message : 'Please try again.';
export default function TeamAccess() {
  const { session, notify } = useAccount();

  const [rows, setRows] = useState<Row[]>([]);
  const [admin, setAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '',
    role = params.get('role') || '',
    status = params.get('status') || '',
    page = Number(params.get('page') || 1);
  const [total, setTotal] = useState(0);
  const update = (patch: Record<string, string>) =>
    setParams(updateQuery(params, patch), { replace: !patch.page });
  const [invite, setInvite] = useState(false);
  const [edit, setEdit] = useState<Row>();
  const [confirmation, setConfirmation] = useState<{
    title: string;
    run: (password: string) => Promise<unknown>;
  }>();
  const [loading, setLoading] = useState(true);
  const roster = useQuery<{ id: string; name: string }[]>(
    edit?.role === 'editor' ? 'team/roster' : '',
  );
  const rosterPending =
    edit?.role === 'editor' && (roster.loading || !!roster.error);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({
      page: String(page),
      q: search,
      role,
      status,
    });
    void studioRequest<{ items: Row[]; total: number; inviteAdmins: boolean }>(
      'team/directory?' + query,
      undefined,
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setRows(result.items);
        setTotal(result.total);
        setAdmin(result.inviteAdmins);
        setError('');
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(failure(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refresh, page, search, role, status]);
  async function perform(run: () => Promise<unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await run();
      setInvite(false);
      setEdit(undefined);
      notify({ kind: 'success', text: success });
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }
  function confirm(title: string, run: (password: string) => Promise<unknown>) {
    setConfirmation({
      title,
      run: (password) => perform(() => run(password), 'Access updated.'),
    });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (rosterPending) return;
    if (edit) {
      confirm('Save permissions for ' + edit.email + '?', (currentPassword) =>
        studioRequest(
          'team/members/' + encodeURIComponent(edit.email) + '/role',
          {
            currentPassword,
            role: edit.role,
            inviteAdmins: edit.role === 'manager' && form.has('delegate'),
            memberId:
              edit.role === 'editor' ? form.get('member') || null : undefined,
          },
          undefined,
          'PATCH',
        ),
      );
      return;
    }
    void perform(
      () =>
        studioRequest('team/invitations', {
          email: form.get('email'),
          role: form.get('role'),
        }),
      'Invitation emailed.',
    ).catch((e) => {
      setError(failure(e));
    });
  }
  const filtered = rows;
  return (
    <div className="stack">
      <Heading
        title="Team & Access"
        actions={
          <Button
            className="btn primary"
            onClick={() => {
              setInvite(true);
              setError('');
            }}
          >
            <WorkspaceIcon name="plus" className="size-4" />
            Invite User
          </Button>
        }
      />
      <section className="panel iam">
        <div className="iam-tools">
          <SearchBox
            label="Search users"
            placeholder="Search name or email"
            value={search}
            onChange={(q) => update({ q })}
            maxLength={200}
          />
          <select
            className="input"
            aria-label="Filter by role"
            value={role}
            onChange={(e) => update({ role: e.target.value })}
          >
            <option value="">All roles</option>
            {Object.entries(roles).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Filter by status"
            value={status}
            onChange={(e) => update({ status: e.target.value })}
          >
            <option value="">All statuses</option>
            {['active', 'invited', 'expired', 'suspended', 'deactivated'].map(
              (k) => (
                <option key={k} value={k}>
                  {k[0].toUpperCase() + k.slice(1)}
                </option>
              ),
            )}
          </select>
        </div>
        {error && !invite && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {loading ? (
          <p role="status">Loading accounts…</p>
        ) : !filtered.length ? (
          <p>No matching accounts or invitations.</p>
        ) : (
          <table>
            <thead>
              <tr>
                {[
                  'Name & email',
                  'Role',
                  'Status',
                  'Last login',
                  'Actions',
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const base = 'team/members/' + encodeURIComponent(m.email);
                const active = m.status === 'active';
                const own = m.email === session.email;
                const statusAction = (status: string) =>
                  confirm(
                    (status === 'active'
                      ? 'Reactivate'
                      : status === 'suspended'
                        ? 'Suspend'
                        : 'Deactivate') +
                      ' ' +
                      m.email +
                      '?',
                    (currentPassword) =>
                      studioRequest(
                        base + '/status',
                        { status, currentPassword },
                        undefined,
                        'PATCH',
                      ),
                  );
                return (
                  <tr key={m.email}>
                    <td>
                      <strong>{m.name || m.email.split('@')[0]}</strong>
                      <span className="block text-muted">{m.email}</span>
                    </td>
                    <td>{roles[m.role]}</td>
                    <td>
                      <span
                        className={
                          'status-chip ' +
                          (active ? 'status-positive' : 'status-pending')
                        }
                      >
                        {m.status[0].toUpperCase() + m.status.slice(1)}
                      </span>
                      {m.delivery === 'failed' && (
                        <span className="block text-danger">
                          Delivery failed
                        </span>
                      )}
                    </td>
                    <td className="text-muted">
                      <span className="iam-mobile">Last login </span>
                      {m.lastLogin
                        ? new Date(m.lastLogin).toLocaleString()
                        : '—'}
                    </td>
                    <td>
                      {own ? (
                        <span className="text-muted">You</span>
                      ) : (
                        <DropdownMenu
                          align="end"
                          disabled={busy}
                          aria-label={'Actions for ' + m.email}
                          trigger={
                            <WorkspaceIcon name="more" className="size-5" />
                          }
                        >
                          {(close) => {
                            const option = (text: string, run: () => void) => (
                              <Button
                                className="profile-action"
                                onClick={() => {
                                  close();
                                  run();
                                }}
                              >
                                {text}
                              </Button>
                            );
                            const invitation = (action: string) =>
                              void perform(
                                () =>
                                  studioRequest(
                                    'team/invitations/' + m._id + '/' + action,
                                    {},
                                  ),
                                action === 'resend'
                                  ? 'Invitation emailed.'
                                  : 'Invitation cancelled.',
                              ).catch((e) => setError(failure(e)));
                            return (
                              <div className="grid gap-1">
                                {m._id ? (
                                  <>
                                    {option('Resend Invitation', () =>
                                      invitation('resend'),
                                    )}
                                    {m.status === 'invited' &&
                                      option('Cancel Invitation', () =>
                                        confirm(
                                          'Cancel invitation for ' +
                                            m.email +
                                            '?',
                                          (currentPassword) =>
                                            studioRequest(
                                              'team/invitations/' +
                                                m._id +
                                                '/revoke',
                                              { currentPassword },
                                            ),
                                        ),
                                      )}
                                  </>
                                ) : active ? (
                                  <>
                                    {m.role !== 'owner' &&
                                      option('Edit Permissions', () =>
                                        setEdit(m),
                                      )}
                                    {option(
                                      'Send Password Reset Link',
                                      () =>
                                        void perform(
                                          () =>
                                            studioRequest(
                                              'access/reset/request',
                                              { email: m.email },
                                            ),
                                          'Reset requested.',
                                        ).catch((e) => setError(failure(e))),
                                    )}
                                    {option('Revoke Sessions', () =>
                                      confirm(
                                        'Sign out ' +
                                          m.email +
                                          ' on all devices?',
                                        (currentPassword) =>
                                          studioRequest(base + '/revoke', {
                                            currentPassword,
                                          }),
                                      ),
                                    )}
                                    {option('Suspend Account', () =>
                                      statusAction('suspended'),
                                    )}
                                    {m.role === 'manager' &&
                                      option('Transfer Ownership', () =>
                                        confirm(
                                          'Make ' +
                                            m.email +
                                            ' Owner and change your role to Admin? Both accounts will sign out.',
                                          async (currentPassword) => {
                                            await studioRequest(
                                              'team/transfer',
                                              {
                                                email: m.email,
                                                currentPassword,
                                              },
                                            );
                                            window.location.assign(
                                              '/studio/login',
                                            );
                                          },
                                        ),
                                      )}
                                  </>
                                ) : (
                                  <>
                                    {option('Reactivate Account', () =>
                                      statusAction('active'),
                                    )}
                                    {m.status === 'suspended' &&
                                      option('Deactivate Account', () =>
                                        statusAction('deactivated'),
                                      )}
                                  </>
                                )}
                              </div>
                            );
                          }}
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      {(total > 25 || page > 1) && (
        <div className="actions">
          <Button
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) })}
          >
            Previous
          </Button>
          {page} / {Math.max(1, Math.ceil(total / 25))}
          <Button
            disabled={page * 25 >= total}
            onClick={() => update({ page: String(page + 1) })}
          >
            Next
          </Button>
        </div>
      )}
      {(invite || edit) && (
        <Dialog
          title={invite ? 'Invite User' : 'Edit Permissions'}
          subtitle={edit?.email}
          busy={busy}
          onClose={() => {
            setEdit(undefined);
            if (invite && error) setRefresh((n) => n + 1);
            setInvite(false);
            setError('');
          }}
        >
          <form className="stack" onSubmit={submit}>
            {invite && (
              <Field label="Email address">
                <Input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="off"
                />
              </Field>
            )}
            <Field label="Role">
              <select
                className="input"
                name="role"
                defaultValue={edit?.role ?? 'editor'}
                onChange={(e) => {
                  if (edit)
                    setEdit({ ...edit, role: e.target.value as Row['role'] });
                }}
              >
                <option value="editor">Team Member</option>
                {admin && <option value="manager">Admin</option>}
                {edit && (
                  <option value="portfolio-editor">Portfolio Editor</option>
                )}
              </select>
            </Field>
            {edit?.role === 'manager' && (
              <label>
                <input
                  type="checkbox"
                  name="delegate"
                  defaultChecked={edit.inviteAdmins}
                />{' '}
                Allow this Admin to invite other Admins
              </label>
            )}
            {edit?.role === 'editor' && roster.error && (
              <Button type="button" onClick={roster.reload}>
                Retry loading team
              </Button>
            )}
            {edit?.role === 'editor' && (
              <Field label="Assigned team record">
                <select
                  className="input"
                  key={String(roster.loading)}
                  name="member"
                  disabled={rosterPending}
                  defaultValue={edit.memberId}
                >
                  <option value="">No assignment</option>
                  {edit.memberId &&
                    !roster.data?.some((m) => m.id === edit.memberId) && (
                      <option value={edit.memberId}>Current assignment</option>
                    )}
                  {(roster.data ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            <DialogActions>
              <Button
                className="btn primary"
                type="submit"
                disabled={busy || rosterPending}
              >
                {busy
                  ? 'Saving…'
                  : invite
                    ? 'Send Invitation'
                    : 'Save Permissions'}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {confirmation && (
        <PasswordConfirmation
          title={confirmation.title}
          onClose={() => setConfirmation(undefined)}
          onConfirm={confirmation.run}
        />
      )}
    </div>
  );
}
