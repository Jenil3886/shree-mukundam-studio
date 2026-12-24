import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { requestJson, postJson } from '../data/request';
import './systemHealth.css';

const labels = {
  operational: 'Operational',
  degraded: 'Degraded',
  unavailable: 'Unavailable',
  'not-configured': 'Not configured',
  unverified: 'Unverified',
  unknown: 'Unknown',
} as const;

type Service = {
  status: keyof typeof labels;
  checkedAt?: string;
  canVerify?: boolean;
  provider?: string;
};
type Overview = {
  version: string;
  environment: string;
  uptimeSeconds: number;
  checkedAt: string;
  services: {
    api: Service;
    mongo: Service;
    email: Service;
    cloudinary: Service;
    renderer: Service;
    documents: Service & {
      level?: 'normal' | 'warning' | 'critical';
      warning?: number;
      critical?: number;
      archive?: { count: number; bytes: number; checkedAt: string };
      totalBytes?: number;
      usedBytes?: number;
      availableBytes?: number;
    };
    backups: Service & {
      count?: number;
      bytes?: number;
      lastSuccess?: string;
      lastFailure?: string;
    };
  };
};

const services = [
  ['api', 'Backend API', 'session'],
  ['mongo', 'MongoDB', 'database'],
  ['email', 'Email service', 'mail'],
  ['cloudinary', 'Cloudinary', 'photos'],
  ['renderer', 'Quotation PDF renderer', 'estimate'],
] as const;

type Provider = 'email' | 'cloudinary';
function State({ status }: Service) {
  return (
    <span className="health-state" data-state={status}>
      {labels[status]}
    </span>
  );
}
function date(value?: string) {
  return value ? (
    <time dateTime={value}>{new Date(value).toLocaleString()}</time>
  ) : (
    '—'
  );
}

function uptime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (!minutes) return 'Less than a minute';
  return [
    days ? days + 'd' : '',
    hours ? hours + 'h' : '',
    (minutes % 60) + 'm',
  ]
    .filter(Boolean)
    .join(' ');
}

function size(bytes?: number) {
  if (bytes === undefined) return '—';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)),
  );
  return (
    (bytes / 1024 ** index).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    }) +
    ' ' +
    units[index]
  );
}

const endpoint = '/workspace/system-health';
const options = { checkSession: true, recheckOnFailure: false };
export default function SystemHealth() {
  const [overview, setOverview] = useState<Overview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'refresh' | Provider | null>('refresh');
  async function load(provider?: Provider, signal?: AbortSignal) {
    setBusy(provider ?? 'refresh');
    setError('');
    try {
      const next = provider
        ? await requestJson<Overview>(
            endpoint + '/verify',
            postJson({ provider }),
            { ...options, timeout: 20000 },
          )
        : await requestJson<Overview>(endpoint, { signal }, options);
      if (!signal?.aborted) setOverview(next);
    } catch (reason) {
      if (!signal?.aborted)
        setError(
          reason instanceof Error
            ? reason.message
            : 'Could not load system health.',
        );
    } finally {
      if (!signal?.aborted) setBusy(null);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(undefined, controller.signal);
    });
    return () => controller.abort();
  }, []);
  const documents = overview?.services.documents;
  const backups = overview?.services.backups;
  const statuses = overview
    ? Object.values(overview.services).map((s) => s.status)
    : [];
  const percent = documents?.totalBytes
    ? (100 * (documents.usedBytes ?? 0)) / documents.totalBytes
    : undefined;
  const attention =
    statuses.includes('unavailable') || statuses.includes('degraded');
  return (
    <div className="system-health text-sm" aria-busy={!!busy}>
      <header className="flex items-center justify-between gap-2">
        <div role="status">
          <h3 className="text-base font-semibold">
            {!overview
              ? busy
                ? 'Checking system health…'
                : 'Check failed'
              : attention
                ? 'Needs attention'
                : statuses.every((s) => s === 'operational')
                  ? 'All services operational'
                  : 'Checks pending'}
          </h3>
          {overview && (
            <p className="text-xs text-muted">
              {busy === 'refresh' ? (
                'Refreshing…'
              ) : (
                <>Last checked {date(overview.checkedAt)}</>
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          className="btn"
          disabled={!!busy}
          onClick={() => void load()}
        >
          <WorkspaceIcon name="refresh" className="size-4" />
          Refresh
        </button>
      </header>
      {error && (
        <p className="mt-2 text-danger" role="alert">
          {error}
          {overview && ' Showing the last successful check.'}
        </p>
      )}
      {overview && documents && backups && (
        <>
          <ul className="health-summary">
            {(
              [
                'operational',
                'unverified',
                'unavailable',
                'degraded',
                'not-configured',
                'unknown',
              ] as const
            ).map((status) => {
              const count = statuses.filter((s) => s === status).length;
              return count ||
                ['operational', 'unavailable', 'unverified'].includes(
                  status,
                ) ? (
                <li key={status}>
                  <b>{count}</b> {labels[status]}
                </li>
              ) : null;
            })}
          </ul>
          <section className="health-group">
            <h3>Services</h3>
            {services.map(([key, label, icon]) => {
              const service = overview.services[key];
              const provider =
                key === 'email' || key === 'cloudinary' ? key : undefined;
              return (
                <div key={key} className="health-row">
                  <div className="flex items-center gap-2">
                    <WorkspaceIcon
                      name={icon}
                      className="size-4 shrink-0 text-muted"
                    />
                    {label}
                    {key === 'email' && service.provider && (
                      <small className="text-muted">
                        {service.provider === 'brevo'
                          ? 'Brevo HTTPS'
                          : service.provider === 'smtp'
                            ? 'SMTP'
                            : 'Local mailbox'}
                      </small>
                    )}
                  </div>
                  <div className="health-check">
                    <State {...service} />
                    <small>
                      {service.checkedAt
                        ? date(service.checkedAt)
                        : service.status === 'unverified'
                          ? 'Configured · No recent check'
                          : ''}
                    </small>
                  </div>
                  {provider && service.canVerify && (
                    <button
                      className="btn"
                      disabled={!!busy}
                      type="button"
                      aria-label={'Verify ' + label}
                      onClick={() => void load(provider)}
                    >
                      {busy === provider ? 'Checking…' : 'Verify'}
                    </button>
                  )}
                </div>
              );
            })}
            {(overview.services.email.canVerify ||
              overview.services.cloudinary.canVerify) && (
              <p className="text-xs text-muted">
                Verify checks email provider authentication or Cloudinary access
                without sending email or changing media. Email authentication
                does not confirm delivery to an inbox.
              </p>
            )}
          </section>
          <section className="health-group">
            <div className="health-heading">
              <h3>
                <WorkspaceIcon name="save" />
                Document storage
              </h3>
              <span
                className="health-state"
                data-state={documents.status}
                data-level={documents.level}
              >
                {documents.status === 'degraded' &&
                documents.level === 'critical'
                  ? 'Critical'
                  : documents.status === 'degraded' &&
                      documents.level === 'warning'
                    ? 'Warning'
                    : labels[documents.status]}
              </span>
            </div>
            {percent !== undefined && (
              <>
                <div className="mt-3 flex flex-wrap justify-between gap-1">
                  <span>Filesystem usage</span>
                  <strong>
                    {size(documents.usedBytes)} of {size(documents.totalBytes)}{' '}
                    · {percent.toFixed(1)}%
                  </strong>
                </div>
                <progress
                  className="health-meter"
                  aria-label="Filesystem usage"
                  max={100}
                  value={percent}
                  data-level={documents.level}
                />
                <div className="flex flex-wrap justify-between gap-1 text-xs text-muted">
                  <span>{size(documents.availableBytes)} available</span>
                  <span data-level={documents.level}>
                    Warning at {documents.warning}% · Critical at{' '}
                    {documents.critical}%
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap justify-between gap-1">
                  <span>Quotation and package archive</span>
                  <strong>
                    {documents.archive ? (
                      <>
                        {size(documents.archive.bytes)} ·{' '}
                        {documents.archive.count}{' '}
                        {documents.archive.count === 1 ? 'PDF' : 'PDFs'}
                      </>
                    ) : (
                      'Measurement unavailable'
                    )}
                  </strong>
                </div>
              </>
            )}
            <p className="mt-1 text-xs text-muted">
              Volume checked {date(documents.checkedAt)}
              {documents.archive && (
                <> · Archive measured {date(documents.archive.checkedAt)}</>
              )}
            </p>
          </section>
          <section className="health-group">
            <div className="health-heading">
              <h3>
                <WorkspaceIcon name="history" />
                Backup and recovery
              </h3>
              <State {...backups} />
            </div>
            <p className="mt-2 text-muted">
              {backups.status === 'not-configured' ? (
                'Backup reporting is not configured.'
              ) : backups.lastSuccess ? (
                <>Last successful backup · {date(backups.lastSuccess)}</>
              ) : (
                'No verified backup available.'
              )}
            </p>
            {backups.count !== undefined && (
              <p className="mt-1 text-xs text-muted">
                {backups.count} archives · {size(backups.bytes)}
                {backups.lastSuccess && (
                  <>
                    {' '}
                    · Backup age{' '}
                    {uptime(
                      Math.max(
                        0,
                        (Date.parse(overview.checkedAt) -
                          Date.parse(backups.lastSuccess)) /
                          1000,
                      ),
                    )}
                  </>
                )}
              </p>
            )}
            <Link
              className="mt-2 inline-flex items-center gap-1 font-semibold text-accent"
              to="/settings/backups"
            >
              Manage backups <WorkspaceIcon name="arrow" className="size-4" />
            </Link>
            {backups.lastFailure && (
              <p className="text-danger">
                Last failed backup · {date(backups.lastFailure)}
              </p>
            )}
          </section>
          <footer className="health-group flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <span>Backend v{overview.version}</span>
            <span className="capitalize">{overview.environment}</span>
            <span>Uptime · {uptime(overview.uptimeSeconds)}</span>
          </footer>
        </>
      )}
    </div>
  );
}
