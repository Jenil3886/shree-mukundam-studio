import { useBackdropDismiss } from './overlay';
import type { ComponentProps, ReactNode, Ref } from 'react';
import WorkspaceIcon, { iconForAction } from '../WorkspaceIcon';

export function Input(props: ComponentProps<'input'>) {
  return <input {...props} />;
}
export function Textarea(props: ComponentProps<'textarea'>) {
  return <textarea {...props} />;
}
export function Checkbox(props: Omit<ComponentProps<'input'>, 'type'>) {
  return <Input {...props} type="checkbox" />;
}
export function Radio(props: Omit<ComponentProps<'input'>, 'type'>) {
  return <Input {...props} type="radio" />;
}

export function Button({
  className = '',
  children,
  ...props
}: ComponentProps<'button'>) {
  // Leave type unset when unspecified so existing form submit buttons keep
  // their normal HTML behaviour.
  const icon = typeof children === 'string' ? iconForAction(children) : undefined;
  const buttonClass = icon && className ? className + ' gap-2' : className || 'btn';
  return (
    <button {...props} className={buttonClass}>
      {icon && <WorkspaceIcon name={icon} className="h-4 w-4 shrink-0" />}
      {children}
    </button>
  );
}

export function Drawer({
  closeRef,
  title,
  children,
  id,
  onClose,
}: {
  closeRef: Ref<HTMLDialogElement>;
  title: string;
  children: ReactNode;
  id: string;
  onClose: () => void;
}) {
  const backdrop = useBackdropDismiss(onClose);
  return (
    <dialog
      ref={closeRef}
      {...backdrop}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      id={id}
      aria-labelledby={id + '-title'}
      className="print-hidden fixed inset-y-0 left-0 right-auto m-0 h-full max-h-none w-72 max-w-[90vw] border-r border-line bg-surface p-5 text-ink backdrop:bg-overlay/55"
    >
      <h2 id={id + '-title'} className="mb-4">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

export function Tabs({
  values,
  value,
  onChange,
  label,
  className = '',
}: {
  values: readonly (string | readonly [value: string, label: string])[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={'actions ' + className}
      role="group"
      aria-label={label}
      onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
          return;
        const items = Array.from(
          event.currentTarget.querySelectorAll('button'),
        );
        const current = items.findIndex(
          (item) => item === document.activeElement,
        );
        if (current < 0) return;
        event.preventDefault();
        const index =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : (current +
                  (event.key === 'ArrowRight' ? 1 : -1) +
                  items.length) %
                items.length;
        items[index]?.focus();
      }}
    >
      {values.map((item) => {
        const [key, text] = typeof item === 'string' ? [item, item] : item;
        return (
          <Button
            key={key}
            type="button"
            className={value === key ? 'btn primary' : 'btn'}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            {text}
          </Button>
        );
      })}
    </div>
  );
}
