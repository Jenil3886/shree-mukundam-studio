import { useAccount } from '../data/account';
import { useConfirmation } from '../data/confirmation';
import { useId, useRef, useState } from 'react';
import { Popup } from '../components/controls/Popup';
import { studioRequest } from '../data/api';
import { useQuery } from '../data/directory';

type Entry = {
  kind: 'role' | 'skill';
  label: string;
  profession?: string;
  custom?: boolean;
  archived?: boolean;
};
export type Professional = {
  studioRole: string;
  roles: string[];
  skills: string[];
};
const path = 'members/catalogue';
const clean = (s: string) => s.trim().replace(/\s+/gu, ' ');
const key = (s: string) => clean(s).toLowerCase();
const names = (o: Entry) => [o.label, o.profession || o.label].map(key);

function Picker({
  kind,
  options,
  selected,
  toggle,
  mutate,
  busy,
  disabled,
}: {
  kind: Entry['kind'];
  options: Entry[];
  selected: Entry[];
  toggle: (item: Entry) => void;
  mutate: (entry: Entry, archive: boolean) => Promise<void>;
  busy: boolean;
  disabled: boolean;
}) {
  const confirm = useConfirmation();
  const { notify } = useAccount();
  const id = useId();
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [index, highlight] = useState(0);
  const [error, fail] = useState('');
  const [manage, setManage] = useState(false);
  const multi = kind === 'skill';
  const label = multi ? 'Skills & Specializations' : 'Studio Role';
  const action = 'Add Custom ' + (multi ? 'Skill' : 'Role');
  const match = (o: Entry) => names(o).some((n) => n.includes(key(query)));
  const results = options.filter((o) => !o.archived && match(o));
  const duplicate = options.find((o) => names(o).includes(key(query)));
  const active = results[index];
  const chosen = (o: Entry) =>
    selected.some((s) => key(s.label) === key(o.label));
  const reset = () => {
    setQuery('');
    highlight(0);
    fail('');
    setManage(false);
  };
  function choose(o: Entry, close: () => void) {
    if (busy) return;
    toggle(o);
    if (!multi) close();
    else {
      search.current?.focus();
      fail('');
    }
  }
  async function submit(close: () => void) {
    if (busy) return;
    if (!clean(query) || duplicate) {
      fail(
        !duplicate
          ? 'Enter a name in the search field.'
          : duplicate.archived
            ? 'Restore this option in Manage.'
            : 'This option already exists.',
      );
      search.current?.focus();
      return;
    }
    try {
      await mutate({ kind, label: clean(query) }, false);
      reset();
      close();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not update the catalogue.');
    }
  }
  return (
    <div className="grid min-w-0 gap-1 text-sm">
      <label htmlFor={id}>{label}</label>
      <span id={id + '-value'} className="sr-only">
        {selected.map((o) => o.label).join(', ') || 'None selected'}
      </span>
      <Popup
        id={id}
        aria-describedby={id + '-value'}
        disabled={disabled || busy}
        onOpen={reset}
        trigger={
          <>
            <span className="truncate">
              {multi ? 'Select skills' : selected[0]?.label || 'Select role'}
            </span>
            <span aria-hidden>▾</span>
          </>
        }
      >
        {(close) => (
          <div className="grid w-[min(20rem,calc(100vw-40px))] max-w-full gap-1 text-sm [overflow-wrap:anywhere]">
            <input
              ref={search}
              data-initial-focus
              type="text"
              className="w-full rounded-md border border-line bg-surface px-3 py-2"
              maxLength={64}
              role={manage ? undefined : 'combobox'}
              autoComplete="off"
              aria-label={'Search ' + kind + 's'}
              aria-autocomplete={manage ? undefined : 'list'}
              aria-expanded={manage ? undefined : true}
              aria-controls={manage ? undefined : id + '-list'}
              aria-activedescendant={
                !manage && active ? id + '-' + index : undefined
              }
              readOnly={busy}
              placeholder={'Search or enter a new ' + kind}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                highlight(0);
                fail('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!manage && active) choose(active, close);
                }
                if (
                  !manage &&
                  ['ArrowUp', 'ArrowDown'].includes(e.key) &&
                  results.length
                ) {
                  e.preventDefault();
                  const next =
                    (index +
                      (e.key === 'ArrowDown' ? 1 : -1) +
                      results.length) %
                    results.length;
                  highlight(next);
                  document
                    .getElementById(id + '-' + next)
                    ?.scrollIntoView({ block: 'nearest' });
                }
              }}
            />
            {!manage && !multi && selected.length > 0 && (
              <button
                type="button"
                className="control-option text-muted"
                onClick={() => choose({ kind: 'role', label: '' }, close)}
              >
                Clear studio role
              </button>
            )}
            {manage ? (
              <div className="max-h-[30dvh] overflow-y-auto">
                {options
                  .filter((o) => o.custom && match(o))
                  .map((o) => (
                    <div
                      className="flex items-center justify-between gap-2 px-2"
                      key={o.label}
                    >
                      {o.label}
                      <button
                        type="button"
                        className="min-h-10 text-accent"
                        disabled={busy}
                        aria-label={
                          (o.archived ? 'Restore ' : 'Archive ') + o.label
                        }
                        onClick={() =>
                          confirm({
                            title: o.archived
                              ? 'Restore catalogue option?'
                              : 'Archive catalogue option?',
                            description: o.archived
                              ? 'Make this option available for future selections.'
                              : 'Remove this option from future selections. Existing team profiles retain their saved values.',
                            details: [{ label, value: o.label }],
                            danger: !o.archived,
                            confirmLabel: o.archived
                              ? 'Restore option'
                              : 'Archive option',
                            onConfirm: async () => {
                              await mutate(o, true);
                              fail('');
                              notify({
                                kind: 'success',
                                text: o.archived
                                  ? 'Catalogue option restored.'
                                  : 'Catalogue option archived.',
                              });
                            },
                          })
                        }
                      >
                        {o.archived ? 'Restore' : 'Archive'}
                      </button>
                    </div>
                  ))}
                <p className="p-2 text-xs text-muted">
                  Archived options stay on existing profiles.
                </p>
              </div>
            ) : (
              <>
                <div
                  role="listbox"
                  aria-label={label}
                  id={id + '-list'}
                  aria-multiselectable={multi}
                  className="grid max-h-[min(220px,30dvh)] gap-0.5 overflow-y-auto overscroll-contain"
                >
                  {results.map((o, i) => (
                    <button
                      key={o.label}
                      id={id + '-' + i}
                      type="button"
                      role="option"
                      aria-selected={chosen(o)}
                      tabIndex={-1}
                      data-highlighted={i === index}
                      className="control-option flex items-center justify-between gap-2"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(o, close)}
                    >
                      {o.label}
                      {chosen(o) && <span aria-hidden>✓</span>}
                    </button>
                  ))}
                </div>
                {!results.length && (
                  <p className="p-2 text-muted">No matching {kind}s</p>
                )}
              </>
            )}
            <div className="flex flex-wrap items-center justify-between border-t border-line px-1">
              {!manage && (
                <button
                  type="button"
                  className="min-h-10 font-medium text-accent"
                  onClick={() => submit(close)}
                  disabled={busy}
                >
                  + {action}
                </button>
              )}
              {options.some((o) => o.custom) && (
                <button
                  type="button"
                  className="min-h-10 text-muted"
                  disabled={busy}
                  onClick={() => {
                    fail('');
                    setManage(!manage);
                    search.current?.focus();
                  }}
                >
                  {manage ? 'Back' : 'Manage'}
                </button>
              )}
            </div>
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </div>
        )}
      </Popup>
    </div>
  );
}

export default function MemberProfessional({
  value,
  change,
  busy,
  setBusy,
}: {
  value: Professional;
  change: (p: Professional) => void;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const { data, error, reload } = useQuery<Entry[]>(path);
  const options = data || [];
  const skillOptions = options.filter((o) => o.kind === 'skill');
  const selected: Entry[] = [];
  for (const tag of [...value.roles, ...value.skills]) {
    const option = skillOptions.find((o) => names(o).includes(key(tag))) || {
      kind: 'skill' as const,
      label: tag,
    };
    if (!selected.some((o) => key(o.label) === key(option.label)))
      selected.push(option);
  }
  function toggle(o: Entry) {
    if (o.kind === 'role') {
      change({
        ...value,
        studioRole: o.label,
      });
      return;
    }
    // Leave old tags in their original arrays unless the user explicitly removes a chip.
    const keep = (s: string) => !names(o).includes(key(s));
    if (selected.some((s) => key(s.label) === key(o.label)))
      change({
        ...value,
        roles: value.roles.filter(keep),
        skills: value.skills.filter(keep),
      });
    else if (o.profession)
      change({ ...value, roles: [...value.roles, o.profession] });
    else change({ ...value, skills: [...value.skills, o.label] });
  }
  async function mutate(entry: Entry, archive: boolean) {
    setBusy(true);
    try {
      if (archive)
        await studioRequest(
          path,
          { label: entry.label, kind: entry.kind, archived: !entry.archived },
          undefined,
          'PUT',
        );
      else toggle(await studioRequest<Entry>(path, entry));
      reload();
    } finally {
      setBusy(false);
    }
  }
  const shared = { toggle, mutate, busy, disabled: !data };
  return (
    <div className="grid min-w-0 gap-2">
      <input type="hidden" value={JSON.stringify(value)} readOnly />
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Picker
          {...shared}
          kind="role"
          options={options.filter((o) => o.kind === 'role')}
          selected={
            value.studioRole ? [{ kind: 'role', label: value.studioRole }] : []
          }
        />
        <Picker
          {...shared}
          kind="skill"
          options={skillOptions}
          selected={selected}
        />
      </div>
      {error && (
        <p role="alert">
          {error}{' '}
          <button type="button" className="underline" onClick={reload}>
            Retry
          </button>
        </p>
      )}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((o) =>
            !data ? (
              <span
                key={o.label}
                className="inline-flex min-h-8 items-center rounded-md bg-selected px-2 text-xs text-selected-ink"
              >
                {o.label}
              </span>
            ) : (
              <button
                key={o.label}
                type="button"
                disabled={busy}
                aria-label={'Remove ' + o.label}
                className="inline-flex min-h-8 max-w-full items-center gap-2 rounded-md bg-selected px-2 text-xs text-selected-ink [overflow-wrap:anywhere]"
                onClick={() => toggle(o)}
              >
                {o.label}
                <span aria-hidden>×</span>
              </button>
            ),
          )}
        </div>
      )}
      <p className="text-xs text-muted">
        Studio role and skills do not grant account access.
      </p>
    </div>
  );
}
