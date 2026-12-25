import { useRef, useState } from 'react';
import { Button } from './controls/Fields';
import { Dialog, DialogActions } from './ui';
import WorkspaceIcon from './WorkspaceIcon';
import { sampleWrite } from '../data/samplePackages';
import { uid } from '../data/model';

type Bundle = Record<string, unknown>;
type Choice = 'import' | 'update' | 'skip';
type Preview = {
  previewHash: string;
  packages: {
    key: string;
    name: string;
    category: string;
    status: 'new' | 'existing' | 'conflict' | 'duplicate' | 'ambiguous';
    events: number;
    deliverables: number;
    totalPaise: number;
    existing?: { name: string; revision: number };
    archived: boolean;
    visibility: 'public' | 'link' | 'private';
  }[];
  catalogue: {
    name: string;
    action: 'create' | 'reuse' | 'separate';
    targetName: string;
  }[];
  warnings: string[];
};
type Result = {
  created: number;
  updated: number;
  skipped: number;
  catalogueCreated: number;
  catalogueReused: number;
};
const labels = {
  new: 'New package',
  existing: 'Already exists',
  conflict: 'Different configuration',
  duplicate: 'Duplicate in file',
  ambiguous: 'Multiple existing matches',
};
export default function PackageTransfer({
  selected,
  imported,
}: {
  selected: string[];
  imported: () => void;
}) {
  const [dialog, setDialog] = useState<'export' | 'import'>();
  const [mode, setMode] = useState<'all' | 'selected'>('all');
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [bundle, setBundle] = useState<Bundle>();
  const [preview, setPreview] = useState<Preview>();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<Result>();
  const receipt = useRef<{ digest: string; id: string } | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);
  const message = (e: unknown) =>
    e instanceof Error
      ? e.message
      : 'Could not complete package transfer. Try again.';
  function open(kind: 'export' | 'import') {
    setDialog(kind);
    setError('');
    setFeedback('');
    setResult(undefined);
    setPreview(undefined);
    setBundle(undefined);
    setConfirmed(false);
    receipt.current = undefined;
    setMode(selected.length ? 'selected' : 'all');
  }
  async function validate(file: Bundle) {
    const response = await sampleWrite<Preview>('/transfer/preview', {
      bundle: file,
    });
    setPreview(response);
    setChoices(
      Object.fromEntries(
        response.packages.map((row) => [
          row.key,
          row.status === 'new' ? 'import' : 'skip',
        ]),
      ),
    );
    setConfirmed(false);
    receipt.current = undefined;
  }
  async function loadFile(file: File) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    setPreview(undefined);
    setResult(undefined);
    setBundle(undefined);
    try {
      if (file.size > 8 * 1024 * 1024)
        throw new Error(
          'Choose a JSON file smaller than 8 MiB. Export fewer packages if needed.',
        );
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error(
          'This file is not valid JSON. Choose an exported package file.',
        );
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw new Error('Choose a Shree Capture package export.');
      const data = parsed as Bundle;
      setBundle(data);
      await validate(data);
    } catch (e) {
      setError(message(e));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  async function exportFile() {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    try {
      const data = await sampleWrite<Bundle>(
        '/transfer/export',
        mode === 'selected' ? { ids: selected } : {},
      );
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Shree-Capture-Packages-v1.json';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback('Package export downloaded.');
      setDialog(undefined);
    } catch (e) {
      setError(message(e));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  const updating = Object.values(choices).some((value) => value === 'update');
  const count = Object.values(choices).filter(
    (value) => value !== 'skip',
  ).length;
  async function commit() {
    if (active.current || !preview || !bundle) return;
    active.current = true;
    setBusy(true);
    setError('');
    const payload = {
      bundle,
      previewHash: preview.previewHash,
      choices: Object.entries(choices).map(([key, action]) => ({
        key,
        action,
      })),
      confirmUpdates: updating && confirmed,
    };
    const digest = JSON.stringify(payload);
    if (receipt.current?.digest !== digest)
      receipt.current = { digest, id: uid() };
    try {
      const result = await sampleWrite<Result>('/transfer/import', {
        ...payload,
        requestId: receipt.current.id,
      });
      setResult(result);
      setPreview(undefined);
      imported();
    } catch (e) {
      setError(message(e));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Button className="btn" onClick={() => open('export')}>
        <WorkspaceIcon name="download" className="size-4" />
        Export Packages
      </Button>
      <Button className="btn" onClick={() => open('import')}>
        <WorkspaceIcon name="save" className="size-4" />
        Import Packages
      </Button>
      {feedback && (
        <span role="status" className="text-sm text-muted">
          {feedback}
        </span>
      )}
      {dialog && (
        <Dialog
          title={
            dialog === 'export'
              ? 'Export Packages'
              : result
                ? 'Import complete'
                : 'Import Packages'
          }
          size={dialog === 'import' && preview ? 'wide' : 'short'}
          busy={busy}
          dirty={false}
          busyLabel="Working…"
          onClose={() => setDialog(undefined)}
        >
          <div className="stack package-transfer">
            {dialog === 'export' ? (
              <>
                <p>
                  Download the latest package configurations and their required
                  catalogue items as JSON. Public links, issued PDFs and
                  business records are excluded.
                </p>
                <label className="package-check">
                  <input
                    type="radio"
                    name="package-export-mode"
                    checked={mode === 'all'}
                    onChange={() => setMode('all')}
                  />
                  All packages, including archived packages
                </label>
                <label className="package-check">
                  <input
                    type="radio"
                    name="package-export-mode"
                    checked={mode === 'selected'}
                    disabled={!selected.length}
                    onChange={() => setMode('selected')}
                  />
                  Selected packages ({selected.length})
                </label>
                <DialogActions>
                  <Button
                    className="btn primary"
                    disabled={busy || (mode === 'selected' && !selected.length)}
                    onClick={() => void exportFile()}
                  >
                    {busy ? 'Exporting…' : 'Download JSON'}
                  </Button>
                </DialogActions>
              </>
            ) : result ? (
              <>
                <p role="status">
                  {result.created} packages imported, {result.updated} updated,{' '}
                  {result.skipped} skipped.
                </p>
                <p className="text-sm text-muted">
                  {result.catalogueCreated} catalogue items added;{' '}
                  {result.catalogueReused} reused. Imported changes are drafts.
                  Nothing was published.
                </p>
                <DialogActions cancel="Done" />
              </>
            ) : (
              <>
                <p>
                  Choose a package export to validate and preview. No changes
                  are made until you confirm the import.
                </p>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".json,application/json"
                  aria-label="Package JSON file"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void loadFile(file);
                  }}
                />
                {busy && !preview && (
                  <p role="status">Validating package file…</p>
                )}
                {preview && (
                  <>
                    <p className="text-sm">
                      {
                        preview.packages.filter((x) => x.status === 'new')
                          .length
                      }{' '}
                      new ·{' '}
                      {
                        preview.packages.filter((x) => x.status === 'existing')
                          .length
                      }{' '}
                      existing ·{' '}
                      {
                        preview.packages.filter(
                          (x) =>
                            x.status === 'conflict' || x.status === 'ambiguous',
                        ).length
                      }{' '}
                      conflicts ·{' '}
                      {
                        preview.packages.filter((x) => x.status === 'duplicate')
                          .length
                      }{' '}
                      duplicates
                    </p>
                    <div
                      className="package-transfer-list"
                      aria-label="Package import preview"
                    >
                      {preview.packages.map((row) => (
                        <div className="package-transfer-row" key={row.key}>
                          <div className="min-w-0">
                            <strong>{row.name}</strong>
                            <small className="block text-muted">
                              {row.category} · {labels[row.status]}
                              {row.archived ? ' · Archived' : ''}
                            </small>
                            {row.existing && (
                              <small className="block text-muted">
                                Existing package: {row.existing.name} · revision{' '}
                                {row.existing.revision}
                              </small>
                            )}
                            <small className="block text-muted">
                              {row.events}{' '}
                              {row.events === 1 ? 'function' : 'functions'} ·{' '}
                              {row.deliverables} deliverables ·{' '}
                              {new Intl.NumberFormat('en-IN', {
                                style: 'currency',
                                currency: 'INR',
                                maximumFractionDigits: 2,
                              }).format(row.totalPaise / 100)}
                            </small>
                          </div>
                          <select
                            className="input"
                            aria-label={'Import action for ' + row.name}
                            disabled={
                              busy ||
                              row.status === 'duplicate' ||
                              row.status === 'ambiguous'
                            }
                            value={choices[row.key]}
                            onChange={(e) => {
                              setChoices({
                                ...choices,
                                [row.key]: e.target.value as Choice,
                              });
                              setConfirmed(false);
                            }}
                          >
                            <option value="skip">Skip</option>
                            {row.status === 'new' && (
                              <option value="import">Import</option>
                            )}
                            {(row.status === 'existing' ||
                              row.status === 'conflict') && (
                              <option value="update">
                                Update existing draft
                              </option>
                            )}
                          </select>
                        </div>
                      ))}
                    </div>
                    {!!preview.catalogue.length && (
                      <details>
                        <summary>
                          Catalogue dependencies ({preview.catalogue.length})
                        </summary>
                        <ul className="package-transfer-dependencies">
                          {preview.catalogue.map((row, i) => (
                            <li key={i}>
                              {row.name} —{' '}
                              {row.action === 'reuse'
                                ? 'Reuse existing'
                                : row.action === 'separate'
                                  ? 'Add separate configuration as ' +
                                    row.targetName
                                  : 'Add catalogue item'}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {preview.warnings.map((text) => (
                      <p className="text-sm text-muted" key={text}>
                        {text}
                      </p>
                    ))}
                    {updating && (
                      <label className="package-check">
                        <input
                          type="checkbox"
                          checked={confirmed}
                          disabled={busy}
                          onChange={(e) => setConfirmed(e.target.checked)}
                        />
                        I confirm updating the selected existing packages with
                        new drafts. Issued versions will remain unchanged.
                      </label>
                    )}
                    <DialogActions>
                      <Button
                        className="btn"
                        disabled={busy}
                        onClick={() => {
                          setPreview(undefined);
                          setBundle(undefined);
                          setError('');
                        }}
                      >
                        Choose another file
                      </Button>
                      <Button
                        className="btn primary"
                        disabled={busy || !count || (updating && !confirmed)}
                        onClick={() => void commit()}
                      >
                        {busy ? 'Importing…' : `Confirm import (${count})`}
                      </Button>
                    </DialogActions>
                  </>
                )}
                {error && bundle && (
                  <Button
                    className="btn"
                    disabled={busy}
                    onClick={async () => {
                      if (active.current) return;
                      active.current = true;
                      setBusy(true);
                      setError('');
                      try {
                        await validate(bundle);
                      } catch (e) {
                        setError(message(e));
                      } finally {
                        active.current = false;
                        setBusy(false);
                      }
                    }}
                  >
                    Validate again
                  </Button>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
