import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Combobox, Select, Option, DatePicker } from './controls';
import { useBackdropDismiss } from './controls/overlay';
import { Field } from './ui';
import WorkspaceIcon from './WorkspaceIcon';

export type Values = Record<string, string>;
type Item = { value: string; label: string; parent?: string };
export type Filter = {
  key: string;
  label: string;
  options?: Item[];
  parent?: string;
  date?: boolean;
  searchable?: boolean;
  control?: (
    value: string,
    change: (value: string) => void,
    draft: Values,
  ) => React.ReactElement;
  hidden?: boolean;
  empty?: string;
  clears?: string[];
};
export function FilterDrawer({
  anchor,
  fields,
  values,
  onClosed,
  apply,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  fields: Filter[];
  values: Values;
  onClosed: () => void;
  apply: (v: Values) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [closing, setClosing] = useState(false);
  const close = () => setClosing(true);
  const backdrop = useBackdropDismiss(close);
  const [draft, setDraft] = useState<Values>(() =>
    Object.fromEntries(fields.map((f) => [f.key, values[f.key] || ''])),
  );
  const invalid = !!(draft.from && draft.to && draft.from > draft.to);
  useLayoutEffect(() => {
    const dialog = ref.current!,
      button = anchor.current!;
    dialog.showModal();
    // Keep controls within the visible screen when a mobile keyboard opens.
    const viewport = window.visualViewport;
    function fitViewport() {
      if (!viewport || viewport.scale !== 1) return;
      dialog.style.top = viewport.offsetTop + 'px';
      dialog.style.height = viewport.height + 'px';
    }
    fitViewport();
    viewport?.addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    return () => {
      viewport?.removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      dialog.close();
      if (button?.isConnected) button.focus({ preventScroll: true });
    };
  }, [anchor]);

  // Keep the modal and its scroll lock until the exit transition finishes.
  // Reduced motion has no transitions, so it closes immediately.
  useLayoutEffect(() => {
    if (!closing) return;
    let current = true;
    const transitions = ref.current!.getAnimations();
    Promise.allSettled(transitions.map((a) => a.finished)).then(() => {
      if (current) onClosed();
    });
    return () => {
      current = false;
    };
  }, [closing, onClosed]);

  function change(key: string, value: string) {
    const next = { ...draft, [key]: value };
    for (const other of fields.find((f) => f.key === key)?.clears || [])
      next[other] = '';
    for (const f of fields)
      if (f.parent === key && draft[key] !== value) next[f.key] = '';
    setDraft(next);
  }
  return createPortal(
    <dialog
      ref={ref}
      className="filter-drawer"
      data-closing={closing}
      onKeyDown={(event) => {
        if (
          event.key !== 'Tab' ||
          event.currentTarget.querySelector(':popover-open')
        )
          return;
        const controls =
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            'button:not(:disabled):not([tabindex="-1"])',
          );
        const first = controls[0],
          last = controls[controls.length - 1];
        if (event.shiftKey ? event.target === first : event.target === last) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!e.currentTarget.querySelector(':popover-open')) close();
      }}
      {...backdrop}
    >
      <div className="filter-layout">
        <header className="flex items-center justify-between border-b border-line">
          <h2 id={title}>Filters</h2>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-md text-muted hover:bg-surface-muted"
            aria-label="Close filters"
            onClick={close}
          >
            <WorkspaceIcon name="close" className="size-4" />
          </button>
        </header>
        <div className="filter-fields">
          {fields
            .filter((f) => !f.hidden)
            .map(
              ({
                key,
                label,
                options = [],
                parent,
                date,
                searchable,
                control,

                empty,
              }) => {
                const choices =
                  parent && draft[parent]
                    ? options.filter((o) => draft[parent] === o.parent)
                    : options;
                const Control =
                  searchable || choices.length > 7 ? Combobox : Select;
                const props = {
                  value: draft[key] || '',
                  onValueChange: (v: string) => change(key, v),
                };
                return (
                  <div
                    key={key}
                    className={
                      date && (key === 'from' || key === 'to')
                        ? 'filter-date'
                        : 'col-span-full'
                    }
                  >
                    <Field label={label}>
                      {control ? (
                        control(props.value, props.onValueChange, draft)
                      ) : date ? (
                        <DatePicker {...props} aria-invalid={invalid} />
                      ) : (
                        <Control {...props}>
                          <Option value="">{empty || 'All'}</Option>
                          {choices.map((o) => (
                            <Option key={o.value} value={o.value}>
                              {o.label}
                            </Option>
                          ))}
                        </Control>
                      )}
                    </Field>
                  </div>
                );
              },
            )}
          {invalid && (
            <p role="alert" className="col-span-full text-sm text-danger">
              The end date must be on or after the start date.
            </p>
          )}
        </div>
        <footer className="flex justify-between gap-3 border-t border-line">
          <button className="btn" type="button" onClick={() => setDraft({})}>
            Clear All
          </button>
          <button
            className="btn primary"
            type="button"
            disabled={invalid || closing}
            onClick={() => {
              apply(
                Object.fromEntries(
                  fields.map((f) => [f.key, draft[f.key] || '']),
                ),
              );
              close();
            }}
          >
            Apply Filters
          </button>
        </footer>
      </div>
    </dialog>,
    document.body,
  );
}
