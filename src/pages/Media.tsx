import { useEffect, useState, type FormEvent } from 'react';
import { Button, Input } from '../components/controls/Fields';
import { Dialog, DialogActions, Field, Heading } from '../components/ui';
import { studioApiBase } from '../data/api';
import { portfolioUrl } from './SignIn';

const positions = ['center', 'top', 'bottom', 'left', 'right'] as const;
type Placement = {
  id: string;
  src: string;
  alt: string;
  crop: (typeof positions)[number];
  revision: number;
  width: number;
  height: number;
  variants?: { src: string; width: number }[];
};

const filters = [
  'All placements',
  'Homepage',
  'Portfolio covers',
  'Story galleries',
] as const;

function describe(id: string) {
  const [area, slug, item] = id.split(':');
  const label = (item || slug || id).replaceAll('-', ' ');
  const project = (slug || '').replaceAll('-', ' ');
  if (id === 'home:hero')
    return {
      group: 'Homepage',
      title: 'Studio introduction',
      context: 'Homepage introduction and About hero',
    };
  if (area === 'home')
    return {
      group: 'Homepage',
      title: project === 'collection' ? label + ' collection' : label,
      context: 'Homepage category photography',
    };
  if (area === 'work')
    return {
      group: 'Portfolio covers',
      title: project,
      context: 'Portfolio cards and public photo selections',
    };
  return {
    group: 'Story galleries',
    title: project,
    context: 'Story gallery · ' + label,
  };
}

function publicPhotoUrl(src: string) {
  return new URL(src, new URL(portfolioUrl, window.location.href)).href;
}

async function photoRequest<T>(path = '', options?: RequestInit): Promise<T> {
  const response = await fetch(studioApiBase + '/photos' + path, {
    ...options,
    credentials: 'include',
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(
      payload?.message || 'Could not load website photos. Try again.',
    );
  }
  return response.json() as Promise<T>;
}

function PhotoDetails({
  photo,
  onClose,
  onSave,
}: {
  photo: Placement;
  onClose: () => void;
  onSave: (photo: Placement) => void;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState('');
  const [crop, setCrop] = useState(photo.crop);
  const [alt, setAlt] = useState(photo.alt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);
  const info = describe(photo.id);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy || previewFailed) return;
    setBusy(true);
    setError('');
    const data = new FormData();
    data.set('photo', file);
    data.set('alt', alt);
    data.set('crop', crop);
    data.set('revision', String(photo.revision));
    try {
      onSave(
        await photoRequest<Placement>('/' + encodeURIComponent(photo.id), {
          method: 'PUT',
          body: data,
        }),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not replace the photo.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Photo details" size="wide" busy={busy} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="media-editor">
          <div className="stack">
            <div>
              <h3 className="capitalize">{info.title}</h3>
              <p className="quiet">{info.context}</p>
            </div>
            <figure>
              <img
                key={preview || photo.src}
                src={preview || publicPhotoUrl(photo.src)}
                alt={alt}
                className="media-preview"
                style={{ objectPosition: crop }}
                onError={() => {
                  setPreviewFailed(true);
                  setError(
                    'This image could not be previewed. Choose another file.',
                  );
                }}
              />
              <figcaption className="quiet mt-2 text-xs">
                Focal preview · actual crop varies by placement and screen size.
              </figcaption>
            </figure>
            <code className="media-id">{photo.id}</code>
          </div>
          <div className="stack">
            <Field
              label="Replace image"
              description="JPEG, PNG, or WebP. Up to 8 MB and 40 megapixels."
            >
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const next = event.currentTarget.files?.[0];
                  setError('');
                  setPreviewFailed(false);
                  setFile(undefined);
                  setPreview('');
                  if (!next) return;
                  if (next.size > 8 * 1024 * 1024) {
                    event.currentTarget.value = '';
                    setError('Choose an image that is 8 MB or smaller.');
                    return;
                  }
                  setFile(next);
                  setPreview(URL.createObjectURL(next));
                }}
              />
            </Field>
            <Field label="Alternative text">
              <Input
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
                maxLength={500}
              />
            </Field>
            <Field label="Focal position">
              <select
                value={crop}
                onChange={(event) =>
                  setCrop(event.target.value as Placement['crop'])
                }
              >
                {positions.map((position) => (
                  <option key={position} value={position}>
                    {position}
                  </option>
                ))}
              </select>
            </Field>
            <p className="quiet text-xs">
              Saving a replacement publishes it to every use of this placement.
            </p>
            {busy && (
              <progress className="w-full" aria-label="Uploading replacement" />
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </div>
        </div>
        <DialogActions>
          <Button
            type="submit"
            className="btn primary"
            disabled={!file || busy || previewFailed}
          >
            Replace photo
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function Media() {
  const [photos, setPhotos] = useState<Placement[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] =
    useState<(typeof filters)[number]>('All placements');
  const [selected, setSelected] = useState<Placement>();
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void photoRequest<Placement[]>('', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setPhotos(result);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Could not load website photos.');
      });
    return () => controller.abort();
  }, [attempt]);

  const visible =
    photos?.filter((photo) => {
      const info = describe(photo.id);
      return (
        (filter === 'All placements' || filter === info.group) &&
        [photo.id, photo.alt, info.title, info.context]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    }) ?? [];

  return (
    <>
      <Heading
        title="Website photos"
        actions={
          <a className="btn" href={portfolioUrl}>
            View public website ↗
          </a>
        }
      />
      <p className="quiet">
        Find a photo by its placement, preview the crop, and replace it in
        place.
      </p>
      <section className="media-toolbar" aria-label="Filter website photos">
        <Field label="Search photos">
          <Input
            type="search"
            placeholder="Placement, story, or alt text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        <Field label="Website section">
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
          >
            {filters.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </Field>
        {photos && (
          <p className="quiet" role="status">
            {visible.length} of {photos.length} placements
          </p>
        )}
      </section>
      {notice && (
        <p className="studio-feedback studio-feedback-success" role="status">
          {notice}
        </p>
      )}
      {error ? (
        <div className="empty-state">
          <p role="alert">{error}</p>
          <Button
            className="btn mt-2"
            onClick={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : !photos ? (
        <div className="studio-loading" role="status">
          Loading website photos…
        </div>
      ) : !visible.length ? (
        <div className="empty-state" role="status">
          {photos.length
            ? 'No matching photo placements.'
            : 'No website photos are available.'}
        </div>
      ) : (
        <div className="media-grid">
          {visible.map((photo) => {
            const info = describe(photo.id);
            const thumbnail =
              photo.variants?.find((variant) => variant.width >= 480)?.src ??
              photo.src;
            return (
              <button
                key={photo.id}
                type="button"
                className="media-card"
                onClick={() => {
                  setNotice('');
                  setSelected(photo);
                }}
                aria-label={
                  info.title + ', ' + info.context + ', photo details'
                }
              >
                <img
                  loading="lazy"
                  src={publicPhotoUrl(thumbnail)}
                  alt=""
                  style={{ objectPosition: photo.crop }}
                />
                <span>
                  <strong>{info.title}</strong>
                  <small>{info.context}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {selected && (
        <PhotoDetails
          key={selected.id}
          photo={selected}
          onClose={() => setSelected(undefined)}
          onSave={(updated) => {
            setPhotos((current) =>
              current?.map((photo) =>
                photo.id === updated.id ? updated : photo,
              ),
            );
            setSelected(undefined);
            setNotice('Photo replaced and published.');
          }}
        />
      )}
    </>
  );
}
