import PasswordConfirmation from '../components/PasswordConfirmation';
import { DropdownMenu } from '../components/controls/Popup';
import { Input, Button } from '../components/controls/Fields';
import { Select, Option, Combobox } from '../components/controls';
import { useEffect, useState, type FormEvent } from 'react';
import { Panel, Field, Dialog, DialogActions, Heading } from '../components/ui';
import {
  announceSessionChange,
  sessionCheckEvent,
  studioRequest,
} from '../data/api';
import { useStudio } from '../data/store';

type Member = {
  email: string;
  name?: string;
  role: string;
  status: 'active' | 'suspended';
  createdAt: string;
  memberId?: string;
};
type Invitation = {
  _id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  createdAt: string;
  expiresAt: string;
};
type Session = {
  current: boolean;
  id: string;
  email: string;
  role?: string;
  createdAt?: string;
  expiresAt: string;
};
type Audit = {
  actor?: string;
  action: string;
  target?: string;
  result: string;
  timestamp: string;
};

const roles = ['owner', 'manager', 'editor', 'portfolio-editor'] as const;
const date = (value?: string) =>
  value ? new Date(value).toLocaleString() : '—';
const label = (role: string) =>
  ({
    owner: 'Owner',
    manager: 'Manager',
    editor: 'Editor',
    'portfolio-editor': 'Portfolio Editor',
  })[role] ?? role;

export default function TeamAccess() {
  const { data } = useStudio();
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    title: string;
    run: (password: string) => Promise<unknown>;
  }>();

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      studioRequest<Member[]>('team/members', undefined, controller.signal),
      studioRequest<Invitation[]>(
        'team/invitations',
        undefined,
        controller.signal,
      ),
      studioRequest<Session[]>('team/sessions', undefined, controller.signal),
      studioRequest<Audit[]>('audit', undefined, controller.signal),
    ])
      .then(([a, b, c, d]) => {
        if (controller.signal.aborted) return;
        setMembers(a);
        setInvitations(b);
        setSessions(c);
        setAudit(d);
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load access history.',
          );
      });
    return () => controller.abort();
  }, [refresh]);

  function action(
    run: (password: string) => Promise<unknown>,
    success: string,
    title = 'Confirm access change',
  ) {
    setConfirmation({
      title,
      run: async (password) => {
        setBusy(true);
        setError('');
        setMessage('');
        try {
          await run(password);
          setMessage(success);
          setRefresh((n) => n + 1);
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    action(
      async (currentPassword) => {
        await studioRequest('team/invitations', {
          email: fields.get('email'),
          name: fields.get('name'),
          role: fields.get('role'),
          memberId: fields.get('memberId') || undefined,
          currentPassword,
        });
        form.reset();
        setInviteOpen(false);
      },
      'Invitation emailed.',
      'Confirm invitation',
    );
  }

  return (
    <div className="grid gap-4">
      {inviteOpen && (
        <Dialog
          title="Invite team member"
          onClose={() => setInviteOpen(false)}
          busy={busy}
        >
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={inviteMember}>
            <Field label="Member name">
              <Input name="name" required maxLength={120} />
            </Field>
            <Field label="Email address">
              <Input name="email" type="email" required maxLength={254} />
            </Field>
            <Field label="Role">
              <Select name="role" defaultValue="manager">
                {roles.map((role) => (
                  <Option key={role} value={role}>
                    {label(role)}
                  </Option>
                ))}
              </Select>
            </Field>
            <Field label="Editor team assignment">
              <Combobox name="memberId" defaultValue="">
                <Option value="">Choose only for Editor</Option>
                {data.settings.team
                  .filter((member) => member.role === 'Editor')
                  .map((member) => (
                    <Option key={member.id} value={member.id}>
                      {member.name}
                    </Option>
                  ))}
              </Combobox>
            </Field>
            <div className="sm:col-span-2">
              <DialogActions>
                <Button className="btn primary" disabled={busy}>
                  {busy ? 'Sending…' : 'Send invitation'}
                </Button>
              </DialogActions>
            </div>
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
      <Heading
        title="Team & Access"
        actions={
          <Button
            type="button"
            className="btn primary"
            onClick={() => setInviteOpen(true)}
          >
            Invite member
          </Button>
        }
      />
      <Panel>
        <p className="quiet">
          Invite people by their own email address. They’ll set a password from
          a single-use link. Access changes require your current password.
        </p>

        {message && (
          <p role="status" className="mt-3">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}
      </Panel>
      <Panel title="Members">
        <div className="grid gap-3">
          {members.map((member) => (
            <article
              key={member.email}
              className="grid gap-2 border-b border-line pb-3 md:grid-cols-[1fr_auto_auto_auto] md:items-center"
            >
              <div>
                <strong>
                  {member.name ||
                    data.settings.team.find((m) => m.id === member.memberId)
                      ?.name ||
                    member.email}
                </strong>
                <p className="quiet text-sm">
                  {member.email} · {label(member.role)} ·{' '}
                  {member.status === 'active'
                    ? 'Account active'
                    : 'Account suspended'}
                </p>
              </div>
              <Select
                aria-label={`Role for ${member.email}`}
                value={member.role}
                disabled={busy}
                onValueChange={(selectedValue) =>
                  void action(
                    (currentPassword) =>
                      studioRequest(
                        `team/members/${encodeURIComponent(member.email)}/role`,
                        { role: selectedValue, currentPassword },
                        undefined,
                        'PATCH',
                      ),
                    'Member role updated.',
                  )
                }
              >
                {roles.map((role) => (
                  <Option key={role} value={role}>
                    {label(role)}
                  </Option>
                ))}
              </Select>
              <Combobox
                aria-label={`Editor assignment for ${member.email}`}
                value={member.memberId ?? ''}
                disabled={busy}
                onValueChange={(selectedValue) =>
                  void action(
                    (currentPassword) =>
                      studioRequest(
                        `team/members/${encodeURIComponent(member.email)}/role`,
                        { memberId: selectedValue, currentPassword },
                        undefined,
                        'PATCH',
                      ),
                    'Editor assignment updated.',
                  )
                }
              >
                <Option value="">No editor assignment</Option>
                {data.settings.team
                  .filter((person) => person.role === 'Editor')
                  .map((person) => (
                    <Option key={person.id} value={person.id}>
                      {person.name}
                    </Option>
                  ))}
              </Combobox>
              <Button
                className="btn"
                disabled={busy}
                onClick={() =>
                  void action(
                    (currentPassword) =>
                      studioRequest(
                        `team/members/${encodeURIComponent(member.email)}/status`,
                        {
                          status:
                            member.status === 'active' ? 'suspended' : 'active',
                          currentPassword,
                        },
                        undefined,
                        'PATCH',
                      ),
                    member.status === 'active'
                      ? 'Member suspended.'
                      : 'Member reactivated.',
                  )
                }
              >
                {member.status === 'active' ? 'Suspend' : 'Reactivate'}
              </Button>
              <span className="quiet text-xs">
                Joined {date(member.createdAt)}
              </span>
            </article>
          ))}
        </div>
      </Panel>
      <Panel title="Invitations">
        <div className="grid gap-3">
          {invitations.map((invite) => (
            <article
              key={invite._id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3"
            >
              <p>
                <strong>{invite.name}</strong> · {invite.email}
                <br />
                <span className="quiet text-sm">
                  {label(invite.role)} · {invite.status} · expires{' '}
                  {date(invite.expiresAt)}
                </span>
              </p>
              {invite.status !== 'accepted' && (
                <div>
                  <DropdownMenu
                    disabled={busy}
                    aria-label={`Actions for ${invite.email}`}
                    trigger={<span>Actions ▾</span>}
                  >
                    {(close) => (
                      <div className="grid gap-1">
                        <Button
                          type="button"
                          className="profile-action"
                          data-initial-focus
                          onClick={() => {
                            close();
                            void action(
                              (currentPassword) =>
                                studioRequest(
                                  `team/invitations/${invite._id}/resend`,
                                  { currentPassword },
                                ),
                              'Invitation resent.',
                            );
                          }}
                        >
                          Resend
                        </Button>
                        {invite.status === 'pending' && (
                          <Button
                            type="button"
                            className="profile-action"
                            onClick={() => {
                              close();
                              void action(
                                (currentPassword) =>
                                  studioRequest(
                                    `team/invitations/${invite._id}/revoke`,
                                    { currentPassword },
                                  ),
                                'Invitation revoked.',
                              );
                            }}
                          >
                            Revoke
                          </Button>
                        )}
                      </div>
                    )}
                  </DropdownMenu>
                </div>
              )}
            </article>
          ))}
        </div>
      </Panel>
      <Panel title="Active sessions">
        <div className="grid gap-3">
          {sessions.map((session) => (
            <article
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3"
            >
              <p>
                <strong>{session.email}</strong> · {label(session.role ?? '')}
                {session.current && <span> · This session</span>}
                <br />
                <span className="quiet text-sm">
                  Started {date(session.createdAt)} · expires{' '}
                  {date(session.expiresAt)}
                </span>
              </p>
              <Button
                className="btn"
                disabled={busy}
                onClick={() =>
                  void action(
                    (currentPassword) =>
                      studioRequest('team/sessions/revoke', {
                        sessionId: session.id,
                        currentPassword,
                      }),
                    'Session revoked.',
                  )
                }
              >
                Revoke
              </Button>
            </article>
          ))}
        </div>
        <Button
          className="btn mt-4"
          disabled={busy}
          onClick={() =>
            void action(async (currentPassword) => {
              await studioRequest('sessions/revoke-all', { currentPassword });
              announceSessionChange();
              window.dispatchEvent(new Event(sessionCheckEvent));
            }, 'All your devices have been signed out.')
          }
        >
          Sign out all my devices
        </Button>
      </Panel>
      <Panel title="Access history">
        <div className="grid gap-2">
          {audit.map((item, index) => (
            <p
              key={`${item.timestamp}-${index}`}
              className="border-b border-line pb-2 text-sm"
            >
              {date(item.timestamp)} · {item.action} · {item.actor || 'System'}{' '}
              → {item.target || '—'} · {item.result}
            </p>
          ))}
        </div>
      </Panel>
    </div>
  );
}
