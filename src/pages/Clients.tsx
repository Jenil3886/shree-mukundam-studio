import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { useAccountGuard } from '../data/account';
import { studioRequest, StudioRequestError } from '../data/api';
import { money, type Client } from '../data/model';
import { SearchBox } from '../components/FilterBar';
import { Button, Input, Textarea } from '../components/controls/Fields';
import {
  Dialog,
  DialogActions,
  Field,
  Heading,
  Panel,
  Rows,
} from '../components/ui';
type Directory = {
  revision: number;
  next: string | null;
  items: (Pick<Client, 'id' | 'name' | 'phone' | 'address'> & {
    bookingCount: number;
    receivedPaise: number;
    outstandingPaise: number;
  })[];
};
function readDirectory(path: string, signal: AbortSignal) {
  return studioRequest<Directory>(path, undefined, signal);
}
export function useClientRead<T>(
  path: string,
  verified: boolean,
  read: (path: string, signal: AbortSignal) => Promise<T>,
) {
  const [attempt, retry] = useState(0);
  const [response, set] = useState<{ key: string; data?: T; error?: string }>();
  const key = path + '#' + attempt;
  useEffect(() => {
    if (!verified) return;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      read(path, signal)
        .then((data) => {
          if (!signal.aborted) set({ key, data });
        })
        .catch((error) => {
          if (!signal.aborted)
            set({
              key,
              error:
                error instanceof StudioRequestError
                  ? error.message
                  : 'Unable to load client information.',
            });
        });
    });
    return () => controller.abort();
  }, [key, path, verified, read]);
  const reload = () => retry((i) => i + 1);
  const pending = response?.key !== key || !verified;
  const error = !pending && response?.error;
  return {
    data: response?.data,
    pending,
    reload,
    status: error ? (
      <div role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </div>
    ) : pending ? (
      <p role="status" className="quiet">
        Loading client information…
      </p>
    ) : null,
  };
}

export function Clients({ verified }: { verified: boolean }) {
  const [params, setParams] = useSearchParams();
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const q = params.get('q') || '',
    after = params.get('after') || '';
  const previous: string[] = state?.previous ?? [];
  const { data, pending, status, reload } = useClientRead<Directory>(
    'clients?' +
      new URLSearchParams({ ...(q && { q }), ...(after && { after }) }),
    verified,
    readDirectory,
  );
  const [add, setAdd] = useState(false),
    [busy, save] = useState(false),
    [error, fail] = useState('');
  const token = useRef({ body: '', id: '' });
  const saving = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useAccountGuard(() => add);
  const move = (
    query: string,
    cursor: string,
    stack: string[],
    replace = false,
  ) => {
    const next = new URLSearchParams(params);
    if (query) next.set('q', query);
    else next.delete('q');
    if (cursor) next.set('after', cursor);
    else next.delete('after');
    setParams(next, { replace, state: { previous: stack } });
  };
  return (
    <>
      <Heading
        title="Clients"
        eyebrow="Client Directory"
        actions={
          <Button
            className="btn primary"
            disabled={!data || pending}
            onClick={() => {
              fail('');
              setAdd(true);
            }}
          >
            New Client
          </Button>
        }
      />
      <Panel>
        <SearchBox
          label="Search clients"
          placeholder="Name, mobile or city"
          value={q}
          maxLength={300}
          onChange={(value) => move(value, '', [], true)}
        />
        {status}
        {data && !pending && (
          <Rows
            head={[
              'Client & Contact',
              'Linked Bookings',
              'Booking payments',
              'Booking balance',
            ]}
            filtered={!!q}
            emptyLabel="No clients yet."
            rows={data.items.map((c) => [
              <Link
                className="font-semibold hover:underline"
                to={'/clients/' + encodeURIComponent(c.id)}
                state={{ search, previous }}
              >
                {c.name}
                <small className="quiet block">
                  {c.phone} · {c.address}
                </small>
              </Link>,
              c.bookingCount,
              money(c.receivedPaise / 100),
              money(c.outstandingPaise / 100),
            ])}
          />
        )}
        {(after || data?.next) && (
          <div className="actions">
            <Button
              disabled={!after || pending}
              onClick={() =>
                move(q, previous.at(-1) || '', previous.slice(0, -1))
              }
            >
              {after && !previous.length ? 'First page' : 'Previous'}
            </Button>
            <Button
              disabled={!data?.next || pending}
              onClick={() => move(q, data?.next || '', [...previous, after])}
            >
              Next
            </Button>
          </div>
        )}
      </Panel>
      {add && (
        <Dialog title="New Client" busy={busy} onClose={() => setAdd(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!data || pending || saving.current) return;
              const command = {
                type: 'client.create',
                client: Object.fromEntries(new FormData(e.currentTarget)),
              };
              const body = JSON.stringify(command);
              if (token.current.body !== body)
                token.current = { body, id: crypto.randomUUID() };
              saving.current = true;
              save(true);
              fail('');
              try {
                const result = await studioRequest<{ result: { id: string } }>(
                  'commands?response=receipt',
                  {
                    requestId: token.current.id,
                    revision: data.revision,
                    command,
                  },
                );
                if (alive.current)
                  navigate('/clients/' + encodeURIComponent(result.result.id), {
                    state: { search, previous },
                  });
              } catch (cause) {
                if (!alive.current) return;
                if (cause instanceof StudioRequestError && cause.status === 409)
                  reload();
                fail(
                  cause instanceof Error
                    ? cause.message
                    : 'Unable to save client.',
                );
              } finally {
                saving.current = false;
                if (alive.current) save(false);
              }
            }}
          >
            <Field label="Client name">
              <Input name="name" required />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mobile number">
                <Input name="phone" type="tel" />
              </Field>
              <Field label="Couple">
                <Input name="couple" />
              </Field>
            </div>
            <Field label="Address">
              <Textarea name="address" />
            </Field>
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            <DialogActions>
              <Button
                className="btn primary"
                disabled={busy || pending || !data}
              >
                Save Client
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
