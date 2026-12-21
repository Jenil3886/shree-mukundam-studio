import { useState } from 'react';
import { type Photo, type Proposal } from '../data/structuredEstimate';
import { Button, Input, Textarea } from './controls/Fields';
import { Field } from './ui';

export function PhotoPicker({ add }: { add: (p: Photo) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load(file: File) {
    setBusy(true);
    setError('');
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 8 * 1024 * 1024
      )
        throw Error('Choose a JPEG, WebP or PNG up to 8 MB.');
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 720 / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas
        .getContext('2d')!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      for (const quality of [0.83, 0.69, 0.52, 0.38]) {
        const jpeg = canvas.toDataURL('image/jpeg', quality);
        if (jpeg.length <= 60000 && jpeg.startsWith('data:image/jpeg')) {
          add({ jpeg, alt: 'Studio photograph' });
          return;
        }
      }
      throw Error('Choose a smaller image.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <label className="btn cursor-pointer">
        {busy ? 'Preparing…' : 'Add approved photo'}
        <input
          type="file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
            e.target.value = '';
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function ProposalFields({
  value,
  change,
  owner,
  initiallyPreview = false,
}: {
  initiallyPreview?: boolean;
  value: Proposal;
  change: (v: Proposal) => void;
  owner: boolean;
}) {
  const patch = (p: Partial<Proposal>) => change({ ...value, ...p });
  const [preview, show] = useState(initiallyPreview);
  const { sections, photos } = value;
  const action = (text: string, click: () => void) => (
    <Button type="button" className="btn" onClick={click}>
      {text}
    </Button>
  );
  if (preview)
    return (
      <div className="stack">
        {action('Edit content', () => show(false))}
        {sections
          .filter((s) => s.enabled && s.text)
          .map((s, i) => (
            <div key={i}>
              <h3>{s.heading}</h3>
              <p className="whitespace-pre-line">{s.text}</p>
            </div>
          ))}
        {value.portfolio &&
          photos.map((p, i) => (
            <img
              key={i}
              src={p.jpeg}
              alt={p.alt}
              className="max-h-48 object-contain"
            />
          ))}
      </div>
    );
  return (
    <div className="stack">
      <p className="text-sm text-muted">
        Standard pages are managed in Settings → Documents. Add only
        event-specific information here.
      </p>
      <label>
        <input
          type="checkbox"
          checked={value.portfolio}
          onChange={(e) => patch({ portfolio: e.target.checked })}
        />{' '}
        Show selected portfolio photographs
      </label>
      {sections.map((block, i) => {
        const update = (part: Partial<typeof block>) =>
          patch({
            sections: sections.map((s, n) => (n === i ? { ...s, ...part } : s)),
          });
        const move = (n: number) => {
          const copy = sections.slice();
          copy.splice(i, 1);
          copy.splice(n, 0, block);
          patch({ sections: copy });
        };
        return (
          <fieldset className="structured-row stack" key={i}>
            <label>
              <input
                type="checkbox"
                checked={block.enabled}
                onChange={(e) => update({ enabled: e.target.checked })}
              />{' '}
              Include section
            </label>
            <Field label="Heading">
              <Input
                value={block.heading}
                required
                maxLength={160}
                onChange={(e) => update({ heading: e.target.value })}
              />
            </Field>
            <Field label="Client-facing text">
              <Textarea
                rows={4}
                maxLength={4000}
                value={block.text}
                onChange={(e) => update({ text: e.target.value })}
              />
            </Field>
            <div className="actions">
              {i > 0 && action('Move up', () => move(i - 1))}
              {i < sections.length - 1 &&
                action('Move down', () => move(i + 1))}
              {action('Remove', () =>
                patch({ sections: sections.filter((_, n) => n !== i) }),
              )}
            </div>
          </fieldset>
        );
      })}
      {action('Add custom section', () =>
        patch({
          sections: [
            ...sections,
            { heading: 'Custom section', text: '', enabled: true },
          ],
        }),
      )}
      {value.portfolio && (
        <>
          <small>
            Use only studio work approved for client proposals. A copy stays in
            issued revisions.
          </small>
          {photos.map((p, i) => (
            <div key={i} className="stack">
              <img className="h-28 object-contain" src={p.jpeg} alt={p.alt} />
              <Field label="Image description">
                <Input
                  value={p.alt}
                  onChange={(e) =>
                    patch({
                      photos: photos.map((x, n) =>
                        n === i ? { ...x, alt: e.target.value } : x,
                      ),
                    })
                  }
                />
              </Field>
              <div className="actions">
                {i > 0 &&
                  action('Move earlier', () => {
                    const copy = photos.slice();
                    copy.splice(i, 1);
                    copy.splice(i - 1, 0, p);
                    patch({ photos: copy });
                  })}
                {action('Remove photo', () =>
                  patch({ photos: photos.filter((_, n) => i !== n) }),
                )}
              </div>
            </div>
          ))}
          {owner && photos.length < 4 && (
            <PhotoPicker add={(p) => patch({ photos: [...photos, p] })} />
          )}
        </>
      )}
      <div>{action('Preview content', () => show(true))}</div>
    </div>
  );
}
