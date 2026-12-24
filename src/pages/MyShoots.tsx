import { useEffect, useState } from 'react';
import { studioRequest } from '../data/api';
import { Heading } from '../components/ui';
type Shoot = {
  project: string;
  role: string;
  status: string;
  intervals: {
    name: string;
    venue: string;
    start: string;
    end: string;
    report: string;
  }[];
};
export default function MyShoots() {
  const [rows, setRows] = useState<Shoot[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    void studioRequest<Shoot[]>('my-shoots', undefined, c.signal)
      .then(setRows)
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, []);
  return (
    <div className="stack">
      <Heading title="My shoots" />
      {error ? (
        <p role="alert">Could not load assignments.</p>
      ) : !rows ? (
        <p>Loading…</p>
      ) : !rows.length ? (
        <p>No confirmed shoots assigned.</p>
      ) : (
        rows.map((r, i) => (
          <section className="panel stack" key={i}>
            <strong>
              {r.project} · {r.role}
            </strong>
            {r.intervals.map((e, k) => (
              <div key={k}>
                <p>
                  {e.name} · {e.venue}
                </p>
                <p className="text-muted">
                  {e.start.replace('T', ' ')} – {e.end.replace('T', ' ')} IST
                </p>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
