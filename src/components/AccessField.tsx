import { useId, type ComponentProps, type ReactNode } from 'react';
import { Input } from './controls/Fields';
import WorkspaceIcon from './WorkspaceIcon';

export function AccessField({
  label,
  icon,
  trailing,
  id,
  ...props
}: ComponentProps<typeof Input> & {
  label: string;
  icon: 'mail' | 'lock';
  trailing?: ReactNode;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={inputId}>{label}</label>
      <div className="relative">
        <WorkspaceIcon
          name={icon}
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
        <Input
          {...props}
          id={inputId}
          className={`min-h-11 bg-workspace pl-10 ${trailing ? 'pr-12' : ''}`}
        />
        {trailing}
      </div>
    </div>
  );
}

export function PasswordVisibility({
  shown,
  onToggle,
  controls,
  label,
}: {
  shown: boolean;
  onToggle: () => void;
  controls: string;
  label: string;
}) {
  return (
    <button
      type="button"
      className="absolute inset-y-0.5 right-0.5 grid w-11 place-items-center rounded-md text-muted hover:text-ink"
      aria-label={label}
      aria-controls={controls}
      title={label}
      onClick={onToggle}
    >
      <WorkspaceIcon name={shown ? 'eyeOff' : 'eye'} className="h-4 w-4" />
    </button>
  );
}
